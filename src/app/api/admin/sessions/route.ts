import { NextRequest, NextResponse } from "next/server";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import {
  SESSIONS, SESSIONS_SOLO, SESSIONS_MACHINE, SESSIONS_WALL,
  type Mode,
  colForMode,
  fetchDrillPools,
  addWeekToBatch,
  dateStr,
} from "@/lib/session-generator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin-gated by the shorts_auth cookie in src/middleware.ts.
//
// GET  ?from=YYYY-MM-DD&days=7&mode=partner  — list sessions in a date range
// POST { week_start: "YYYY-MM-DD" }          — generate (or overwrite) a week of sessions

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ?? dateStr(new Date());
  const days = Math.min(parseInt(searchParams.get("days") ?? "7", 10), 60);
  const mp   = searchParams.get("mode") ?? "";
  const mode = mp === "solo" ? "solo" : mp === "machine" ? "machine" : mp === "wall" ? "wall" : "partner";

  try {
    const db       = getFirebaseFirestore();
    const fromDate = new Date(from + "T00:00:00Z");
    const toDate   = new Date(fromDate.getTime() + days * 86_400_000);
    const col      = mode === "solo"    ? SESSIONS_SOLO
                   : mode === "machine" ? SESSIONS_MACHINE
                   : mode === "wall"    ? SESSIONS_WALL
                   : SESSIONS;

    const snap = await db
      .collection(col)
      .where("date", ">=", dateStr(fromDate))
      .where("date", "<",  dateStr(toDate))
      .orderBy("date", "asc")
      .get();

    return NextResponse.json({ sessions: snap.docs.map((d) => d.data()) });
  } catch (err: any) {
    return NextResponse.json({ error: `Read failed: ${err?.message ?? "unknown"}` }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let body: { week_start?: string; mode?: string; modes?: string[]; dates?: string[] } = {};
  try { body = await req.json(); } catch {}

  const allModes: Mode[] = ["partner", "solo", "machine", "wall"];
  let modesToRun: Mode[];
  if (body.modes?.length) {
    modesToRun = body.modes.filter((m): m is Mode => allModes.includes(m as Mode));
    if (!modesToRun.length) modesToRun = allModes;
  } else {
    const modeParam = body.mode ?? "all";
    modesToRun = modeParam === "all"
      ? allModes
      : allModes.includes(modeParam as Mode) ? [modeParam as Mode] : allModes;
  }

  const datesFilter: Set<string> | null = body.dates?.length ? new Set(body.dates) : null;

  let startDate: Date;
  if (body.week_start) {
    startDate = new Date(body.week_start + "T00:00:00Z");
  } else {
    const now = new Date();
    const dow = now.getUTCDay();
    const diffToMonday = dow === 0 ? -6 : 1 - dow;
    startDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday)
    );
  }

  try {
    const db    = getFirebaseFirestore();
    const pools = await fetchDrillPools();
    const batch = db.batch();
    const created: string[] = [];

    for (const mode of modesToRun) {
      // Admin POST always overwrites — no skip-if-exists (intentional manual regen).
      created.push(...addWeekToBatch(batch, db, mode, startDate, pools, datesFilter, null));
    }

    await batch.commit();
    return NextResponse.json({ ok: true, created, modes: modesToRun, dates: datesFilter ? Array.from(datesFilter) : null });
  } catch (err: any) {
    return NextResponse.json({ error: `Generate failed: ${err?.message ?? "unknown"}` }, { status: 500 });
  }
}
