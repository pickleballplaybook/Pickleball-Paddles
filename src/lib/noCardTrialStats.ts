import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase-admin";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Who is in the NO-CARD 7-day free trial right now (live since 2026-12-21 19:30 UTC).
 * These people have no Stripe record, so Stripe-based "trialing" counts never include them.
 * The trial lives in Firestore: users/{uid}.trialStartAt, or welcomeCompletedAt for
 * accounts that must finish the welcome session first (their 7 days start when they do).
 */
const COHORT_START = Date.parse("2026-12-21T19:30:00Z");
const DAY = 86_400_000;

export type NoCardTrialStats = {
  /** Inside their 7 free days right now, not subscribed. */
  inTrial: number;
  /** Signed up but still have to finish the welcome session (7 days not started). */
  waitingOnWelcome: number;
  /** 7 days are over and they never subscribed. */
  endedUnpaid: number;
  /** Each person's state, by lowercase email (people who already subscribed are left out). */
  byEmail: Record<string, "trial" | "waiting" | "ended">;
};

export async function loadNoCardTrialStats(): Promise<NoCardTrialStats> {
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

  // Only brand-new accounts (an old account can get a trialStartAt later).
  const auth = getFirebaseAuth();
  const created = new Map<string, number>();
  const uids = snap.docs.map((d) => d.id);
  for (let i = 0; i < uids.length; i += 100) {
    const res = await auth.getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })));
    res.users.forEach((u) => created.set(u.uid, Date.parse(u.metadata.creationTime)));
  }

  const people = snap.docs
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
        start: welcomeRequired ? welcomeAt : signup,
        free: x.isFreeForever === true,
      };
    })
    .filter((u) => (created.get(u.uid) ?? 0) >= COHORT_START && u.signup > 0 && !u.free && !hidden.has(u.email));

  // Anyone who started a Stripe subscription after signing up is a customer, not a trial.
  const paid = new Set<string>();
  const supa = getSupabaseAdmin();
  const emails = Array.from(new Set(people.map((u) => u.email).filter(Boolean)));
  for (let i = 0; i < emails.length; i += 100) {
    const { data } = await supa
      .from("subscription_mirror")
      .select("email, subscription_created_at")
      .in("email", emails.slice(i, i + 100));
    for (const r of data ?? []) {
      const email = String(r.email).toLowerCase();
      const signup = Math.min(...people.filter((p) => p.email === email).map((p) => p.signup));
      if (Date.parse(r.subscription_created_at) >= signup - 3_600_000) paid.add(email);
    }
  }

  const now = Date.now();
  let inTrial = 0, waitingOnWelcome = 0, endedUnpaid = 0;
  const byEmail: NoCardTrialStats["byEmail"] = {};
  for (const u of people) {
    if (paid.has(u.email)) continue;
    if (u.start <= 0) {
      waitingOnWelcome++;
      if (u.email) byEmail[u.email] = "waiting";
    } else if (now - u.start < 7 * DAY) {
      inTrial++;
      if (u.email) byEmail[u.email] = "trial";
    } else {
      endedUnpaid++;
      if (u.email) byEmail[u.email] = "ended";
    }
  }
  return { inTrial, waitingOnWelcome, endedUnpaid, byEmail };
}
