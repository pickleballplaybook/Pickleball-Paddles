import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GRAPH = "https://graph.facebook.com/v21.0";

/**
 * GET /api/admin/auto-reply/check-subscriptions
 *
 * Reads the CURRENT subscription state from the Graph API (not what we last set,
 * but what Meta actually has on record):
 *
 *  - App-level: GET /{app-id}/subscriptions → shows callback URL + subscribed fields
 *  - Account-level: GET /{page-id|ig-id}/subscribed_apps → shows per-account grants
 *  - Recent webhook pings (from webhook_pings table if it exists)
 */
export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const APP_ID = process.env.META_APP_ID;
  const APP_SECRET = process.env.META_APP_SECRET;

  // -------------------------------------------------------------------------
  // 1. App-level subscription state
  // -------------------------------------------------------------------------
  const APP_SECRET_OAUTH = process.env.META_APP_SECRET_OAUTH || process.env.META_OAUTH_APP_SECRET;

  let appLevel: any = { error: "META_APP_ID or META_APP_SECRET not set" };
  if (APP_ID && APP_SECRET) {
    // Try main secret; fall back to OAuth secret if auth fails
    for (const secret of [APP_SECRET, APP_SECRET_OAUTH].filter(Boolean)) {
      const appToken = `${APP_ID}|${secret}`;
      try {
        const res = await fetch(`${GRAPH}/${APP_ID}/subscriptions?access_token=${encodeURIComponent(appToken)}`);
        const data = await res.json().catch(() => ({ error: "non-json response" }));
        const authFailed = data?.error?.code === 190 || data?.error?.type === "OAuthException";
        if (!authFailed || secret === APP_SECRET_OAUTH) {
          appLevel = data;
          break;
        }
        // auth failed with main secret — try next
      } catch (err: any) {
        appLevel = { error: String(err) };
        break;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. Account-level subscription state
  // -------------------------------------------------------------------------
  const supabase = getSupabaseAdmin();

  const { data: fbConns } = await supabase
    .from("social_connections")
    .select("account_id, account_name, access_token, metadata")
    .eq("platform", "facebook")
    .eq("is_active", true);

  const { data: igConns } = await supabase
    .from("social_connections")
    .select("account_id, account_name, access_token, metadata")
    .eq("platform", "instagram")
    .eq("is_active", true);

  const fbAccountLevel: any[] = [];
  for (const conn of fbConns || []) {
    try {
      const res = await fetch(
        `${GRAPH}/${conn.account_id}/subscribed_apps?access_token=${encodeURIComponent(conn.access_token)}`
      );
      const data = await res.json().catch(() => ({}));
      fbAccountLevel.push({ page: conn.account_name || conn.account_id, page_id: conn.account_id, subscribed: data });
    } catch (err: any) {
      fbAccountLevel.push({ page: conn.account_name || conn.account_id, page_id: conn.account_id, subscribed: { error: String(err) } });
    }
  }

  const igAccountLevel: any[] = [];
  const seenIds = new Set<string>();

  // Check IG accounts linked via FB connections
  for (const conn of fbConns || []) {
    const igId = (conn as any).metadata?.ig_business_account_id;
    if (igId && !seenIds.has(igId)) {
      seenIds.add(igId);
      try {
        const res = await fetch(
          `${GRAPH}/${igId}/subscribed_apps?access_token=${encodeURIComponent(conn.access_token)}`
        );
        const data = await res.json().catch(() => ({}));
        igAccountLevel.push({ ig_account: conn.account_name || igId, ig_id: igId, subscribed: data });
      } catch (err: any) {
        igAccountLevel.push({ ig_account: conn.account_name || igId, ig_id: igId, subscribed: { error: String(err) } });
      }
    }
  }

  // Check standalone IG connections
  for (const conn of igConns || []) {
    const igId = (conn as any).metadata?.ig_business_account_id || conn.account_id;
    if (igId && !seenIds.has(igId)) {
      seenIds.add(igId);
      try {
        const res = await fetch(
          `${GRAPH}/${igId}/subscribed_apps?access_token=${encodeURIComponent(conn.access_token)}`
        );
        const data = await res.json().catch(() => ({}));
        igAccountLevel.push({ ig_account: conn.account_name || igId, ig_id: igId, subscribed: data });
      } catch (err: any) {
        igAccountLevel.push({ ig_account: conn.account_name || igId, ig_id: igId, subscribed: { error: String(err) } });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. Recent webhook pings (table may not exist yet — ignore error)
  // -------------------------------------------------------------------------
  let pings: any[] | null = null;
  try {
    const { data } = await supabase
      .from("webhook_pings")
      .select("received_at, raw_object, fields_seen, entry_count, sig_valid")
      .order("received_at", { ascending: false })
      .limit(10);
    pings = data;
  } catch {
    // table doesn't exist yet
  }

  return NextResponse.json({
    checked_at: new Date().toISOString(),
    app_level: appLevel,
    facebook_account_level: fbAccountLevel,
    instagram_account_level: igAccountLevel,
    recent_pings: pings ?? "webhook_pings table not set up yet",
  });
}
