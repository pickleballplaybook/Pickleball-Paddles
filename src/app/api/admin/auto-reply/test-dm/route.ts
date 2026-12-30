import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { getConnection } from "@/lib/autoReply/connections";
import {
  sendInstagramPrivateReply,
  sendFacebookPrivateReply,
} from "@/lib/autoReply/metaSender";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/auto-reply/test-dm
 * Body: { platform: "instagram"|"facebook", comment_id: "...", page_account_id?: "..." }
 *
 * Sends a test DM against any comment ID using the current active connection.
 * Use this to verify DMs work after reconnecting, without waiting for a live comment.
 *
 * For Facebook: pass page_account_id = your Page ID so the right token is selected.
 * For Instagram: pass page_account_id = your IG Business Account ID.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { platform: string; comment_id: string; page_account_id?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { platform, comment_id, page_account_id } = body;
  if (!platform || !comment_id) {
    return NextResponse.json(
      { error: "platform and comment_id are required" },
      { status: 400 }
    );
  }
  if (platform !== "instagram" && platform !== "facebook") {
    return NextResponse.json(
      { error: "platform must be instagram or facebook" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const conn = await getConnection(
    supabase,
    platform as "instagram" | "facebook",
    page_account_id
  );

  if (!conn) {
    return NextResponse.json(
      { error: `No active ${platform} connection found` },
      { status: 400 }
    );
  }

  const testMessage = "✅ DM test from Pickleball Playbook auto-reply system";

  let result;
  if (platform === "instagram") {
    const igBusinessAccountId =
      conn.metadata?.ig_business_account_id || conn.account_id;
    result = await sendInstagramPrivateReply({
      igBusinessAccountId,
      commentId: comment_id,
      message: testMessage,
      accessToken: conn.access_token,
    });
    return NextResponse.json({
      platform,
      comment_id,
      ig_business_account_id: igBusinessAccountId,
      connection_account_name: conn.account_name,
      result,
    });
  } else {
    const pageId = conn.page_id || conn.account_id;
    result = await sendFacebookPrivateReply({
      pageId,
      commentId: comment_id,
      message: testMessage,
      pageAccessToken: conn.access_token,
    });
    return NextResponse.json({
      platform,
      comment_id,
      page_id: pageId,
      connection_account_name: conn.account_name,
      result,
    });
  }
}
