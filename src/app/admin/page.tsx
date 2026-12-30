import Link from "next/link";
import {
  ArrowUpRight, Bell, Download, MessageSquare, Sparkles, TrendingDown, Users, AlertTriangle, CheckCircle2,
} from "lucide-react";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { loadNoCardTrialStats } from "@/lib/noCardTrialStats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * /admin — the one screen to open first. Big numbers on top, what needs attention,
 * then one-click shortcuts to the jobs done most often. Every number is loaded on its
 * own, so one slow or failing source shows "–" instead of breaking the page.
 */

const DAY = 86_400_000;
const NO_CARD_TRIAL_LIVE = new Date("2026-12-21T19:30:00Z");

async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

async function mirrorCount(filter: (q: any) => any): Promise<number> {
  const q = getSupabaseAdmin().from("subscription_mirror").select("*", { count: "exact", head: true });
  const { count, error } = await filter(q);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function usersCount(build: (c: FirebaseFirestore.CollectionReference) => FirebaseFirestore.Query): Promise<number> {
  const snap = await build(getFirebaseFirestore().collection("users")).count().get();
  return snap.data().count;
}

async function welcomeStatus(): Promise<{ label: string; ok: boolean }[]> {
  const db = getFirebaseFirestore();
  const modes = [
    { label: "Partner", col: "drill_sessions" },
    { label: "Wall", col: "drill_sessions_wall" },
    { label: "Ball Machine", col: "drill_sessions_machine" },
  ];
  return Promise.all(
    modes.map(async (m) => {
      const d = await db.collection(m.col).doc("welcome").get();
      const drills = ((d.data()?.drills as { drill_id?: string; item_type?: string }[]) ?? []).filter(
        (x) => x.drill_id && x.item_type !== "video"
      );
      return { label: m.label, ok: d.exists && drills.length > 0 };
    })
  );
}

function Stat({ label, value, hint, href }: { label: string; value: number | null; hint?: string; href?: string }) {
  const body = (
    <div className="group h-full rounded-2xl border border-white/[0.08] bg-[#0b0b0c] p-5 transition hover:border-white/20">
      <div className="flex items-start justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">{label}</p>
        {href && <ArrowUpRight className="h-4 w-4 text-white/25 transition group-hover:text-[#defa32]" />}
      </div>
      <p className="mt-3 text-4xl font-extrabold tabular-nums tracking-tight text-white">
        {value === null ? "–" : value.toLocaleString()}
      </p>
      {hint && <p className="mt-1.5 text-xs text-white/45">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function Action({ href, icon: Icon, title, sub }: { href: string; icon: React.ElementType; title: string; sub: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0b0b0c] p-4 transition hover:border-[#defa32]/50 hover:bg-[#101011]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#defa32] text-black">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-white">{title}</span>
        <span className="block truncate text-xs text-white/50">{sub}</span>
      </span>
      <ArrowUpRight className="ml-auto h-4 w-4 text-white/25 transition group-hover:text-[#defa32]" />
    </Link>
  );
}

export default async function AdminHome() {
  const now = Date.now();
  const d7 = new Date(now - 7 * DAY);
  const d30 = new Date(now - 30 * DAY);
  const d30iso = d30.toISOString();
  const d7iso = d7.toISOString();

  const [
    active, trialing, cancels30, cancels7, noCard, welcomeRequired, welcomeDone, welcome,
  ] = await Promise.all([
    safe(() => mirrorCount((q) => q.eq("status", "active"))),
    safe(() => mirrorCount((q) => q.eq("status", "trialing"))),
    safe(() => mirrorCount((q) => q.eq("status", "canceled").gte("canceled_at", d30iso))),
    safe(() => mirrorCount((q) => q.eq("status", "canceled").gte("canceled_at", d7iso))),
    safe(() => loadNoCardTrialStats()),
    safe(() => usersCount((c) => c.where("welcomeRequired", "==", true))),
    safe(() => usersCount((c) => c.where("welcomeCompletedAt", ">=", NO_CARD_TRIAL_LIVE))),
    safe(() => welcomeStatus()),
  ]);

  const missingWelcome = (welcome ?? []).filter((w) => !w.ok).map((w) => w.label);
  const hour = new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Denver" });
  const greeting = parseInt(hour, 10) < 12 ? "Good morning" : parseInt(hour, 10) < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/Denver" });
  const welcomePct = welcomeRequired ? Math.round(((welcomeDone ?? 0) / welcomeRequired) * 100) : null;

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 lg:px-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#defa32]">{today}</p>
      <h1 className="mt-2 text-4xl font-extrabold tracking-tight">{greeting}, Austin</h1>
      <p className="mt-2 text-white/55">Here&apos;s where the business stands right now.</p>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Paying members" value={active} hint="Active in Stripe" href="/admin/email?view=funnel" />
        <Stat
          label="In free trial now"
          value={noCard === null && trialing === null ? null : (noCard?.inTrial ?? 0) + (trialing ?? 0)}
          hint={noCard ? `${noCard.waitingOnWelcome} more still need to finish the welcome session` : undefined}
          href="/admin/trials"
        />
        <Stat label="Cancelled, last 30 days" value={cancels30} hint={cancels7 === null ? undefined : `${cancels7} in the last 7 days`} href="/admin/email?view=churn&window=365" />
        <Stat
          label="Waiting on welcome session"
          value={noCard ? noCard.waitingOnWelcome : null}
          hint="Signed up, 7 days not started"
          href="/admin/welcome"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0c] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">Welcome session</p>
          <div className="mt-3 flex items-end gap-3">
            <p className="text-4xl font-extrabold tabular-nums tracking-tight">{welcomePct === null ? "–" : `${welcomePct}%`}</p>
            <p className="pb-1.5 text-sm text-white/50">
              {welcomeRequired === null
                ? ""
                : `${welcomeDone ?? 0} of ${welcomeRequired} new members finished it and unlocked their free week`}
            </p>
          </div>
          <Link href="/admin/trials" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#defa32]">
            See the full funnel <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0c] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">Needs attention</p>
          <div className="mt-3 space-y-2.5">
            {welcome === null ? (
              <p className="text-sm text-white/50">Couldn&apos;t check the welcome sessions just now.</p>
            ) : missingWelcome.length > 0 ? (
              <Link href="/admin/welcome" className="flex items-start gap-3 rounded-xl bg-[#defa32]/10 p-3 text-sm">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#defa32]" />
                <span>
                  <b className="text-white">Welcome session missing for {missingWelcome.join(", ")}.</b>{" "}
                  <span className="text-white/60">New members with that equipment skip it until you set it up.</span>
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3 text-sm text-white/70">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#defa32]" /> All three welcome sessions are set up.
              </div>
            )}
          </div>
        </div>
      </div>

      <h2 className="mb-3 mt-10 text-sm font-semibold uppercase tracking-[0.16em] text-white/45">Do something</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Action href="/admin/notifications" icon={Bell} title="Send a push notification" sub="Test on yourself, then send to everyone" />
        <Action href="/admin/popups" icon={MessageSquare} title="Create an in-app pop-up" sub="Offers for trial and non-subscribed members" />
        <Action href="/admin/welcome" icon={Sparkles} title="Edit welcome sessions" sub="Partner, Wall and Ball Machine" />
        <Action href="/admin/trials" icon={Users} title="Free-trial funnel" sub="Signed up → session → paid" />
        <Action href="/admin/email?view=churn&window=365" icon={TrendingDown} title="Cancellations & reasons" sub="Past year, by month" />
        <Action href="/api/admin/email/churn-export?window=365" icon={Download} title="Download cancellations CSV" sub="Every cancellation, past year" />
      </div>
    </div>
  );
}
