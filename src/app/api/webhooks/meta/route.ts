import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  findMatchingCampaign,
  userAlreadyTriggered,
  type Platform,
} from "@/lib/autoReply/matcher";
import { processPendingLog } from "@/lib/autoReply/processor";

async function logPing(opts: {
  rawObject: string;
  fieldsSeen: string[];
  entryCount: number;
  sigValid: boolean;
}) {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from("webhook_pings").insert({
      raw_object: opts.rawObject,
      fields_seen: opts.fieldsSeen,
      entry_count: opts.entryCount,
      sig_valid: opts.sigValid,
    });
    // Keep table small — delete anything older than 7 days
    await supabase
      .from("webhook_pings")
      .delete()
      .lt("received_at", new Date(Date.now() - 7 * 86400_000).toISOString());
  } catch {
    // Non-critical — table may not exist yet
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// GET - webhook verification handshake from Meta
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");

  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN;
  if (!expected) {
    console.error("[meta webhook] META_WEBHOOK_VERIFY_TOKEN not set");
    return new NextResponse("server misconfigured", { status: 500 });
  }

  if (mode === "subscribe" && token === expected) {
    console.log("[meta webhook] verification OK");
    return new NextResponse(challenge, { status: 200 });
  }

  console.warn("[meta webhook] verification FAILED", { mode, token });
  return new NextResponse("forbidden", { status: 403 });
}

// ---------------------------------------------------------------------------
// POST - actual webhook events
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256") || "";

  const sigValid = verifySignature(rawBody, signature);

  if (!sigValid) {
    console.warn("[meta webhook] bad signature — header:", signature.slice(0, 20) + "...");
    logPing({ rawObject: "unknown", fieldsSeen: [], entryCount: 0, sigValid: false });
    return new NextResponse("invalid signature", { status: 403 });
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new NextResponse("invalid json", { status: 400 });
  }

  // Log the arrival before processing so we can see it even if processing errors.
  const fieldsSeen = (payload.entry || [])
    .flatMap((e) => (e.changes || []).map((c) => c.field))
    .filter((f, i, a) => a.indexOf(f) === i);
  console.log("[meta webhook] received", {
    object: payload.object,
    entries: payload.entry?.length,
    fields: fieldsSeen,
  });
  logPing({
    rawObject: payload.object,
    fieldsSeen,
    entryCount: payload.entry?.length ?? 0,
    sigValid: true,
  });

  // Always 200 fast - Meta retries on non-200 and we don't want duplicates.
  try {
    await processPayload(payload);
  } catch (err) {
    console.error("[meta webhook] processing error:", err);
  }

  return new NextResponse("ok", { status: 200 });
}

// ---------------------------------------------------------------------------
function verifySignature(rawBody: string, signatureHeader: string): boolean {
  // Try every configured app secret. The active one depends on which Meta app
  // was used to create the webhook subscription — META_APP_SECRET and
  // META_APP_SECRET_OAUTH may belong to different apps.
  const secrets = [
    process.env.META_APP_SECRET,
    process.env.META_APP_SECRET_OAUTH,
    process.env.META_OAUTH_APP_SECRET,
  ].filter((s): s is string => !!s);

  if (secrets.length === 0) {
    console.error("[meta webhook] No app secret configured (META_APP_SECRET / META_APP_SECRET_OAUTH)");
    return false;
  }
  if (!signatureHeader.startsWith("sha256=")) return false;
  const provided = signatureHeader.slice("sha256=".length);

  for (const secret of secrets) {
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody, "utf8")
      .digest("hex");
    try {
      if (crypto.timingSafeEqual(Buffer.from(provided, "hex"), Buffer.from(expected, "hex"))) {
        return true;
      }
    } catch {
      // Buffer length mismatch — try next secret
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
type MetaWebhookPayload = {
  object: "instagram" | "page";
  entry: Array<{
    id: string;
    time: number;
    changes?: Array<{ field: string; value: any }>;
    messaging?: Array<any>;
  }>;
};

async function processPayload(payload: MetaWebhookPayload) {
  const platform: Platform =
    payload.object === "instagram" ? "instagram" : "facebook";

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      // IG sends field="comments", FB Page sends field="feed"
      if (change.field !== "comments" && change.field !== "feed") continue;
      const v = change.value || {};
      const evt = normalizeCommentEvent(platform, entry.id, v);
      if (!evt) continue;
      await handleComment(evt);
    }
  }
}

