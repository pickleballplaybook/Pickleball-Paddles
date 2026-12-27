// Shared session generation logic used by both /api/admin/sessions (manual)
// and /api/cron/weekly-sessions (automatic).

import { getFirebaseFirestore } from "@/lib/firebase-admin";

// ── Collections ───────────────────────────────────────────────────────────────

export const SESSIONS         = "drill_sessions";
export const SESSIONS_SOLO    = "drill_sessions_solo";
export const SESSIONS_MACHINE = "drill_sessions_machine";
export const SESSIONS_WALL    = "drill_sessions_wall";
const        PROGRAMS         = "programs";

// ── Types ─────────────────────────────────────────────────────────────────────

export type Mode    = "partner" | "solo" | "machine" | "wall";
export type Pattern = "A" | "B" | "C";
export type Slot    = "warmup" | "hand_eye" | "cooperative" | "cooperative_competitive" | "competitive";
export type SlotCat = "A" | "B" | "AB" | "all";

// ── Weekly focus cycles ───────────────────────────────────────────────────────

export const WEEKLY_CYCLES = [
  { nameA: "DINK LAB",      catsA: ["Dinks"],   nameB: "DROP ZONE",     catsB: ["Drops"]   },
  { nameA: "VOLLEY CLINIC", catsA: ["Volleys"], nameB: "RESET MODE",    catsB: ["Resets"]  },
  { nameA: "POWER HOUR",    catsA: ["Drives"],  nameB: "DROP ZONE",     catsB: ["Drops"]   },
  { nameA: "DINK LAB",      catsA: ["Dinks"],   nameB: "VOLLEY CLINIC", catsB: ["Volleys"] },
  { nameA: "RESET MODE",    catsA: ["Resets"],  nameB: "POWER HOUR",    catsB: ["Drives"]  },
  { nameA: "SERVE LAB",     catsA: ["Serves"],  nameB: "DROP ZONE",     catsB: ["Drops"]   },
  { nameA: "SERVE LAB",     catsA: ["Serves"],  nameB: "DINK LAB",      catsB: ["Dinks"]   },
  { nameA: "DROP ZONE",     catsA: ["Drops"],   nameB: "VOLLEY CLINIC", catsB: ["Volleys"] },
] as const;

export const SOLO_WEEKLY_CYCLES = [
  { nameA: "DROP ZONE",     catsA: ["Drops"],   nameB: "DINK LAB",      catsB: ["Dinks"]   },
  { nameA: "RESET MODE",    catsA: ["Resets"],  nameB: "VOLLEY CLINIC", catsB: ["Volleys"] },
  { nameA: "POWER HOUR",    catsA: ["Drives"],  nameB: "DROP ZONE",     catsB: ["Drops"]   },
  { nameA: "DINK LAB",      catsA: ["Dinks"],   nameB: "RESET MODE",    catsB: ["Resets"]  },
  { nameA: "VOLLEY CLINIC", catsA: ["Volleys"], nameB: "POWER HOUR",    catsB: ["Drives"]  },
] as const;

// Mon=A day1 | Tue=B day1 | Wed=Combo | Thu=A day2 | Fri=B day2 | Sat=Full | Sun=null
export const DOW_SLOTS: Record<number, Array<{ type: Slot; cat: SlotCat }> | null> = {
  0: null,
  1: [
    { type: "warmup",     cat: "all" },
    { type: "hand_eye",   cat: "all" },
    { type: "cooperative", cat: "A" },
    { type: "competitive", cat: "A" },
  ],
  2: [
    { type: "warmup",     cat: "all" },
    { type: "hand_eye",   cat: "all" },
    { type: "cooperative", cat: "B" },
    { type: "competitive", cat: "B" },
  ],
  3: [
    { type: "warmup",                  cat: "all" },
    { type: "hand_eye",                cat: "all" },
    { type: "cooperative",             cat: "A"   },
    { type: "cooperative_competitive", cat: "AB"  },
    { type: "competitive",             cat: "B"   },
  ],
  4: [
    { type: "warmup",                  cat: "all" },
    { type: "hand_eye",                cat: "all" },
    { type: "cooperative",             cat: "A"   },
    { type: "cooperative_competitive", cat: "A"   },
    { type: "competitive",             cat: "A"   },
  ],
  5: [
    { type: "warmup",                  cat: "all" },
    { type: "hand_eye",                cat: "all" },
    { type: "cooperative",             cat: "B"   },
    { type: "cooperative_competitive", cat: "B"   },
    { type: "competitive",             cat: "B"   },
  ],
  6: [
    { type: "warmup",                  cat: "all" },
    { type: "hand_eye",                cat: "all" },
    { type: "cooperative",             cat: "all" },
    { type: "cooperative_competitive", cat: "all" },
    { type: "competitive",             cat: "all" },
  ],
};

