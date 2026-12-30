import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { pollChannel } from "@/lib/youtube/pollerV2";
import type { YoutubeConnection } from "@/lib/youtube/tokenRefresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/admin/auto-reply/yt-poll-now
 *
 * Admin-only trigger to run the YouTube comment poll immediately.
 * Useful for testing without waiting for the cron schedule.
 * Also performs a quick video cache check and reports if it's empty.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();

  const { data: connections, error: connErr } = await supabase
    .from("social_connections")
    .select("id, account_id, account_name, access_token, refresh_token, token_expires_at")
    .eq("platform", "youtube")
    .eq("is_active", true);

  if (connErr) {
    return NextResponse.json({ error: connErr.message }, { status: 500 });
  }

  if (!connections || connections.length === 0) {
    return NextResponse.json({
      error: "No active YouTube connection found. Connect your YouTube channel from the Connections page.",
    });
  }

  // Check if the video cache has any rows — if empty, guide the user.
  const { count: cacheCount } = await supabase
    .from("youtube_videos_cache")
    .select("*", { count: "exact", head: true });

  const results = [];
  let totalMatches = 0;
  let totalComments = 0;

  for (const conn of connections) {
    try {
      const r = await pollChannel(conn as YoutubeConnection);
      results.push({ account: conn.account_name, ...r });
      totalMatches += r.matches;
      totalComments += r.comments_found;
    } catch (err: any) {
      results.push({ account: conn.account_name, error: err.message });
    }
  }

  return NextResponse.json({
    polled_at: new Date().toISOString(),
    connections_checked: connections.length,
    video_cache_rows: cacheCount ?? 0,
    cache_warning: (cacheCount ?? 0) === 0
      ? "Video cache is empty — the daily yt-refresh-videos cron hasn't run yet. Poll will find no videos until then. Run /api/cron/yt-refresh-videos?secret=... manually once to seed the cache."
      : null,
    total_comments_found: totalComments,
    total_matches: totalMatches,
    results,
  });
}
