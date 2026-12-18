import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { processPendingLog } from "@/lib/autoReply/processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/auto-reply/retry
 * Body: { log_id: "uuid" }
 *
 * Retries the reply + DM for an existing log row. Useful when a token
 * expired or Meta returned a transient error and you want to re-fire
 * after fixing the issue.
 *
 * Step 6 will gate this behind admin auth. For now it's open in dev.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    // TODO Step 6: auth check
  }

  const body = await req.json().catch(() => ({}));
  const logId = body?.log_id;
  if (!logId) {
    return NextResponse.json({ error: "log_id required" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  // Load current state so we know what actually needs retrying.
  const { data: current } = await supabase
    .from("auto_reply_logs")
    .select("reply_status, dm_status")
    .eq("id", logId)
    .single();

  // Only reset statuses that haven't succeeded yet. Never reset reply_status
  // back to pending if it's already "sent" — that would re-send a duplicate reply.
  const resetFields: Record<string, string | null> = {
    dm_status: "pending",
    dm_error: null,
  };
  if (current?.reply_status !== "sent") {
    resetFields.reply_status = "pending";
    resetFields.reply_error = null;
  }

  await supabase
    .from("auto_reply_logs")
    .update(resetFields)
    .eq("id", logId);

  try {
    const result = await processPendingLog(supabase, logId);
    const { data: finalLog } = await supabase
      .from("auto_reply_logs")
      .select("id, reply_status, reply_error, dm_status, dm_error")
      .eq("id", logId)
      .single();
    return NextResponse.json({ ok: true, result, final: finalLog });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || String(err) },
      { status: 500 }
    );
  }
}