// ── Helpers ───────────────────────────────────────────────────────────────────

export function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function pickRandom<T>(arr: T[]): T | null {
  return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
}

// ── Bilateral pairing helpers ─────────────────────────────────────────────────

// Side suffixes that require a bilateral counterpart.
const SIDE_SUFFIXES = new Set(["left", "right", "forehand", "backhand", "up", "down"]);

function drillBase(name: string): string {
  const idx = name.lastIndexOf(" · ");
  return idx >= 0 ? name.slice(0, idx) : name;
}

function hasSideSuffix(name: string): boolean {
  const idx = name.lastIndexOf(" · ");
  if (idx < 0) return false;
  return SIDE_SUFFIXES.has(name.slice(idx + 3).trim().toLowerCase());
}

const OPPOSITE: Record<string, string> = {
  left: "right", right: "left",
  forehand: "backhand", backhand: "forehand",
  up: "down", down: "up",
};

function sideOf(name: string): string {
  const idx = name.lastIndexOf(" · ");
  return idx < 0 ? "" : name.slice(idx + 3).trim().toLowerCase();
}

// Finds the opposite-side twin of a drill (e.g. "Tricep Pull · Left" -> "... · Right").
function findCounterpart(pool: any[], pick: any): any | null {
  const base = drillBase(pick.name);
  const want = OPPOSITE[sideOf(pick.name)];
  return (
    pool.find((d) => d.id !== pick.id && drillBase(d.name) === base && sideOf(d.name) === want) ?? null
  );
}

// Picks `targetCount` drills from `pool`, with two-tier dedup:
//   weekUsed  — drills already shown this week (avoid if possible, reset when exhausted)
//   dayUsed   — drills already in today's session (never repeat within a day)
// Bilateral pairing: if a picked drill has a side suffix, the very next pick
// must be the same base name with a different suffix (if one exists in the pool).
// The returned list may be shorter than targetCount if the pool is exhausted.
// Picked drill IDs are added to both weekUsed and dayUsed by the caller.
function pickBilateralDrills(
  pool: any[],
  targetCount: number,
  dayUsed: Set<string>,
  weekUsed: Set<string>,
): any[] {
  if (!pool.length) return [];
  // Never pick a Left/Right (etc.) drill whose twin doesn't exist in the pool,
  // otherwise it would end up alone in a session.
  const paired = pool.filter((d) => !hasSideSuffix(d.name) || findCounterpart(pool, d));
  if (paired.length) pool = paired;
  const result: any[] = [];
  const localDay  = new Set(dayUsed);
  const localWeek = new Set(weekUsed);

  function pickOne(forceBase?: string): any | null {
    // Priority 1: matches base (for pairing), not used today, not used this week
    // Priority 2: matches base, not used today (week repeat OK)
    // Priority 3: not used today, not used this week
    // Priority 4: not used today
    // Priority 5: anything (all exhausted)
    const pools = forceBase
      ? [
          pool.filter((d) => drillBase(d.name) === forceBase && !localDay.has(d.id) && !localWeek.has(d.id)),
          pool.filter((d) => drillBase(d.name) === forceBase && !localDay.has(d.id)),
          pool.filter((d) => !localDay.has(d.id) && !localWeek.has(d.id)),
          pool.filter((d) => !localDay.has(d.id)),
          pool,
        ]
      : [
          pool.filter((d) => !localDay.has(d.id) && !localWeek.has(d.id)),
          pool.filter((d) => !localDay.has(d.id)),
          pool,
        ];
    for (const p of pools) {
      const pick = pickRandom(p);
      if (pick) return pick;
    }
    return null;
  }

  while (result.length < targetCount) {
    const pick = pickOne();
    if (!pick) break;

    localDay.add(pick.id);
    localWeek.add(pick.id);
    result.push(pick);

    // Bilateral pairing: a side drill ALWAYS brings its opposite side, even if
    // that makes the list one longer than targetCount.
    if (hasSideSuffix(pick.name)) {
      const pair = findCounterpart(pool, pick);
      if (pair && !localDay.has(pair.id)) {
        localDay.add(pair.id);
        localWeek.add(pair.id);
        result.push(pair);
      }
    }
  }

  return result;
}

