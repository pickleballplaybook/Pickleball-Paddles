import { getFirebaseFirestore } from "@/lib/firebase-admin";

/**
 * Aggregates the anonymous `usage_sessions` docs written by the Flutter app
 * (lib/services/usage_tracker.dart) into time-per-screen percentages.
 */

export const WINDOWS: Record<string, { label: string; days: number }> = {
  "7": { label: "Last 7 days", days: 7 },
  "30": { label: "Last 30 days", days: 30 },
  "90": { label: "Last 90 days", days: 90 },
};

export const PLATFORMS = ["all", "iOS", "web"] as const;

// Screen path -> [friendly name, section]
const SCREENS: Record<string, [string, string]> = {
  "/home": ["Home", "Main tabs"],
  "/drills": ["Drills", "Main tabs"],
  "/schedule": ["Schedule", "Main tabs"],
  "/profile": ["Profile", "Main tabs"],
  "/profile-me": ["Profile", "Main tabs"],
  "/ai-coach": ["PickleAI coach", "Main tabs"],
  "/goals": ["Journal / Goals", "Main tabs"],
  "/community-feed": ["Community feed", "Community"],
  "/community/chats": ["Community chats", "Community"],
  "/community/notifications": ["Community notifications", "Community"],
  "/community/lessons": ["Lessons", "Community"],
  "/community/members": ["Community members", "Community"],
  "/community/map": ["Community map", "Community"],
  "/community/me": ["Community profile", "Community"],
  "/favorites": ["Favorites", "Library"],
  "/desktop-favorites": ["Favorites", "Library"],
  "/downloads": ["Downloads", "Library"],
  "/desktop-downloads": ["Downloads", "Library"],
  "/achievements": ["Achievements", "Library"],
  "/shop": ["Shop", "Other"],
  "/levels": ["Drill levels", "Drills"],
  "/list": ["Drill list", "Drills"],
  "/video": ["Drill video player", "Drills"],
  "session_intro": ["Session intro video", "Daily session"],
  "session_warmup": ["Warm-up / hand-eye session", "Daily session"],
  "/session": ["Session preview", "Daily session"],
  "/schedule/create": ["Create schedule", "Schedule"],
  "/schedule/events": ["Schedule for a day", "Schedule"],
  "/planner-level": ["Planner", "Schedule"],
  "/planner-questions": ["Planner", "Schedule"],
  "/planner-building": ["Planner", "Schedule"],
  "/planner-drill-finder-level": ["Drill finder", "Schedule"],
  "/planner-drill-finder-prompt": ["Drill finder", "Schedule"],
  "/planner-drill-finder-building": ["Drill finder", "Schedule"],
  "/subscribe": ["Subscribe / paywall", "Billing"],
  "/subscribe/plan": ["Subscribe / paywall", "Billing"],
  "/subscribe/checkout": ["Subscribe / paywall", "Billing"],
  "/profile/membership": ["Membership", "Billing"],
  "/profile/billing": ["Billing", "Billing"],
  "/welcome": ["Onboarding", "Onboarding"],
  "/onboarding": ["Onboarding", "Onboarding"],
  "/welcome-trial": ["Onboarding", "Onboarding"],
  "/profile-setup": ["Onboarding", "Onboarding"],
  "/signup": ["Sign up / sign in", "Onboarding"],
  "/signin": ["Sign up / sign in", "Onboarding"],
  "/": ["Splash / loading", "Onboarding"],
};

const EVENTS: Record<string, string> = {
  drill_completed: "Drills completed",
  warmup_opened: "Warm-up sessions opened",
  day_intro_opened: "Daily sessions opened",
};

export type ScreenRow = {
  name: string;
  section: string;
  seconds: number;
  pct: number;
  visits: number;
  users: number;
  avgSecPerVisit: number;
};
export type SectionRow = { section: string; seconds: number; pct: number };
export type EventRow = { name: string; total: number; users: number; perVisit: number };
export type Report = {
  visits: number;
  users: number;
  totalSeconds: number;
  avgVisitSeconds: number;
  screens: ScreenRow[];
  sections: SectionRow[];
  events: EventRow[];
  truncated: boolean;
};

