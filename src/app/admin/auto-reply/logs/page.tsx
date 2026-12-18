"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { RefreshCw, RotateCcw, Wifi } from "lucide-react";

type LogRow = {
  id: string;
  created_at: string;
  platform: "instagram" | "facebook" | "youtube";
  comment_id: string;
  commenter_username: string | null;
  comment_text: string | null;
  matched_keyword: string | null;
  reply_status: string;
  reply_error: string | null;
  reply_id: string | null;
  dm_status: string;
  dm_error: string | null;
  dm_id: string | null;
};

const STATUS_COLOR: Record<string, string> = {
  sent: "text-green-400 bg-green-950 border-green-800",
  pending: "text-yellow-400 bg-yellow-950 border-yellow-800",
  failed: "text-red-400 bg-red-950 border-red-800",
  skipped: "text-gray-400 bg-gray-900 border-gray-700",
  not_applicable: "text-gray-500 bg-gray-950 border-gray-800",
};

function StatusChip({ status }: { status: string }) {
  const cls = STATUS_COLOR[status] ?? "text-gray-300 bg-gray-900 border-gray-700";
  return (
    <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cls}`}>
      {status}
    </span>
  );
}

function PlatformDot({ platform }: { platform: string }) {
  const colors: Record<string, string> = {
    instagram: "bg-pink-500",
    facebook: "bg-blue-500",
    youtube: "bg-red-500",
  };
  return (
    <span className={`inline-block h-2 w-2 rounded-full ${colors[platform] ?? "bg-gray-500"}`} title={platform} />
  );
}

export default function AutoReplyLogsPage() {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [resubscribing, setResubscribing] = useState(false);
  const [resubResult, setResubResult] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [testingDm, setTestingDm] = useState<string | null>(null);
  const [dmTestResults, setDmTestResults] = useState<Record<string, any>>({});
  const [filter, setFilter] = useState<"all" | "sent" | "failed">("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auto-reply/recent-logs");
      const data = await res.json();
      setRows(data.rows || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const [resubDetails, setResubDetails] = useState<string[]>([]);
  const [loopbackRunning, setLoopbackRunning] = useState(false);
  const [loopbackPlatform, setLoopbackPlatform] = useState<"instagram" | "facebook">("instagram");
  const [loopbackResult, setLoopbackResult] = useState<any>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [subStatus, setSubStatus] = useState<any>(null);
  const [ytPolling, setYtPolling] = useState(false);
  const [ytPollResult, setYtPollResult] = useState<any>(null);
  const [testOpen, setTestOpen] = useState(false);
  const [testPlatform, setTestPlatform] = useState<"instagram" | "facebook">("instagram");
  const [testText, setTestText] = useState("");
  const [testPostId, setTestPostId] = useState("");
  const [testRunning, setTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [envHealth, setEnvHealth] = useState<Record<string, boolean> | null>(null);

  const resubscribe = async () => {
    setResubscribing(true);
    setResubResult(null);
    setResubDetails([]);
    try {
      const res = await fetch("/api/admin/auto-reply/subscribe-pages", { method: "POST" });
      const data = await res.json();
      const fbResults: any[] = data.facebook?.results || [];
      const igResults: any[] = data.instagram?.results || [];
      const appResults: any[] = data.app_level?.results || [];
      const dbErrors: string[] = data.db_errors || [];
      const debug = data.debug || {};
      const total = fbResults.length + igResults.length;
      const allAccountOk = total > 0 && [...fbResults, ...igResults].every((r) => r.ok);
      const allAppOk = appResults.length > 0 && appResults.every((r) => r.ok);
      const appFailed = appResults.filter((r) => !r.ok);

      const details: string[] = [];

      if (appFailed.length > 0) {
        details.push(...appFailed.map((r) => `app-level ${r.object}: ${r.body?.error?.message || JSON.stringify(r.body).slice(0, 120)}`));
      }

      if (dbErrors.length > 0) {
        setResubResult(`⚠ Database error — could not read connections`);
        setResubDetails([...details, ...dbErrors]);
      } else if (total === 0) {
        setResubResult(`⚠ No active connections (FB: ${debug.fb_connections_found ?? 0}, IG: ${debug.ig_connections_found ?? 0}) — reconnect from Connections page`);
        setResubDetails(details);
      } else if (allAccountOk && allAppOk) {
        setResubResult("✓ App-level + account-level webhooks subscribed — events should now flow");
        setResubDetails(details);
      } else {
        const failed = [...fbResults, ...igResults].filter((r) => !r.ok);
        details.push(...failed.map((r) => {
          const name = r.page || r.ig_account || r.page_id || r.ig_id || "unknown";
          const errMsg = r.body?.error?.message || JSON.stringify(r.body).slice(0, 150);
          return `${name}: ${errMsg}`;
        }));
        const ok = [...fbResults, ...igResults].filter((r) => r.ok).length;
        const appOkCount = appResults.filter((r) => r.ok).length;
        setResubResult(`${appOkCount < appResults.length ? "⚠ App-level partial — " : ""}${ok}/${total} account subscriptions succeeded`);
        setResubDetails(details);
      }
    } catch (e: any) {
      setResubResult(`Error: ${e.message}`);
    } finally {
      setResubscribing(false);
    }
  };

  const checkStatus = async () => {
    setCheckingStatus(true);
    setSubStatus(null);
    try {
      const res = await fetch("/api/admin/auto-reply/check-subscriptions");
      const data = await res.json();
      setSubStatus(data);
    } catch (e: any) {
      setSubStatus({ error: e.message });
    } finally {
      setCheckingStatus(false);
    }
  };

  const runYtPoll = async () => {
    setYtPolling(true);
    setYtPollResult(null);
    try {
      const res = await fetch("/api/admin/auto-reply/yt-poll-now", { method: "POST" });
      const data = await res.json();
      setYtPollResult(data);
      if (!data.error) await load();
    } catch (e: any) {
      setYtPollResult({ error: e.message });
    } finally {
      setYtPolling(false);
    }
  };

  const runLoopback = async (platform: "instagram" | "facebook") => {
    setLoopbackPlatform(platform);
    setLoopbackRunning(true);
    setLoopbackResult(null);
    try {
      const res = await fetch("/api/admin/auto-reply/webhook-loopback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform }),
      });
      const data = await res.json();
      setLoopbackResult(data);
    } catch (e: any) {
      setLoopbackResult({ ok: false, diagnosis: `Error: ${e.message}` });
    } finally {
      setLoopbackRunning(false);
    }
  };

  const testDm = async (row: LogRow) => {
    setTestingDm(row.id);
    setDmTestResults((prev) => ({ ...prev, [row.id]: null }));
    try {
      const res = await fetch("/api/admin/auto-reply/test-dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: row.platform, comment_id: row.comment_id }),
      });
      const data = await res.json();
      setDmTestResults((prev) => ({ ...prev, [row.id]: data }));
    } catch (e: any) {
      setDmTestResults((prev) => ({ ...prev, [row.id]: { error: e.message } }));
    } finally {
      setTestingDm(null);
    }
  };

  const retry = async (logId: string) => {
    setRetrying(logId);
    try {
      const res = await fetch("/api/admin/auto-reply/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ log_id: logId }),
      });
      const data = await res.json();
      if (data.ok) {
        await load();
      } else {
        alert(`Retry failed: ${data.error || "unknown error"}`);
      }
    } finally {
      setRetrying(null);
    }
  };

  const runTest = async () => {
    if (!testText.trim()) return;
    setTestRunning(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/auto-reply/test-comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: testPlatform,
          comment_text: testText,
          post_id: testPostId || undefined,
        }),
      });
      const data = await res.json();
      setTestResult(data);
      if (data.ok) await load();
    } catch (e: any) {
      setTestResult({ error: e.message });
    } finally {
      setTestRunning(false);
    }
  };

  const filtered = rows.filter((r) => {
    if (filter === "sent") return r.reply_status === "sent";
    if (filter === "failed") return r.reply_status === "failed";
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <main className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/admin/auto-reply" className="text-sm text-gray-400 hover:text-white">
              ← Campaigns
            </Link>
            <span className="text-gray-700">/</span>
            <h1 className="text-2xl font-bold tracking-tight">Activity Logs</h1>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Re-subscribe webhooks */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Wifi className="h-4 w-4 text-gray-400" />
                <span className="font-semibold text-sm">Webhook Subscriptions</span>
              </div>
              <p className="text-xs text-gray-400">
                If comments aren&apos;t triggering replies, your webhook subscription may have lapsed.
                Click to re-subscribe your FB Page and Instagram account to comment events.
              </p>
              {resubResult && (
                <div className="mt-2">
                  <p className={`text-xs font-medium ${resubResult.startsWith("✓") ? "text-green-400" : "text-amber-400"}`}>
                    {resubResult}
                  </p>
                  {resubDetails.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {resubDetails.map((d, i) => (
                        <li key={i} className="text-[11px] text-red-400 font-mono">{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <button
                onClick={resubscribe}
                disabled={resubscribing}
                className="rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-2 text-sm font-bold text-white"
              >
                {resubscribing ? "Subscribing…" : "Re-subscribe Webhooks"}
              </button>
              <button
                onClick={checkStatus}
                disabled={checkingStatus}
                className="rounded-xl border border-gray-700 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-gray-300"
              >
                {checkingStatus ? "Checking…" : "🔍 Check Status"}
              </button>
              <button
                onClick={() => runLoopback("instagram")}
                disabled={loopbackRunning}
                className="rounded-xl border border-gray-700 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-gray-300"
              >
                {loopbackRunning && loopbackPlatform === "instagram" ? "Testing…" : "🔁 Test IG Delivery"}
              </button>
              <button
                onClick={() => runLoopback("facebook")}
                disabled={loopbackRunning}
                className="rounded-xl border border-gray-700 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-gray-300"
              >
                {loopbackRunning && loopbackPlatform === "facebook" ? "Testing…" : "🔁 Test FB Delivery"}
              </button>
            </div>
          </div>
          {loopbackResult && (
            <div className={`mt-3 rounded-xl border p-3 text-xs font-mono space-y-1 ${loopbackResult.ok ? "border-green-800 bg-green-950 text-green-300" : "border-red-800 bg-red-950 text-red-300"}`}>
              <p className="font-semibold text-sm">{loopbackResult.diagnosis}</p>
              <p>Platform: {loopbackResult.platform ?? "instagram"} | Signature verified: {String(loopbackResult.signature_verified)} | Webhook: {loopbackResult.webhook_status ?? loopbackResult.fetch_error ?? "—"}</p>
              <p>Log row created: {String(loopbackResult.log_row_created)} | Campaign: {loopbackResult.campaign_name ?? "none"} | Keyword: {loopbackResult.keyword_used}</p>
              {loopbackResult.log_row && (
                <>
                  <p className={loopbackResult.log_row.reply_status === "sent" ? "text-green-300" : "text-amber-300"}>
                    Reply: {loopbackResult.log_row.reply_status}{loopbackResult.log_row.reply_error ? ` — ${loopbackResult.log_row.reply_error}` : ""}
                  </p>
                  <p className={loopbackResult.log_row.dm_status === "sent" ? "text-green-300" : loopbackResult.log_row.dm_status === "failed" ? "text-red-300" : "text-amber-300"}>
                    DM: {loopbackResult.log_row.dm_status}{loopbackResult.log_row.dm_error ? ` — ${loopbackResult.log_row.dm_error}` : ""}
                  </p>
                </>
              )}
            </div>
          )}

          {subStatus && (
            <div className="mt-3 rounded-xl border border-gray-700 bg-gray-950 p-3 text-xs font-mono space-y-2">
              <p className="text-gray-400 font-semibold text-sm">Subscription Status</p>

              {/* App-level */}
              <div>
                <p className="text-gray-500 uppercase tracking-wide mb-1">App-level (Meta Developer Console)</p>
                {subStatus.app_level?.data ? (
                  subStatus.app_level.data.length === 0 ? (
                    <p className="text-red-400">⚠ No app-level subscriptions found — click Re-subscribe Webhooks</p>
                  ) : (
                    subStatus.app_level.data.map((s: any, i: number) => {
                      // Meta returns fields as [{name, version}] objects
                      const fieldNames = (s.fields || []).map((f: any) => f.name || String(f)).join(", ");
                      return (
                        <p key={i} className={s.active ? "text-green-400" : "text-amber-400"}>
                          {s.active ? "✓" : "○"} {s.object} → fields: [{fieldNames}] | url: {s.callback_url}
                        </p>
                      );
                    })
                  )
                ) : (
                  <p className="text-red-400">
                    {subStatus.app_level?.error?.message
                      || subStatus.app_level?.message
                      || (typeof subStatus.app_level === "string" ? subStatus.app_level : JSON.stringify(subStatus.app_level))}
                  </p>
                )}
              </div>

              {/* Account-level IG */}
              {subStatus.instagram_account_level?.length > 0 && (
                <div>
                  <p className="text-gray-500 uppercase tracking-wide mb-1">Instagram account-level</p>
                  {subStatus.instagram_account_level.map((a: any, i: number) => {
                    const apps = a.subscribed?.data || [];
                    const hasComments = apps.some((ap: any) => ap.subscribed_fields?.includes("comments"));
                    return (
                      <p key={i} className={hasComments ? "text-green-400" : "text-amber-400"}>
                        {hasComments ? "✓" : "○"} {a.ig_account} (id: {a.ig_id}) | fields: [{apps.flatMap((ap: any) => ap.subscribed_fields || []).join(", ") || "none"}]
                      </p>
                    );
                  })}
                </div>
              )}

              {/* Account-level FB */}
              {subStatus.facebook_account_level?.length > 0 && (
                <div>
                  <p className="text-gray-500 uppercase tracking-wide mb-1">Facebook account-level</p>
                  {subStatus.facebook_account_level.map((a: any, i: number) => {
                    const apps = a.subscribed?.data || [];
                    const hasFeed = apps.some((ap: any) => ap.subscribed_fields?.includes("feed"));
                    return (
                      <p key={i} className={hasFeed ? "text-green-400" : "text-amber-400"}>
                        {hasFeed ? "✓" : "○"} {a.page} (id: {a.page_id}) | fields: [{apps.flatMap((ap: any) => ap.subscribed_fields || []).join(", ") || "none"}]
                      </p>
                    );
                  })}
                </div>
              )}

              {/* Recent pings */}
              <div>
                <p className="text-gray-500 uppercase tracking-wide mb-1">Recent webhook arrivals</p>
                {!Array.isArray(subStatus.recent_pings) ? (
                  <p className="text-gray-500">Run migration to enable ping tracking</p>
                ) : subStatus.recent_pings.length === 0 ? (
                  <p className="text-amber-400">⚠ No webhook events received — Meta may not be sending events</p>
                ) : (
                  subStatus.recent_pings.slice(0, 5).map((p: any, i: number) => (
                    <p key={i} className={p.sig_valid ? "text-green-400" : "text-red-400"}>
                      {p.sig_valid ? "✓" : "✗"} {new Date(p.received_at).toLocaleTimeString()} | {p.raw_object} | fields: [{(p.fields_seen || []).join(", ")}] | {p.entry_count} entries
                    </p>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* YouTube poll panel */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-red-500 text-sm font-bold">▶</span>
                <span className="font-semibold text-sm">YouTube Comment Polling</span>
              </div>
              <p className="text-xs text-gray-400">
                YouTube has no webhooks — a cron job polls for new comments every 2 minutes.
                Click to run a poll immediately and see results.
              </p>
              {ytPollResult && (
                <div className={`mt-2 rounded-xl border p-3 text-xs font-mono space-y-1 ${ytPollResult.error ? "border-red-800 bg-red-950 text-red-300" : "border-green-800 bg-green-950 text-green-300"}`}>
                  {ytPollResult.error
                    ? <p className="font-semibold">{ytPollResult.error}</p>
                    : <>
                      <p className="font-semibold text-sm">
                        {ytPollResult.total_matches > 0
                          ? `✓ ${ytPollResult.total_matches} keyword match(es) found and replied`
                          : ytPollResult.total_comments_found > 0
                          ? `✓ ${ytPollResult.total_comments_found} comment(s) scanned — no keyword matches`
                          : `✓ Polled ${ytPollResult.connections_checked} connection(s) — no new comments`}
                      </p>
                      {ytPollResult.cache_warning && (
                        <p className="text-amber-300">{ytPollResult.cache_warning}</p>
                      )}
                      {(ytPollResult.results || []).map((r: any, i: number) => (
                        <p key={i}>
                          {r.account}: {r.error ? `✗ ${r.error}` : `${r.videos_checked} videos, ${r.comments_found} comments, ${r.matches} matches${r.errors?.length ? ` | errs: ${r.errors.join("; ")}` : ""}`}
                        </p>
                      ))}
                    </>
                  }
                </div>
              )}
            </div>
            <button
              onClick={runYtPoll}
              disabled={ytPolling}
              className="shrink-0 rounded-xl border border-red-800 bg-red-950 hover:bg-red-900 disabled:opacity-50 px-4 py-2 text-sm font-bold text-red-300"
            >
              {ytPolling ? "Polling…" : "▶ Run YT Poll Now"}
            </button>
          </div>
        </div>

        {/* Manual test panel */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900">
          <button
            onClick={() => {
            const next = !testOpen;
            setTestOpen(next);
            if (next && !envHealth) {
              fetch("/api/admin/auto-reply/webhook-health")
                .then((r) => r.json())
                .then((d) => setEnvHealth(d.env || {}))
                .catch(() => {});
            }
          }}
            className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold text-gray-300 hover:text-white"
          >
            <span>🧪 Test comment pipeline (bypasses webhook)</span>
            <span className="text-gray-500 text-xs">{testOpen ? "▲ hide" : "▼ show"}</span>
          </button>
          {testOpen && (
            <div className="px-5 pb-5 space-y-3 border-t border-gray-800 pt-4">
              <p className="text-xs text-gray-400">
                Simulates a comment event end-to-end: finds matching campaign, sends reply, records log.
                Use this to confirm matching and tokens work before debugging the webhook.
              </p>
              {envHealth && (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(envHealth).map(([k, v]) => (
                    <span key={k} className={`text-[10px] font-mono px-2 py-0.5 rounded border ${v ? "text-green-400 border-green-800 bg-green-950" : "text-red-400 border-red-800 bg-red-950"}`}>
                      {v ? "✓" : "✗"} {k}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2 flex-wrap">
                <select
                  value={testPlatform}
                  onChange={(e) => setTestPlatform(e.target.value as any)}
                  className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white"
                >
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                </select>
                <input
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  placeholder="Comment text (e.g. drill)"
                  className="flex-1 min-w-48 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500"
                />
                <input
                  value={testPostId}
                  onChange={(e) => setTestPostId(e.target.value)}
                  placeholder="Post ID (optional)"
                  className="w-48 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500"
                />
                <button
                  onClick={runTest}
                  disabled={testRunning || !testText.trim()}
                  className="rounded-lg bg-accent-500 hover:bg-accent-400 disabled:bg-gray-700 disabled:text-gray-500 text-black font-bold px-4 py-1.5 text-sm"
                >
                  {testRunning ? "Running…" : "Run Test"}
                </button>
              </div>
              {testResult && (
                <div className="rounded-xl bg-gray-950 border border-gray-800 p-3 space-y-1.5">
                  {testResult.error && (
                    <p className="text-red-400 text-xs font-mono">{testResult.error}</p>
                  )}
                  {testResult.steps && Object.entries(testResult.steps).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-gray-500 text-[11px] font-mono uppercase">{k}: </span>
                      <span className={`text-[11px] font-mono ${
                        JSON.stringify(v).includes('"ok":false') || JSON.stringify(v).includes('"found":false')
                          ? "text-red-400" : "text-green-400"
                      }`}>
                        {JSON.stringify(v)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-2">
          <div className="inline-flex bg-gray-900 border border-gray-800 rounded-xl p-1">
            {(["all", "sent", "failed"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 text-sm font-medium rounded-lg capitalize transition ${
                  filter === f ? "bg-accent-500 text-black" : "text-gray-400 hover:text-white"
                }`}
              >
                {f}
                <span className="ml-1.5 text-[11px] opacity-70">
                  {f === "all" ? rows.length : rows.filter((r) => r.reply_status === f).length}
                </span>
              </button>
            ))}
          </div>
          <span className="text-xs text-gray-500">Last 50 events</span>
        </div>

        {/* Empty states */}
        {loading ? (
          <div className="text-sm text-gray-500 py-8 text-center">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-700 bg-gray-900 p-10 text-center">
            <p className="text-gray-400 font-medium mb-1">No events yet</p>
            <p className="text-xs text-gray-500">
              Events appear here when a comment matches a campaign keyword.
              If you&apos;re expecting activity, click <strong>Re-subscribe Webhooks</strong> above
              to make sure Meta is sending events to this server.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-sm text-gray-500 py-6 text-center">No {filter} entries.</div>
        ) : (
          <div className="space-y-2">
            {filtered.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-gray-800 bg-gray-900 p-4"
              >
                <div className="flex items-start gap-3">
                  <PlatformDot platform={row.platform} />
                  <div className="flex-1 min-w-0">
                    {/* Top row: user + time */}
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-sm font-medium text-gray-200">
                        {row.commenter_username ? `@${row.commenter_username}` : "unknown"}
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(row.created_at).toLocaleString()}
                      </span>
                    </div>

                    {/* Comment text */}
                    {row.comment_text && (
                      <p className="text-sm text-gray-300 mb-1 italic truncate max-w-xl">
                        &ldquo;{row.comment_text}&rdquo;
                      </p>
                    )}

                    {/* Keyword hit */}
                    {row.matched_keyword && (
                      <span className="inline-block rounded bg-accent-500/15 border border-accent-500/30 px-2 py-0.5 text-[10px] font-mono text-accent-300 mr-2 mb-2">
                        keyword: {row.matched_keyword}
                      </span>
                    )}

                    {/* Statuses */}
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-[11px] text-gray-500">Reply:</span>
                      <StatusChip status={row.reply_status} />
                      {row.reply_error && (
                        <span className="text-[11px] text-red-400 font-mono truncate max-w-sm" title={row.reply_error}>
                          {row.reply_error}
                        </span>
                      )}

                      <span className="text-[11px] text-gray-500 ml-2">DM:</span>
                      <StatusChip status={row.dm_status} />
                      {row.dm_error && (
                        <span className="text-[11px] text-red-400 font-mono truncate max-w-sm" title={row.dm_error}>
                          {row.dm_error}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Retry: show whenever reply OR DM needs another attempt */}
                  {(row.reply_status === "failed" || row.reply_status === "pending" ||
                    row.dm_status === "failed" || row.dm_status === "pending") && (
                    <button
                      onClick={() => retry(row.id)}
                      disabled={retrying === row.id}
                      className="shrink-0 flex items-center gap-1.5 rounded-lg border border-gray-700 bg-gray-800 hover:bg-gray-700 px-2.5 py-1.5 text-xs font-medium text-gray-300 disabled:opacity-50"
                      title={
                        row.reply_status === "sent"
                          ? "Retry DM only (reply already sent)"
                          : "Retry reply + DM"
                      }
                    >
                      <RotateCcw className={`h-3 w-3 ${retrying === row.id ? "animate-spin" : ""}`} />
                      {row.reply_status === "sent" ? "Retry DM" : "Retry"}
                    </button>
                  )}

                  {/* Test DM: use real comment_id to verify DM API permission */}
                  {row.platform !== "youtube" && !row.comment_id.startsWith("test-") && (
                    <button
                      onClick={() => testDm(row)}
                      disabled={testingDm === row.id}
                      className="shrink-0 flex items-center gap-1.5 rounded-lg border border-gray-700 bg-gray-800 hover:bg-gray-700 px-2.5 py-1.5 text-xs font-medium text-gray-300 disabled:opacity-50"
                      title="Send a test DM using this comment's real ID — reveals exact Meta API error"
                    >
                      {testingDm === row.id ? "Sending…" : "Test DM"}
                    </button>
                  )}
                </div>

                {/* Test DM result */}
                {dmTestResults[row.id] && (
                  <div className={`mt-2 rounded-lg border px-3 py-2 text-[11px] font-mono ${dmTestResults[row.id]?.result?.ok ? "border-green-800 bg-green-950 text-green-300" : "border-red-800 bg-red-950 text-red-300"}`}>
                    {dmTestResults[row.id]?.result?.ok
                      ? `✓ DM sent! id=${dmTestResults[row.id].result.id}`
                      : `✗ ${dmTestResults[row.id]?.result?.error || dmTestResults[row.id]?.error || "Unknown error"}`}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
