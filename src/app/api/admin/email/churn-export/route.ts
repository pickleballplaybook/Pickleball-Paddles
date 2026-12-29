import { NextRequest, NextResponse } from "next/server";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Admin-gated by the shorts_auth cookie in src/middleware.ts (/api/admin/email*).
//
// GET /api/admin/email/churn-export?window=7|30|90|365|all
// Every cancelled Stripe subscription in the window (from the subscription_mirror),
// with its survey reason/comment when the member gave one. Same rows as the
// "Churn" view on /admin/email, including the same hidden-test-account filter.

const WINDOWS: Record<string, number | null> = {
  "7": 7,
  "30": 30,
  "90": 90,
  "365": 365,
  all: null,
};

function csv(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

type MirrorSub = {
  stripe_subscription_id: string;
  stripe_customer_id: string | null;
  email: string | null;
  canceled_at: string | null;
  trial_end: string | null;
  subscription_created_at: string | null;
  plan_label: string | null;
};

export async function GET(req: NextRequest) {
  const winKey = req.nextUrl.searchParams.get("window") ?? "365";
  const days = winKey in WINDOWS ? WINDOWS[winKey] : 365;
  const cutoffIso = days !== null ? new Date(Date.now() - days * 86_400_000).toISOString() : null;

  const supabase = getSupabaseAdmin();
  const subs: MirrorSub[] = [];
  const PAGE_SIZE = 1000; // Supabase never returns more than 1000 rows per request
  for (let offset = 0; offset < 100_000; offset += PAGE_SIZE) {
    let q = supabase
      .from("subscription_mirror")
      .select("stripe_subscription_id, stripe_customer_id, email, canceled_at, trial_end, subscription_created_at, plan_label")
      .eq("status", "canceled")
      .order("canceled_at", { ascending: false })
      .order("stripe_subscription_id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (cutoffIso) q = q.gte("canceled_at", cutoffIso);
    const { data, error } = await q;
    if (error) return new NextResponse(`Failed to load cancellations: ${error.message}`, { status: 500 });
    if (!data || data.length === 0) break;
    subs.push(...(data as MirrorSub[]));
    if (data.length < PAGE_SIZE) break;
  }

  const db = getFirebaseFirestore();
  const hidden = new Set<string>();
  try {
    (await db.collection("hidden_admin_emails").get()).docs.forEach((d) => {
      const e = (d.data() as { email?: string }).email;
      if (typeof e === "string") hidden.add(e.toLowerCase().trim());
    });
  } catch {}

  const reasons = new Map<string, { reason: string; comment: string; platform: string }>();
  try {
    let rq = db.collection("cancellation_reasons").orderBy("createdAt", "desc").limit(20_000);
    if (days !== null) {
      rq = db
        .collection("cancellation_reasons")
        .where("createdAt", ">=", new Date(Date.now() - days * 86_400_000))
        .orderBy("createdAt", "desc")
        .limit(20_000);
    }
    for (const d of (await rq.get()).docs) {
      const r = d.data();
      const email = String(r.email ?? "").toLowerCase().trim();
      if (!email || reasons.has(email)) continue;
      reasons.set(email, {
        reason: String(r.reason ?? ""),
        comment: String(r.comment ?? ""),
        platform: String(r.platform ?? ""),
      });
    }
  } catch {}

  const header = [
    "canceled_at", "email", "kind", "plan", "subscription_created_at", "trial_end",
    "days_subscribed", "reason", "comment", "platform", "stripe_customer_id", "stripe_subscription_id",
  ];
  const lines = [header.join(",")];
  for (const s of subs) {
    const email = (s.email ?? "").toLowerCase().trim();
    if (hidden.has(email)) continue;
    // "trial" = cancelled before the free trial ended; "paid" = paid at least once.
    const kind =
      !s.trial_end || !s.canceled_at ? "paid" : new Date(s.canceled_at) <= new Date(s.trial_end) ? "trial" : "paid";
    const daysSubscribed =
      s.canceled_at && s.subscription_created_at
        ? Math.round((new Date(s.canceled_at).getTime() - new Date(s.subscription_created_at).getTime()) / 86_400_000)
        : "";
    const r = reasons.get(email);
    lines.push(
      [
        s.canceled_at, s.email, kind, s.plan_label, s.subscription_created_at, s.trial_end,
        daysSubscribed, r?.reason, r?.comment, r?.platform, s.stripe_customer_id, s.stripe_subscription_id,
      ].map(csv).join(",")
    );
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="cancellations-${winKey}.csv"`,
    },
  });
}