const MAX_DOCS = 20000;

export async function buildUsageReport(days: number, platform: string): Promise<Report> {
  const db = getFirebaseFirestore();
  const snap = await db
    .collection("usage_sessions")
    .where("startedAt", ">=", new Date(Date.now() - days * 86_400_000))
    .orderBy("startedAt", "desc")
    .limit(MAX_DOCS)
    .get();

  const screens = new Map<string, { name: string; section: string; seconds: number; visits: number; users: Set<string> }>();
  const events = new Map<string, { total: number; users: Set<string> }>();
  const allUsers = new Set<string>();
  let visits = 0;
  let totalSeconds = 0;

  for (const d of snap.docs) {
    const v = d.data();
    const plat = String(v.platform ?? "");
    const isWeb = plat === "web";
    const isIos = plat === "iOS";
    if (platform === "web" && !isWeb) continue;
    if (platform === "iOS" && !isIos) continue;

    const anon = String(v.anonId ?? d.id);
    const secs = (v.screenSeconds ?? {}) as Record<string, number>;
    let visitTotal = 0;
    // Merge screens that share a friendly name within one visit so "visits"
    // counts a visit once per screen.
    const seenThisVisit = new Map<string, number>();
    for (const [rawKey, raw] of Object.entries(secs)) {
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) continue;
      const path = rawKey.replace(/\|/g, "/");
      const [name, section] = SCREENS[path] ?? [path, "Other"];
      const k = `${section}::${name}`;
      seenThisVisit.set(k, (seenThisVisit.get(k) ?? 0) + n);
      visitTotal += n;
    }
    if (visitTotal <= 0) continue;
    visits++;
    totalSeconds += visitTotal;
    allUsers.add(anon);
    for (const [k, n] of Array.from(seenThisVisit)) {
      const [section, name] = k.split("::");
      const cur = screens.get(k) ?? { name, section, seconds: 0, visits: 0, users: new Set<string>() };
      cur.seconds += n;
      cur.visits += 1;
      cur.users.add(anon);
      screens.set(k, cur);
    }
    const ev = (v.events ?? {}) as Record<string, number>;
    for (const [ek, raw] of Object.entries(ev)) {
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) continue;
      const cur = events.get(ek) ?? { total: 0, users: new Set<string>() };
      cur.total += n;
      cur.users.add(anon);
      events.set(ek, cur);
    }
  }

  const pct = (n: number) => (totalSeconds > 0 ? (n / totalSeconds) * 100 : 0);
  const screenRows: ScreenRow[] = Array.from(screens.values())
    .map((s) => ({
      name: s.name,
      section: s.section,
      seconds: s.seconds,
      pct: pct(s.seconds),
      visits: s.visits,
      users: s.users.size,
      avgSecPerVisit: s.visits ? s.seconds / s.visits : 0,
    }))
    .sort((a, b) => b.seconds - a.seconds);

  const sec = new Map<string, number>();
  for (const s of screenRows) sec.set(s.section, (sec.get(s.section) ?? 0) + s.seconds);
  const sections: SectionRow[] = Array.from(sec.entries())
    .map(([section, seconds]) => ({ section, seconds, pct: pct(seconds) }))
    .sort((a, b) => b.seconds - a.seconds);

  const eventRows: EventRow[] = Array.from(events.entries())
    .map(([k, e]) => ({
      name: EVENTS[k] ?? k,
      total: e.total,
      users: e.users.size,
      perVisit: visits ? e.total / visits : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    visits,
    users: allUsers.size,
    totalSeconds,
    avgVisitSeconds: visits ? totalSeconds / visits : 0,
    screens: screenRows,
    sections,
    events: eventRows,
    truncated: snap.size >= MAX_DOCS,
  };
}

export function fmtDuration(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
