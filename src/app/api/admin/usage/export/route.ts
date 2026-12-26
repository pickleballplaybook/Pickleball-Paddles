import { NextRequest, NextResponse } from "next/server";
import { buildUsageReport, WINDOWS, PLATFORMS } from "@/lib/usageReport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csv(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: NextRequest) {
  const w = req.nextUrl.searchParams.get("window") ?? "30";
  const days = (WINDOWS[w] ?? WINDOWS["30"]).days;
  const p = req.nextUrl.searchParams.get("platform") ?? "all";
  const platform = (PLATFORMS as readonly string[]).includes(p) ? p : "all";
  const r = await buildUsageReport(days, platform);

  const lines: string[] = [];
  lines.push(["type", "section", "name", "total_seconds", "percent_of_time", "visits_with_screen", "unique_users", "avg_seconds_per_visit"].join(","));
  for (const s of r.sections) {
    lines.push(["section", s.section, "", Math.round(s.seconds), s.pct.toFixed(1), "", "", ""].map(csv).join(","));
  }
  for (const s of r.screens) {
    lines.push(["screen", s.section, s.name, Math.round(s.seconds), s.pct.toFixed(1), s.visits, s.users, Math.round(s.avgSecPerVisit)].map(csv).join(","));
  }
  lines.push("");
  lines.push(["type", "action", "total", "unique_users", "per_visit"].join(","));
  for (const e of r.events) {
    lines.push(["action", e.name, e.total, e.users, e.perVisit.toFixed(2)].map(csv).join(","));
  }
  lines.push("");
  lines.push(["summary", "visits", r.visits, "unique_users", r.users, "total_seconds", Math.round(r.totalSeconds), "avg_visit_seconds", Math.round(r.avgVisitSeconds)].join(","));

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="app-usage-${w}d-${platform}.csv"`,
    },
  });
}
