import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/auto-reply/webhook-loopback
 *
 * Sends a properly-signed fake Instagram comment webhook event to our own
 * /api/webhooks/meta endpoint, then checks whether a log row was created.
 *
 * If this passes → signature verification works, META_APP_SECRET is correct,
 * and webhook delivery is functional on our side. If real Meta webhooks still
 * don't work → the issue is Meta-side (app-level subscription not configured,
 * app in Development mode, or wrong callback URL in Meta Developer Console).
 */
export async function POST(req: NextRequest) {
  const cookie = req.cookies.get("shorts_auth");
  if (cookie?.value !== "ok") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json({ ok: false, error: "META_APP_SECRET is not set — cannot sign the test payload" });
  }

  const supabase = getSupabaseAdmin();

  // Find an active IG campaign so we can include a real keyword in the test comment.
  const { data: campaigns } = await supabase
    .from("auto_reply_campaigns")
    .select("id, name, keywords, platforms")
    .eq("is_active", true)
    .limit(10);

  const igCampaign = (campaigns || []).find(
    (c: any) => Array.isArray(c.platforms) && c.platforms.includes("instagram")
  );
  const keyword: string = igCampaign?.keywords?.[0] || null;
  const fakeCommentId = `loopback-${Date.now()}`;

  // Build a minimal valid Instagram comment webhook payload.
  const payload = {
    object: "instagram",
    entry: [
      {
        id: "000000000000000", // fake IG Business Account ID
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

  const rawBody = JSON.stringify(payload);
  const hmac = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const signature = `sha256=${hmac}`;

  // Determine our own base URL.
  const host = req.headers.get("host") || "playbookpaddles.com";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  const webhookUrl = `${protocol}://${host}/api/webhooks/meta`;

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
  await new Promise((r) => setTimeout(r, 400));

  // Check whether the webhook handler created a log row.
  const { data: logRow } = await supabase
    .from("auto_reply_logs")
    .select("id, reply_status, reply_error, dm_status, matched_keyword")
    .eq("comment_id", fakeCommentId)
    .maybeSingle();

  const signatureOk = webhookStatus === 200;

  return NextResponse.json({
    ok: signatureOk,
    signature_verified: signatureOk,
    webhook_url: webhookUrl,
    webhook_status: webhookStatus,
    webhook_response: webhookResponse,
    fetch_error: fetchError,
    keyword_used: keyword || "(no active IG campaign found — log row won't be created)",
    campaign_name: igCampaign?.name || null,
    log_row_created: !!logRow,
    log_row: logRow,
    diagnosis: signatureOk
      ? logRow
        ? "✓ Full round-trip works. If real Meta webhooks still don't trigger replies, the issue is in Meta Developer Console: check app-level Instagram webhook subscription and app mode (Development vs Live)."
        : keyword
        ? "✓ Signature OK — webhook handler is running. No log row because campaign match failed for the fake post ID. Pipeline is working; check Meta Developer Console for delivery."
        : "✓ Signature OK — webhook handler is running. No active IG campaign to match. Create a campaign to fully test."
      : fetchError
      ? `✗ Could not reach ${webhookUrl} — ${fetchError}`
      : `✗ Webhook returned ${webhookStatus} — META_APP_SECRET may be wrong or webhook handler has an error.`,
  });
}