export function weekCycleIndex(d: Date): number {
  const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.floor((d.getTime() - startOfYear.getTime()) / (7 * 86_400_000)) % WEEKLY_CYCLES.length;
}

export function soloWeekCycleIndex(d: Date): number {
  const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.floor((d.getTime() - startOfYear.getTime()) / (7 * 86_400_000)) % SOLO_WEEKLY_CYCLES.length;
}

export function colForMode(mode: Mode): string {
  return mode === "solo" ? SESSIONS_SOLO
    : mode === "machine" ? SESSIONS_MACHINE
    : mode === "wall"    ? SESSIONS_WALL
    : SESSIONS;
}

export function getPool(
  slotType: Slot,
  slotCat: SlotCat,
  catsA: readonly string[],
  catsB: readonly string[],
  pools: { warmup: any[]; handEye: any[]; coop: any[]; coopComp: any[]; comp: any[] },
): any[] {
  if (slotType === "warmup")   return pools.warmup;
  if (slotType === "hand_eye") return pools.handEye;
  const raw = slotType === "cooperative"             ? pools.coop
            : slotType === "cooperative_competitive" ? pools.coopComp
            : pools.comp;
  if (slotCat === "all") return raw;
  const targetCats = slotCat === "A" ? [...catsA] : slotCat === "B" ? [...catsB] : [...catsA, ...catsB];
  const filtered = raw.filter((d) => targetCats.includes(d.category));
  return filtered.length > 0 ? filtered : raw;
}

// ── Auto-naming ───────────────────────────────────────────────────────────────

const FIXED_HOLIDAYS: Record<string, string> = {
  "01-01": "New Year, New Drills",
  "02-14": "Love-Love Valentine Drills",
  "03-17": "St. Patty's Spin",
  "06-19": "Juneteenth Jabs",
  "07-04": "Freedom Flicks",
  "10-31": "Trick or Treat Your Backhand",
  "11-11": "Veterans Day Victory",
  "12-24": "Eve of the Kitchen",
  "12-25": "Jolly Jingle Drills",
  "12-31": "Last Rally of the Year",
};

function nthWeekday(y: number, month: number, weekday: number, n: number): Date {
  let count = 0;
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(Date.UTC(y, month, d));
    if (dt.getUTCMonth() !== month) break;
    if (dt.getUTCDay() === weekday && ++count === n) return dt;
  }
  return new Date(0);
}

function lastWeekdayOfMonth(y: number, month: number, weekday: number): Date {
  for (let d = 31; d >= 1; d--) {
    const dt = new Date(Date.UTC(y, month, d));
    if (dt.getUTCMonth() !== month) continue;
    if (dt.getUTCDay() === weekday) return dt;
  }
  return new Date(0);
}

