import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GRAPH = "https://graph.facebook.com/v21.0";

// Re-subscribes all connected FB Pages to `feed` webhooks AND all linked
// IG Business Accounts to `comments,messages` webhooks. Call this any time
// a reconnect may have broken webhook delivery (e.g. token rotation, page
// disconnect/reconnect). The IG subscription is what drives comment events —
// without it, Instagram comments silently stop triggering auto-replies.
export async function POST(_req: NextRequest) {
  const supabase = getSupabaseAdmin();
  const dbErrors: string[] = [];

  // --- Facebook Pages: subscribe to `feed` ---
  const { data: fbConns, error: fbErr } = await supabase
    .from("social_connections")
    .select("*")
    .eq("platform", "facebook")
    .eq("is_active", true);

  if (fbErr) {
    console.error("[subscribe-pages] FB query error:", fbErr);
    dbErrors.push(`FB query failed: ${fbErr.message}`);
  }

  const fbResults: Array<{ page: string; page_id: string; ok: boolean; body?: any }> = [];
  const igResults: Array<{ ig_account: string; ig_id: string; ok: boolean; body?: any }> = [];

  for (const conn of fbConns || []) {
    // Subscribe the FB Page to `feed` (covers Facebook post comments)
    const url = `${GRAPH}/${conn.account_id}/subscribed_apps`;
    const body = new URLSearchParams({
      subscribed_fields: "feed",
      access_token: conn.access_token,
    });
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      const data = await res.json().catch(() => ({}));
      fbResults.push({ page: conn.account_name || conn.account_id, page_id: conn.account_id, ok: res.ok, body: data });
    } catch (err: any) {
      fbResults.push({ page: conn.account_name || conn.account_id, page_id: conn.account_id, ok: false, body: { error: String(err) } });
    }

    // Subscribe the linked IG Business Account to `comments` (drives IG webhook events)
    const igId = (conn as any).metadata?.ig_business_account_id;
    if (igId) {
      await subscribeIgAccount(igId, conn.account_name, conn.access_token, igResults);
    }
  }

  // Also subscribe any IG connections that have ig_business_account_id in their own metadata
  const { data: igConns, error: igErr } = await supabase
    .from("social_connections")
    .select("*")
    .eq("platform", "instagram")
    .eq("is_active", true);

  if (igErr) {
    console.error("[subscribe-pages] IG query error:", igErr);
    dbErrors.push(`IG query failed: ${igErr.message}`);
  }

  for (const conn of igConns || []) {
    const igId = (conn as any).metadata?.ig_business_account_id || conn.account_id;
    if (igId && !igResults.find((r) => r.ig_id === igId)) {
      await subscribeIgAccount(igId, conn.account_name, conn.access_token, igResults);
    }
  }

  return NextResponse.json({
    subscribed_at: new Date().toISOString(),
    db_errors: dbErrors,
    debug: {
      fb_connections_found: fbConns?.length ?? 0,
      ig_connections_found: igConns?.length ?? 0,
    },
    facebook: { page_count: fbResults.length, results: fbResults },
    instagram: { account_count: igResults.length, results: igResults },
  });
}

async function subscribeIgAccount(
  igId: string,
  name: string | null,
  accessToken: string,
  results: Array<{ ig_account: string; ig_id: string; ok: boolean; body?: any }>
) {
  const url = `${GRAPH}/${igId}/subscribed_apps`;
  const body = new URLSearchParams({
    subscribed_fields: "comments,messages",
    access_token: accessToken,
  });
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const data = await res.json().catch(() => ({}));
    results.push({ ig_account: name ?? igId, ig_id: igId, ok: res.ok, body: data });
  } catch (err: any) {
    results.push({ ig_account: name ?? igId, ig_id: igId, ok: false, body: { error: String(err) } });
  }
}

// GET variant for convenience — same behavior, callable from a browser.
export async function GET(req: NextRequest) {
  return POST(req);
}
