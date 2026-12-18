import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GRAPH = "https://graph.facebook.com/v21.0";
const CALLBACK_URL = "https://playbookpaddles.com/api/webhooks/meta";

/**
 * Two subscription levels are both required for Meta webhooks to deliver:
 *
 * 1. APP-LEVEL  — POST /{app-id}/subscriptions (app access token)
 *    Registers the callback URL with Meta for a given object type (instagram / page).
 *    Without this, Meta never sends any events regardless of account-level state.
 *
 * 2. ACCOUNT-LEVEL — POST /{page-id or ig-id}/subscribed_apps (page access token)
 *    Grants this app permission to receive events for that specific account.
 *
 * This endpoint performs both. Click "Re-subscribe Webhooks" after any reconnect
 * or if comments stop triggering replies.
 */
export async function POST(_req: NextRequest) {
  const supabase = getSupabaseAdmin();
  const dbErrors: string[] = [];

  // -------------------------------------------------------------------------
  // 1. APP-LEVEL SUBSCRIPTIONS
  //    One call each for instagram + page objects. Meta verifies our callback
  //    URL by sending a GET challenge — our /api/webhooks/meta GET handler
  //    responds automatically.
  // -------------------------------------------------------------------------
  const APP_ID = process.env.META_APP_ID;
  const APP_SECRET = process.env.META_APP_SECRET;
  const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN;

  const appLevelResults: Array<{ object: string; ok: boolean; body?: any; used_oauth_secret?: boolean }> = [];

  // Also try the OAuth app secret as a fallback — some setups have two Meta apps
  // (one for OAuth page connections, one for webhooks) with different secrets.
  const APP_SECRET_OAUTH = process.env.META_APP_SECRET_OAUTH || process.env.META_OAUTH_APP_SECRET;

  if (APP_ID && APP_SECRET && VERIFY_TOKEN) {
    // Try main secret first; if it fails with an auth error, retry with the OAuth secret.
    const appToken = `${APP_ID}|${APP_SECRET}`;
    const appTokenOauth = APP_SECRET_OAUTH ? `${APP_ID}|${APP_SECRET_OAUTH}` : null;
    for (const { object, fields } of [
      { object: "instagram", fields: "comments,messages" },
      { object: "page",      fields: "feed" },
    ]) {
      const body = new URLSearchParams({
        object,
        callback_url: CALLBACK_URL,
        fields,
        verify_token: VERIFY_TOKEN,
        access_token: appToken,
      });
      try {
        const res = await fetch(`${GRAPH}/${APP_ID}/subscriptions`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
        });
        const data = await res.json().catch(() => ({}));
        const authFailed = data?.error?.code === 190 || data?.error?.type === "OAuthException";

        // If main secret failed with an auth error, retry with the OAuth secret
        if (authFailed && appTokenOauth) {
          const body2 = new URLSearchParams({
            object,
            callback_url: CALLBACK_URL,
            fields,
            verify_token: VERIFY_TOKEN,
            access_token: appTokenOauth,
          });
          const res2 = await fetch(`${GRAPH}/${APP_ID}/subscriptions`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: body2.toString(),
          });
          const data2 = await res2.json().catch(() => ({}));
          appLevelResults.push({ object, ok: !!(res2.ok || data2?.success), body: data2, used_oauth_secret: true });
          if (!res2.ok && !data2?.success) {
            console.error(`[subscribe-pages] app-level ${object} subscription failed (both secrets):`, data2);
          }
        } else {
          appLevelResults.push({ object, ok: !!(res.ok || data?.success), body: data });
          if (!res.ok && !data?.success) {
            console.error(`[subscribe-pages] app-level ${object} subscription failed:`, data);
          }
        }
      } catch (err: any) {
        appLevelResults.push({ object, ok: false, body: { error: String(err) } });
      }
    }
  } else {
    const missing = [
      !APP_ID && "META_APP_ID",
      !APP_SECRET && "META_APP_SECRET",
      !VERIFY_TOKEN && "META_WEBHOOK_VERIFY_TOKEN",
    ].filter(Boolean);
    appLevelResults.push({
      object: "all",
      ok: false,
      body: { error: `Missing env vars: ${missing.join(", ")} — cannot set app-level subscription` },
    });
  }

  // -------------------------------------------------------------------------
  // 2. ACCOUNT-LEVEL SUBSCRIPTIONS
  //    Per-page and per-IG-account grants so each account sends events to our app.
  // -------------------------------------------------------------------------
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
    // Subscribe the FB Page to `feed` (covers all Facebook post/carousel comments)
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

    // Subscribe the linked IG Business Account to `comments,messages`
    const igId = (conn as any).metadata?.ig_business_account_id;
    if (igId) {
      await subscribeIgAccount(igId, conn.account_name, conn.access_token, igResults);
    }
  }

  // Also subscribe any standalone IG connections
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
    app_level: { results: appLevelResults },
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