function floatingHolidayName(d: Date): string | null {
  const y  = d.getUTCFullYear();
  const ds = dateStr(d);
  const checks: [Date, string][] = [
    [nthWeekday(y, 0, 1, 3),        "Dream Big Rally"],
    [nthWeekday(y, 1, 1, 3),        "Presidential Push"],
    [lastWeekdayOfMonth(y, 4, 1),   "Memorial Day Hustle"],
    [nthWeekday(y, 8, 1, 1),        "Labor of Love"],
    [nthWeekday(y, 9, 1, 2),        "Discovering Your Game"],
    [nthWeekday(y, 10, 4, 4),       "Turkey Day Drills"],
  ];
  for (const [dt, name] of checks) {
    if (dateStr(dt) === ds) return name;
  }
  return null;
}

export function autoSessionName(d: Date, cycle: { nameA: string; nameB: string }): string {
  const mmdd = d.toISOString().slice(5, 10);
  if (FIXED_HOLIDAYS[mmdd]) return FIXED_HOLIDAYS[mmdd];
  const floating = floatingHolidayName(d);
  if (floating) return floating;
  switch (d.getUTCDay()) {
    case 0: return "Rest Day";
    case 1: return cycle.nameA;
    case 2: return cycle.nameB;
    case 3: return `${cycle.nameA} × ${cycle.nameB}`;
    case 4: return cycle.nameA;
    case 5: return cycle.nameB;
    case 6: return "FULL SEND";
    default: return "Session";
  }
}

// ── Drill pools ───────────────────────────────────────────────────────────────

export interface DrillPools {
  warmup:   any[];
  handEye:  any[];
  coop:     any[];
  coopComp: any[];
  comp:     any[];
  solo:     any[];
  machine:  any[];
  wall:     any[];
}

export async function fetchDrillPools(): Promise<DrillPools> {
  const db = getFirebaseFirestore();
  const [snap, machineSnap, wallSnap] = await Promise.all([
    db.collection(PROGRAMS).where("multi_level", "==", true).where("is_published", "==", true).get(),
    db.collection(PROGRAMS).where("category", "==", "Ball Machine").get(),
    db.collection(PROGRAMS).where("category", "==", "Wall").get(),
  ]);
  const all        = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
  const machineAll = machineSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })).filter((d) => d.is_published === true);
  const wallAll    = wallSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })).filter((d) => d.is_published === true);
  return {
    warmup:   all.filter((d) => d.category === "Warm Up"),
    handEye:  all.filter((d) => d.category === "Hand Eye"),
    coop:     all.filter((d) => d.drillStyle === "Cooperative" && d.category !== "Warm Up" && d.category !== "Hand Eye"),
    coopComp: all.filter((d) => d.drillStyle === "Cooperative Competitive"),
    comp:     all.filter((d) => d.drillStyle === "Competitive"),
    solo:     [...machineAll, ...wallAll],
    machine:  machineAll,
    wall:     wallAll,
  };
}

// ── Core batch writer ─────────────────────────────────────────────────────────

