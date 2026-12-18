import { NextRequest, NextResponse } from "next/server";
import { generateWeekSessions, dateStr } from "@/lib/session-generator";

export const runtime    = "nodejs";
export const dynamic    = "force-dynamic";
export const maxDuration = 60;

// Runs every Saturday at 14:00 UTC (vercel.json: "0 14 * * 6").
//
// 14:00 UTC Saturday is Sunday morning in every timezone east of UTC+0,
// and Saturday afternoon in the Americas — sessions exist before anyone's
// 9 AM Sunday local time anywhere in the world:
//   UTC+14 (Kiribati): Sun 4 AM  ✓   UTC+9 (Japan):  Sun 11 PM Sat → 23 h before ✓
//   UTC+1  (CET):      Sat 3 PM  ✓   UTC-5 (EST):    Sat 9 AM → 24 h before ✓
//   UTC-8  (PST):      Sat 6 AM  ✓
//
// Skip-if-exists: any date already in Firestore (manually curated via admin
// panel) is left untouched. Only missing sessions are generated.

export async function GET(req: NextRequest) {
  const authHeader  = req.headers.get("authorization");
  const headerSecret = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const querySecret  = new URL(req.url).searchParams.get("secret");

  if (headerSecret !== process.env.CRON_SECRET && querySecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Target: next Mon–Sun (the week that starts two days after this Saturday).
  const now = new Date();
  const dow = now.getUTCDay(); // 0=Sun … 6=Sat
  const daysUntilMonday = dow === 0 ? 1 : 8 - dow;
  const nextMonday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilMonday)
  );

  try {
    const { created, skipped } = await generateWeekSessions(
      nextMonday,
      ["partner", "solo", "machine", "wall"],
      true, // skipExisting — preserve manually-curated sessions
    );

    console.log(`[weekly-sessions] week=${dateStr(nextMonday)} created=${created.length} skipped=${skipped.length}`);
    return NextResponse.json({ ok: true, week_start: dateStr(nextMonday), created, skipped });
  } catch (err: any) {
    console.error("[weekly-sessions] Error:", err);
    return NextResponse.json({ error: err?.message ?? "unknown" }, { status: 500 });
  }
}
