import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { findMatchingCampaign, userAlreadyTriggered } from "@/lib/autoReply/matcher";
import { processPendingLog } from "@/lib/autoReply/processor";
import type { Platform } from "@/lib/autoReply/matcher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/auto-reply/test-comment
 * Simulates an incoming comment event and runs the full pipeline:
 * campaign match → log insert → reply + DM.
 *
 * Body: {
 *   platform: "instagram" | "facebook",
 *   comment_text: string,
 *   post_id?: string,       // leave blank for "all" campaigns
 *   commenter_id?: string,  // defaults to "test-user"
 *   commenter_username?: string,
 * }
 *
 * Returns step-by-step details so you can see exactly where things break.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const platform: Platform = body.platform ?? "instagram";
  const comment_text: string = body.comment_text ?? "";
  const post_id: string = body.post_id ?? "test-post-id";
  const commenter_id: string = body.commenter_id ?? "test-user-id";
  const commenter_username: string = body.commenter_username ?? "test_user";

  if (!comment_text) {
    return NextResponse.json({ error: "comment_text is required" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const steps: Record<string, any> = {};

  // Step 1: find matching campaign
  const match = await findMatchingCampaign(supabase, { platform, postId: post_id, commentText: comment_text });
  steps.campaign_match = match
    ? { found: true, campaign_id: match.campaign.id, campaign_name: match.campaign.name, keyword: match.matchedKeyword }
    : { found: false, reason: "no campaign keyword matched this comment on this platform" };

  if (!match) {
    return NextResponse.json({ ok: false, steps });
  }

  // Step 2: check match_once_per_user
  if (match.campaign.match_once_per_user) {
    const already = await userAlreadyTriggered(supabase, match.campaign.id, platform, commenter_id);
    steps.already_triggered = already;
    if (already) {
      return NextResponse.json({ ok: false, steps, reason: "user already triggered this campaign (match_once_per_user=true, reply_status=sent exists)" });
    }
  }

  // Step 3: insert log row (use test prefix so it's clear in logs)
  const { data: logRow, error: insertErr } = await supabase
    .from("auto_reply_logs")
    .insert({
      campaign_id: match.campaign.id,
      platform,
      post_id,
      comment_id: `test-${Date.now()}`,
      commenter_id,
      commenter_username,
      comment_text,
      matched_keyword: match.matchedKeyword,
      reply_status: "pending",
      dm_status: "pending",
    })
    .select()
    .single();

  if (insertErr) {
    steps.log_insert = { ok: false, error: insertErr.message };
    return NextResponse.json({ ok: false, steps });
  }
  steps.log_insert = { ok: true, log_id: logRow.id };

  // Step 4: process (send reply + DM)
  const result = await processPendingLog(supabase, logRow.id);
  steps.process = result;

  // Step 5: read back the final row state
  const { data: finalRow } = await supabase
    .from("auto_reply_logs")
    .select("reply_status, reply_error, dm_status, dm_error")
    .eq("id", logRow.id)
    .single();
  steps.final_status = finalRow;

  return NextResponse.json({ ok: result.replyOk, steps });
}