// existingDates: dates (YYYY-MM-DD) that already have a session for this mode — skip them.
// datesFilter:   if provided, only process dates in this set (selective regen).
export function addWeekToBatch(
  batch: any,
  db: any,
  mode: Mode,
  startDate: Date,
  pools: DrillPools,
  datesFilter: Set<string> | null = null,
  existingDates: Set<string> | null = null,
): string[] {
  const col     = colForMode(mode);
  const created: string[] = [];
  const partnerPools = {
    warmup: pools.warmup, handEye: pools.handEye,
    coop: pools.coop, coopComp: pools.coopComp, comp: pools.comp,
  };

  const weekCycle = (mode === "wall" || mode === "machine")
    ? SOLO_WEEKLY_CYCLES[soloWeekCycleIndex(startDate)]
    : WEEKLY_CYCLES[weekCycleIndex(startDate)];
  const cycleForName = { nameA: weekCycle.nameA, nameB: weekCycle.nameB };

  const shuffledMachine = [...pools.machine].sort(() => Math.random() - 0.5);
  const shuffledWall    = [...pools.wall   ].sort(() => Math.random() - 0.5);
  const weekUsedMachine = new Map<string, Set<string>>();
  const weekUsedWall    = new Map<string, Set<string>>();
  // Week-level dedup for warmup and hand-eye so the same drill doesn't
  // appear on multiple days before the full pool has been cycled through.
  const weekUsedWarmup  = new Set<string>();
  const weekUsedHandEye = new Set<string>();

  const CAT_TO_TYPE: Record<string, string> = {
    Drops: "Drop", Dinks: "Dink", Volleys: "Volley",
    Resets: "Reset", Drives: "Drive", Serves: "Serve",
  };

  function pickSoloDrill(
    shuffledPool: any[],
    slotCats: string[],
    slot: Slot,
    weekMap: Map<string, Set<string>>,
    dayUsed: Set<string>,
  ): any | null {
    const targetTypes  = slotCats.map((c) => CAT_TO_TYPE[c] ?? c);
    const styleTarget  = slot === "cooperative" ? "Cooperative" : slot === "competitive" ? "Competitive" : null;
    const hasStyle     = (d: any) => !styleTarget || ((d.drillStyle ?? d.drill_style ?? "") as string).includes(styleTarget);
    const catPool      = targetTypes.length === 0
      ? shuffledPool
      : shuffledPool.filter((d) => Array.isArray(d.drill_types) && d.drill_types.some((t: string) => targetTypes.includes(t)));
    const priorityPools = [
      catPool.filter(hasStyle),
      catPool,
      shuffledPool.filter(hasStyle),
      shuffledPool,
    ].filter((p) => p.length > 0);
    const catKey = [...targetTypes].sort().join("|") || "all";
    if (!weekMap.has(catKey)) weekMap.set(catKey, new Set());
    const weekUsed = weekMap.get(catKey)!;
    for (const pool of priorityPools) {
      const pick = pool.find((d: any) => !weekUsed.has(d.id) && !dayUsed.has(d.id))
        ?? pool.find((d: any) => !weekUsed.has(d.id));
      if (pick) { weekUsed.add(pick.id); return pick; }
    }
    weekUsed.clear();
    for (const pool of priorityPools) {
      const pick = pool.find((d: any) => !dayUsed.has(d.id)) ?? pool[0];
      if (pick) { weekUsed.add(pick.id); return pick; }
    }
    return null;
  }

  for (let i = 0; i < 7; i++) {
    const date  = new Date(startDate.getTime() + i * 86_400_000);
    const ds    = dateStr(date);
    if (datesFilter   && !datesFilter.has(ds))   continue;
    if (existingDates && existingDates.has(ds))  continue; // skip — manually curated

    const dow   = date.getUTCDay();
    const slots = DOW_SLOTS[dow];
    const cycle = weekCycle;

    if (!slots) {
      batch.set(db.collection(col).doc(ds), {
        id: ds, date: ds, label: "Rest Day", pattern: null,
        drills: [], rest: true, mode,
        created_at: new Date().toISOString(), generated_by: "admin",
      });
      created.push(ds);
      continue;
    }

    const catsA = [...cycle.catsA];
    const catsB = [...cycle.catsB];
    const effectiveSlots = (mode === "wall" || mode === "machine")
      ? slots.filter((s) => s.type !== "cooperative_competitive")
      : slots;

    const usedIds = new Set<string>();
    const drills: object[] = [];

    for (const { type: slot, cat: slotCat } of effectiveSlots) {
      // Warmup and hand-eye expand to multiple drills with bilateral pairing
      // and week-level dedup so each drill cycles evenly across the week.
      if (slot === "warmup" || slot === "hand_eye") {
        const count = slot === "warmup"
          ? 2 + Math.floor(Math.random() * 3)   // 2–4 warmup drills
          : 1 + Math.floor(Math.random() * 3);  // 1–3 hand-eye drills
        const pool    = slot === "warmup" ? partnerPools.warmup  : partnerPools.handEye;
        const weekSet = slot === "warmup" ? weekUsedWarmup        : weekUsedHandEye;
        const picks   = pickBilateralDrills(pool, count, usedIds, weekSet);
        for (const pick of picks) {
          usedIds.add(pick.id);
          weekSet.add(pick.id);
          drills.push({
            slot,
            drill_id:    pick.id,
            name:        pick.name ?? "",
            category:    pick.category ?? pick.subLevel ?? "",
            sub_level:   pick.subLevel ?? "",
            drill_style: pick.drillStyle ?? pick.drill_style ?? "",
            image:       pick.image ?? "",
          });
        }
        continue;
      }

      let pick: any;
      if (mode === "machine" || mode === "wall") {
        const soloPool = mode === "machine" ? shuffledMachine : shuffledWall;
        const weekMap  = mode === "machine" ? weekUsedMachine : weekUsedWall;
        if (!soloPool.length) continue;
        const slotCats = slotCat === "A" ? [...catsA]
          : slotCat === "B" ? [...catsB]
          : [...catsA, ...catsB];
        pick = pickSoloDrill(soloPool, slotCats, slot, weekMap, usedIds);
      } else {
        let pool: any[];
        if (mode !== "partner") {
          const basePool = pools.solo;
          if (slotCat === "all") {
            pool = basePool.length > 0 ? basePool : getPool(slot, slotCat, catsA, catsB, partnerPools);
          } else {
            const targetCats = slotCat === "A" ? catsA : slotCat === "B" ? catsB : [...catsA, ...catsB];
            const filtered = basePool.filter((d: any) => targetCats.includes(d.category));
            pool = filtered.length > 0 ? filtered : basePool;
          }
        } else {
          pool = getPool(slot, slotCat, catsA, catsB, partnerPools);
        }
        const available = pool.filter((d: any) => !usedIds.has(d.id));
        pick = pickRandom(available.length ? available : pool);
      }
      if (!pick) continue;
      usedIds.add(pick.id);
      drills.push({
        slot,
        drill_id:    pick.id,
        name:        pick.name ?? "",
        category:    pick.category ?? pick.subLevel ?? "",
        sub_level:   pick.subLevel ?? (mode === "machine" ? "Ball Machine" : mode === "wall" ? "Wall" : ""),
        drill_style: pick.drillStyle ?? pick.drill_style ?? "",
        image:       pick.image ?? "",
      });
    }

    const pattern: Pattern = slots.length >= 5 ? "A" : "B";
    batch.set(db.collection(col).doc(ds), {
      id: ds, date: ds,
      label: autoSessionName(date, cycleForName),
      pattern, drills, rest: false, mode,
      created_at: new Date().toISOString(), generated_by: "admin",
    });
    created.push(ds);
  }
  return created;
}