type CommentEvent = {
  platform: Platform;
  pageOrIgAccountId: string;
  postId: string;
  commentId: string;
  commenterId: string;
  commenterUsername: string;
  commenterName: string;
  commentText: string;
};

function normalizeCommentEvent(
  platform: Platform,
  entryId: string,
  v: any
): CommentEvent | null {
  if (platform === "instagram") {
    if (!v?.id || !v?.text) return null;
    // Ignore the IG account replying to itself (prevents auto-reply loop)
    if (v.from?.id && v.from.id === entryId) return null;
    return {
      platform,
      pageOrIgAccountId: entryId,
      postId: v.media?.id || "",
      commentId: v.id,
      commenterId: v.from?.id || "",
      commenterUsername: v.from?.username || "",
      commenterName: v.from?.username || "",
      commentText: v.text,
    };
  }
  // facebook
  // Regular post comments have item="comment" verb="add".
  // Reel comments come through without item/verb but with comment_id + message.
  // Filter out reactions explicitly; allow anything else with a comment payload.
  if (v.item === "reaction") return null;
  if (v.verb && v.verb !== "add") return null;
  if (!v.comment_id || !v.message) return null;
  // Ignore the page replying to itself (otherwise our own auto-reply triggers
  // another auto-reply, causing a loop).
  if (v.from?.id && v.from.id === entryId) return null;
  return {
    platform: "facebook",
    pageOrIgAccountId: entryId,
    postId: v.post_id || "",
    commentId: v.comment_id,
    commenterId: v.from?.id || "",
    commenterUsername: v.from?.name || "",
    commenterName: v.from?.name || "",
    commentText: v.message,
  };
}

async function handleComment(evt: CommentEvent) {
  const supabase = getSupabaseAdmin();

  const match = await findMatchingCampaign(supabase, {
    platform: evt.platform,
    postId: evt.postId,
    commentText: evt.commentText,
  });

  if (!match) return;

  const { campaign, matchedKeyword } = match;

  if (campaign.match_once_per_user) {
    const did = await userAlreadyTriggered(
      supabase,
      campaign.id,
      evt.platform,
      evt.commenterId
    );
    if (did) return;
  }

  // Insert log row. Unique (platform, comment_id) prevents double-processing
  // on Meta retries.
  const { data: logRow, error: insertErr } = await supabase
    .from("auto_reply_logs")
    .insert({
      campaign_id: campaign.id,
      platform: evt.platform,
      post_id: evt.postId,
      comment_id: evt.commentId,
      commenter_id: evt.commenterId,
      commenter_username: evt.commenterUsername,
      comment_text: evt.commentText,
      matched_keyword: matchedKeyword,
      reply_status: "pending",
      dm_status: "pending",
    })
    .select()
    .single();

  if (insertErr) {
    if ((insertErr as any).code === "23505") {
      console.log("[meta webhook] dedup: comment already logged", evt.commentId);
    } else {
      console.error("[meta webhook] log insert failed:", insertErr);
    }
    return;
  }

  console.log("[meta webhook] MATCH ✓", {
    log_id: logRow.id,
    campaign: campaign.name,
    keyword: matchedKeyword,
  });

  // 🆕 Step 4: actually fire the reply + DM
  try {
    const result = await processPendingLog(supabase, logRow.id);
    console.log("[meta webhook] processed", { log_id: logRow.id, ...result });
  } catch (err) {
    console.error("[meta webhook] processor error:", err);
  }
}
