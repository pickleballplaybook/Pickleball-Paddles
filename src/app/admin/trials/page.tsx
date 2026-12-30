import { AdminNav } from "../_components/AdminNav";
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase-admin";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * /admin/trials
 * -------------
 * Funnel for the NO-CARD 7-day free trial (live since 2026-12-21 19:30 UTC).
 * Cohort = accounts created on/after that moment that have users/{uid}.trialStartAt.
 * For each signup day: how many started, how many did anything in the app,
 * how many finished their 7 days, and how many started a paid subscription.
 * "Paid" is matched by email against the Stripe mirror (subscription_mirror).
 * Internal/test accounts listed in hidden_admin_emails are excluded.
 */

const COHORT_START = Date.parse("2026-12-21T19:30:00Z");
const DAY_MS = 86_400_000;
const TZ = "America/Denver";

type U = {
  uid: string;
  email: string;
  signup: number; // account signup
  welcomeRequired: boolean;
  welcomeDone: boolean;
  start: number; // when the 7 free days began (0 = not started: still has to do the welcome session)
  sessions: number;
  pushOn: boolean;
  paidStarted: boolean;
  paidActive: boolean;
  notified: number;
};

function dayKey(ms: number) {
  return new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });
}

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    })
  );
  return out;
}

async function load() {
  const db = getFirebaseFirestore();
  const snap = await db
    .collection("users")
    .where("trialStartAt", ">=", new Date(COHORT_START))
    .orderBy("trialStartAt", "asc")
    .limit(20_000)
    .get();

  const hidden = new Set<string>();
  try {
    (await db.collection("hidden_admin_emails").get()).docs.forEach((d) => {
      const e = (d.data() as { email?: string }).email;
      if (typeof e === "string") hidden.add(e.toLowerCase().trim());
    });
  } catch {}

  // Only brand-new accounts (created after the no-card trial went live).
  const auth = getFirebaseAuth();
  const created = new Map<string, number>();
  const uids = snap.docs.map((d) => d.id);
  for (let i = 0; i < uids.length; i += 100) {
    const res = await auth.getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })));
    res.users.forEach((u) => created.set(u.uid, Date.parse(u.metadata.creationTime)));
  }

  const base = snap.docs
    .map((d) => {
      const x = d.data();
      const signup = (x.trialStartAt?.toDate?.() as Date | undefined)?.getTime() ?? 0;
      const welcomeRequired = x.welcomeRequired === true && x.trialUsedBefore !== true;
      const welcomeAt = (x.welcomeCompletedAt?.toDate?.() as Date | undefined)?.getTime() ?? 0;
      return {
        uid: d.id,
        email: String(x.email ?? "").toLowerCase().trim(),
        signup,
        welcomeRequired,
        welcomeDone: welcomeRequired && welcomeAt > 0,
        start: welcomeRequired ? welcomeAt : signup,
        pushOn: !!x.fcmToken,
        free: x.isFreeForever === true,
      };
    })
    .filter((u) => (created.get(u.uid) ?? 0) >= COHORT_START && u.signup > 0 && !u.free && !hidden.has(u.email));

  const sessions = await pool(base, 20, async (u) => {
    try {
      return (await db.collection("users").doc(u.uid).collection("completedSessions").count().get()).data().count || 0;
    } catch {
      return 0;
    }
  });

  const supa = getSupabaseAdmin();
  const mirror = new Map<string, { created: number; status: string }[]>();
  const emails = Array.from(new Set(base.map((u) => u.email).filter(Boolean)));
  for (let i = 0; i < emails.length; i += 100) {
    const { data } = await supa
      .from("subscription_mirror")
      .select("email, status, subscription_created_at")
      .in("email", emails.slice(i, i + 100));
    for (const r of data ?? []) {
      const k = String(r.email).toLowerCase();
      const l = mirror.get(k) ?? [];
      l.push({ created: Date.parse(r.subscription_created_at), status: r.status });
      mirror.set(k, l);
    }
  }

  // Reminder stages already sent (trial_notify_log/{uid}_{d5|d6|ended}).
  const notified = new Map<string, number>();
  const refs = base.flatMap((u) => ["w0", "w1", "w2", "w4", "d5", "d6", "ended"].map((s) => ({ uid: u.uid, ref: db.collection("trial_notify_log").doc(`${u.uid}_${s}`) })));
  for (let i = 0; i < refs.length; i += 300) {
    const chunk = refs.slice(i, i + 300);
    const docs = await db.getAll(...chunk.map((c) => c.ref));
    docs.forEach((d, k) => {
      if (d.exists) notified.set(chunk[k].uid, (notified.get(chunk[k].uid) ?? 0) + 1);
    });
  }

  return base.map<U>((u, i) => {
    const subs = (mirror.get(u.email) ?? []).filter((m) => m.created >= u.signup - 3_600_000);
    return {
      uid: u.uid,
      email: u.email,
      signup: u.signup,
      welcomeRequired: u.welcomeRequired,
      welcomeDone: u.welcomeDone,
      start: u.start,
      sessions: sessions[i],
      pushOn: u.pushOn,
      paidStarted: subs.length > 0,
      paidActive: subs.some((m) => m.status === "active" || m.status === "trialing"),
      notified: notified.get(u.uid) ?? 0,
    };
  });
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