// ── High-level cron helper ────────────────────────────────────────────────────

// Generates the week starting on startDate for all given modes.
// When skipExisting=true, any date that already has a session in Firestore
// for that mode is left untouched (preserves manual admin curation).
export async function generateWeekSessions(
  startDate: Date,
  modes: Mode[],
  skipExisting: boolean,
): Promise<{ created: string[]; skipped: string[] }> {
  const db    = getFirebaseFirestore();
  const pools = await fetchDrillPools();

  const weekDates = Array.from({ length: 7 }, (_, i) =>
    dateStr(new Date(startDate.getTime() + i * 86_400_000))
  );

  // For each mode, pre-fetch which dates already have a session document.
  const existingByMode: Record<string, Set<string>> = {};
  if (skipExisting) {
    await Promise.all(
      modes.map(async (mode) => {
        const col  = colForMode(mode);
        const snap = await db.collection(col).where("date", "in", weekDates).get();
        existingByMode[mode] = new Set(snap.docs.map((d) => d.data().date as string));
      })
    );
  }

  const batch   = db.batch();
  const created: string[] = [];
  const skipped: string[] = [];

  for (const mode of modes) {
    const existing = skipExisting ? (existingByMode[mode] ?? new Set<string>()) : null;
    if (existing) {
      existing.forEach((d) => skipped.push(`${mode}:${d}`));
    }
    created.push(...addWeekToBatch(batch, db, mode, startDate, pools, null, existing));
  }

  await batch.commit();
  return { created, skipped };
}
