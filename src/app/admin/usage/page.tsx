import Link from "next/link";
import { Download } from "lucide-react";
import { AdminNav } from "../_components/AdminNav";
import { buildUsageReport, fmtDuration, WINDOWS, PLATFORMS, type Report } from "@/lib/usageReport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * /admin/usage — where people spend their time in the app, as percentages.
 * Data: anonymous `usage_sessions` docs from lib/services/usage_tracker.dart.
 * Gated by the shorts_auth cookie (see src/middleware.ts).
 */

function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-2 rounded-full w-full" style={{ background: "rgba(255,255,255,0.08)" }}>
      <div className="h-2 rounded-full" style={{ width: `${Math.max(1, Math.min(100, pct))}%`, background: "#E6FF03" }} />
    </div>
  );
}

export default async function UsagePage({
  searchParams,
}: {
  searchParams: Promise<{ window?: string; platform?: string }>;
}) {
  const sp = await searchParams;
  const winKey = sp.window && WINDOWS[sp.window] ? sp.window : "30";
  const platform = sp.platform && (PLATFORMS as readonly string[]).includes(sp.platform) ? sp.platform : "all";

  let r: Report | null = null;
  let loadError: string | null = null;
  try {
    r = await buildUsageReport(WINDOWS[winKey].days, platform);
  } catch (e) {
    loadError = e instanceof Error ? e.message : String(e);
  }

  const chip = (active: boolean) => ({
    background: active ? undefined : "var(--flip-bg-card)",
    border: "1px solid var(--flip-card-border)",
  });
  const chipCls = (active: boolean) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition ${active ? "bg-accent-500 text-black" : "text-gray-400 hover:text-white"}`;

  return (
    <div className="min-h-screen pb-20" style={{ background: "var(--bg-page)", paddingTop: "calc(var(--topbar-h, 108px) + 1rem)" }}>
      <div className="container-xl py-10 max-w-5xl mx-auto">
        <AdminNav />
        <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#60a5fa" }}>
          Admin · Usage
        </p>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-2" style={{ color: "var(--text-primary)" }}>
          Where people spend their time in the app
        </h1>
        <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>
          Anonymous screen time from the app. Data only appears for people on an app build that includes tracking.
        </p>

        <div className="flex items-center gap-2 mb-3 flex-wrap">
          {Object.entries(WINDOWS).map(([key, w]) => (
            <Link key={key} href={`/admin/usage?window=${key}&platform=${platform}`} className={chipCls(key === winKey)} style={chip(key === winKey)}>
              {w.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2 mb-6 flex-wrap">
          {PLATFORMS.map((p) => (
            <Link key={p} href={`/admin/usage?window=${winKey}&platform=${p}`} className={chipCls(p === platform)} style={chip(p === platform)}>
              {p === "all" ? "All devices" : p === "iOS" ? "iPhone app" : "Web app"}
            </Link>
          ))}
          <a
            href={`/api/admin/usage/export?window=${winKey}&platform=${platform}`}
            className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold bg-accent-500 text-black"
          >
            <Download size={16} /> Download CSV (opens in Google Sheets)
          </a>
        </div>

        {loadError && (
          <div className="rounded-2xl px-5 py-4 mb-6 text-sm" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.4)", color: "#fca5a5" }}>
            Could not load usage data: {loadError}
          </div>
        )}

        {r && r.visits === 0 && !loadError && (
          <div className="rounded-2xl px-5 py-6 text-sm" style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)", color: "var(--text-muted)" }}>
            No usage recorded in this window yet. It fills in once people open a version of the app that has tracking.
          </div>
        )}

        {r && r.visits > 0 && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
              {[
                ["App visits", r.visits.toLocaleString()],
                ["Unique people", r.users.toLocaleString()],
                ["Total time", fmtDuration(r.totalSeconds)],
                ["Avg visit", fmtDuration(r.avgVisitSeconds)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl px-5 py-4" style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}>
                  <p className="text-xs uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>{k}</p>
                  <p className="text-2xl font-extrabold" style={{ color: "var(--text-primary)" }}>{v}</p>
                </div>
              ))}
            </div>

            <h2 className="text-lg font-bold mb-3" style={{ color: "var(--text-primary)" }}>Share of time by area</h2>
            <div className="rounded-2xl p-5 mb-8 space-y-4" style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}>
              {r.sections.map((s) => (
                <div key={s.section}>
                  <div className="flex justify-between text-sm mb-1" style={{ color: "var(--text-primary)" }}>
                    <span className="font-semibold">{s.section}</span>
                    <span>{s.pct.toFixed(1)}% · {fmtDuration(s.seconds)}</span>
                  </div>
                  <Bar pct={s.pct} />
                </div>
              ))}
            </div>

            <h2 className="text-lg font-bold mb-3" style={{ color: "var(--text-primary)" }}>Every screen</h2>
            <div className="rounded-2xl overflow-x-auto mb-8" style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}>
              <table className="w-full text-sm" style={{ color: "var(--text-primary)" }}>
                <thead>
                  <tr className="text-left text-xs uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                    <th className="px-4 py-3">Screen</th>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3 text-right">% of time</th>
                    <th className="px-4 py-3 text-right">Total time</th>
                    <th className="px-4 py-3 text-right">People</th>
                    <th className="px-4 py-3 text-right">Avg per visit</th>
                  </tr>
                </thead>
                <tbody>
                  {r.screens.map((s) => (
                    <tr key={s.section + s.name} style={{ borderTop: "1px solid var(--flip-card-border)" }}>
                      <td className="px-4 py-3 font-medium">{s.name}</td>
                      <td className="px-4 py-3" style={{ color: "var(--text-muted)" }}>{s.section}</td>
                      <td className="px-4 py-3 text-right font-bold">{s.pct.toFixed(1)}%</td>
                      <td className="px-4 py-3 text-right">{fmtDuration(s.seconds)}</td>
                      <td className="px-4 py-3 text-right">{s.users}</td>
                      <td className="px-4 py-3 text-right">{fmtDuration(s.avgSecPerVisit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {r.events.length > 0 && (
              <>
                <h2 className="text-lg font-bold mb-3" style={{ color: "var(--text-primary)" }}>Key actions</h2>
                <div className="rounded-2xl overflow-x-auto" style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}>
                  <table className="w-full text-sm" style={{ color: "var(--text-primary)" }}>
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">People</th>
                        <th className="px-4 py-3 text-right">Per visit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.events.map((e) => (
                        <tr key={e.name} style={{ borderTop: "1px solid var(--flip-card-border)" }}>
                          <td className="px-4 py-3 font-medium">{e.name}</td>
                          <td className="px-4 py-3 text-right font-bold">{e.total}</td>
                          <td className="px-4 py-3 text-right">{e.users}</td>
                          <td className="px-4 py-3 text-right">{e.perVisit.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {r.truncated && (
              <p className="text-xs mt-4" style={{ color: "var(--text-muted)" }}>Showing the 20,000 most recent visits in this window.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