export default async function TrialsPage() {
  let users: U[] = [];
  let error: string | null = null;
  try {
    users = await load();
  } catch (e) {
    error = e instanceof Error ? e.message : "Failed to load";
  }
  const now = Date.now();
  const days = new Map<string, U[]>();
  for (const u of users) {
    const k = dayKey(u.signup);
    days.set(k, [...(days.get(k) ?? []), u]);
  }
  const hasStarted = (u: U) => u.start > 0;
  const isOver = (u: U) => hasStarted(u) && now - u.start >= 7 * DAY_MS;
  const ended = users.filter(isOver);
  const sum = (list: U[]) => ({
    n: list.length,
    session1: list.filter((u) => u.sessions >= 1).length,
    session3: list.filter((u) => u.sessions >= 3).length,
    ended: list.filter(isOver).length,
    welcomeReq: list.filter((u) => u.welcomeRequired).length,
    welcomeDone: list.filter((u) => u.welcomeDone).length,
    paid: list.filter((u) => u.paidStarted).length,
    active: list.filter((u) => u.paidActive).length,
    push: list.filter((u) => u.pushOn).length,
  });
  const inTrialNow = users.filter((u) => hasStarted(u) && !isOver(u) && !u.paidStarted).length;
  const waitingNow = users.filter((u) => !hasStarted(u) && !u.paidStarted).length;
  const t = sum(users);
  const e = sum(ended);
  const th = "px-3 py-2 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide";
  const td = "px-3 py-2 text-sm tabular-nums";

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <AdminNav />
        <h1 className="text-2xl font-bold mb-1">No-card free trial funnel</h1>
        <p className="text-sm text-gray-400 mb-6">
          New accounts since the no-card 7-day trial went live (Dec 21, 2026, 12:30 PM Mountain). Test accounts excluded.
          &ldquo;Paid&rdquo; = started a Stripe subscription after their trial began (matched by email).
        </p>
        {error && <p className="text-red-400 mb-4">{error}</p>}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-8">
          {[
            ["In free trial now", inTrialNow, "inside their 7 days"],
            ["Waiting on welcome session", waitingNow, "7 days not started"],
            ["Signed up", t.n, ""],
            ["Did 1+ session", t.session1, pct(t.session1, t.n)],
            ["Trial period over", t.ended, pct(t.ended, t.n)],
            ["Started paying", t.paid, pct(t.paid, t.n)],
          ].map(([label, val, sub]) => (
            <div key={String(label)} className="rounded-2xl p-4 bg-gray-900 border border-gray-800">
              <p className="text-[10px] uppercase tracking-widest text-gray-500 mb-1">{label}</p>
              <p className="text-3xl font-extrabold tabular-nums">{val}</p>
              <p className="text-xs text-gray-500">{sub}</p>
            </div>
          ))}
        </div>

        {t.welcomeReq > 0 && (
          <p className="text-sm text-gray-300 mb-6">
            Welcome session: {t.welcomeDone} of {t.welcomeReq} new accounts that had to do it have finished it (
            {pct(t.welcomeDone, t.welcomeReq)}). The free 7 days start when they finish it. &ldquo;7 days over&rdquo;
            counts only people whose free week has started.
          </p>
        )}
        <h2 className="text-lg font-bold mb-2">Of the {e.n} whose 7 days are already over</h2>
        <p className="text-sm text-gray-300 mb-6">
          {e.paid} started paying ({pct(e.paid, e.n)}). {e.n - e.paid} did not.{" "}
          {ended.filter((u) => !u.paidStarted && u.sessions === 0).length} of those never finished a single session.{" "}
          {ended.filter((u) => !u.paidStarted && u.pushOn).length} of the non-payers still have push notifications on.
        </p>

        <div className="rounded-2xl border border-gray-800 overflow-x-auto mb-8">
          <table className="w-full">
            <thead className="bg-gray-900">
              <tr>
                <th className={th}>Signup day</th>
                <th className={th}>Signed up</th>
                <th className={th}>Welcome session done</th>
                <th className={th}>1+ session</th>
                <th className={th}>3+ sessions</th>
                <th className={th}>7 days over</th>
                <th className={th}>Paid</th>
                <th className={th}>Push on</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(days.entries()).map(([k, list]) => {
                const s = sum(list);
                return (
                  <tr key={k} className="border-t border-gray-800">
                    <td className={td}>{k}</td>
                    <td className={td}>{s.n}</td>
                    <td className={td}>{s.welcomeReq ? `${s.welcomeDone} of ${s.welcomeReq}` : "–"}</td>
                    <td className={td}>{s.session1} <span className="text-gray-500">({pct(s.session1, s.n)})</span></td>
                    <td className={td}>{s.session3}</td>
                    <td className={td}>{s.ended}</td>
                    <td className={td}>{s.paid}</td>
                    <td className={td}>{s.push} <span className="text-gray-500">({pct(s.push, s.n)})</span></td>
                  </tr>
                );
              })}
              {users.length === 0 && !error && (
                <tr><td className={td} colSpan={8}>No trial signups found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500">
          Reminders sent so far (day-5 / day-6 / trial-ended, counted per message): {users.reduce((a, u) => a + u.notified, 0)}.
        </p>
      </div>
    </div>
  );
}
