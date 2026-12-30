import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";
import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/auto-reply/webhook-loopback
 * Body (optional): { platform: "instagram" | "facebook" }
 *
 * Sends a properly-signed fake comment webhook event to our own
 * /api/webhooks/meta endpoint, then checks whether a log row was created.
 *
 * Tests both Instagram (object: "instagram", field: "comments") and
 * Facebook (object: "page", field: "feed").
 */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const platform: "instagram" | "facebook" = body.platform === "facebook" ? "facebook" : "instagram";

  // Try the OAuth secret first (more likely to match what Meta actually uses),
  // then fall back to the main secret.
  const secrets = [
    process.env.META_APP_SECRET_OAUTH,
    process.env.META_OAUTH_APP_SECRET,
    process.env.META_APP_SECRET,
  ].filter((s): s is string => !!s);

  if (secrets.length === 0) {
    return NextResponse.json({ ok: false, error: "No META_APP_SECRET configured — cannot sign the test payload" });
  }

  const appSecret = secrets[0];

  const supabase = getSupabaseAdmin();

  // Find an active campaign for this platform so we can include a real keyword.
  const { data: campaigns } = await supabase
    .from("auto_reply_campaigns")
    .select("id, name, keywords, platforms")
    .eq("is_active", true)
    .limit(10);

  const matchingCampaign = (campaigns || []).find(
    (c: any) => Array.isArray(c.platforms) && c.platforms.includes(platform)
  );
  const keyword: string | null = matchingCampaign?.keywords?.[0] || null;
  const fakeCommentId = `loopback-${platform}-${Date.now()}`;
  const fakePageId = "000000000000001";

  // Build platform-specific payload
  let payload: any;
  if (platform === "instagram") {
    payload = {
      object: "instagram",
      entry: [
        {
          id: fakePageId,
          time: Math.floor(Date.now() / 1000),
          changes: [
            {
              field: "comments",
              value: {
                id: fakeCommentId,
                text: keyword ? `loopback test ${keyword}` : "loopback test",
                from: { id: "loopback-user-999", username: "loopback_tester" },
                media: { id: "loopback-media-id" },
              },
            },
          ],
        },
      ],
    };
  } else {
    // Facebook: object="page", field="feed", item="comment"
    payload = {
      object: "page",
      entry: [
        {
          id: fakePageId,
          time: Math.floor(Date.now() / 1000),
          changes: [
            {
              field: "feed",
              value: {
                item: "comment",
                verb: "add",
                comment_id: fakeCommentId,
                post_id: `${fakePageId}_loopback_post`,
                message: keyword ? `loopback test ${keyword}` : "loopback test",
                from: { id: "loopback-user-999", name: "Loopback Tester" },
              },
            },
          ],
        },
      ],
    };
  }

  const rawBody = JSON.stringify(payload);
  const hmac = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const signature = `sha256=${hmac}`;

  const host = req.headers.get("host") || "playbookpaddles.com";
  const proto = host.startsWith("localhost") ? "http" : "https";
  const webhookUrl = `${proto}://${host}/api/webhooks/meta`;

  let webhookStatus: number | null = null;
  let webhookResponse: string | null = null;
  let fetchError: string | null = null;

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-hub-signature-256": signature,
      },
      body: rawBody,
    });
    webhookStatus = res.status;
    webhookResponse = await res.text();
  } catch (err: any) {
    fetchError = String(err?.message || err);
  }

  // Give the handler a moment to finish writing the log row.
  await new Promise((r) => setTimeout(r, 500));

  const { data: logRow } = await supabase
    .from("auto_reply_logs")
    .select("id, reply_status, reply_error, dm_status, dm_error, matched_keyword")
    .eq("comment_id", fakeCommentId)
    .maybeSingle();

  const signatureOk = webhookStatus === 200;

  return NextResponse.json({
    ok: signatureOk,
    platform,
    signature_verified: signatureOk,
    webhook_url: webhookUrl,
    webhook_status: webhookStatus,
    webhook_response: webhookResponse,
    fetch_error: fetchError,
    keyword_used: keyword || `(no active ${platform} campaign — log row won't be created)`,
    campaign_name: matchingCampaign?.name || null,
    log_row_created: !!logRow,
    log_row: logRow,
    diagnosis: signatureOk
      ? logRow
        ? logRow.dm_status === "skipped"
          ? `✓ Pipeline works. DM skipped: "${logRow.dm_error}" — add DM text to the campaign to enable DMs.`
          : logRow.dm_status === "failed"
          ? `✓ Pipeline works (reply/DM failures expected — loopback uses a fake comment ID that Facebook/Meta rejects). Use "Retry DM" on a real log row to test actual DM sending.`
          : `✓ Full round-trip works. Reply: ${logRow.reply_status}, DM: ${logRow.dm_status}.`
        : keyword
        ? `✓ Signature OK — webhook handler running. ${platform} webhook pipeline is functional. (No log row because the loopback uses a fake post ID; campaign matching requires the correct post ID when target_mode=specific.)`
        : `✓ Signature OK — webhook handler running. No active ${platform} campaign to match. Add "${platform}" to a campaign's platforms to test fully.`
      : fetchError
      ? `✗ Could not reach ${webhookUrl} — ${fetchError}`
      : `✗ Webhook returned ${webhookStatus} — signature may not match any configured secret.`,
  });
}
