import { AdminNav } from "../_components/AdminNav";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { Timestamp } from "firebase-admin/firestore";
import { POPUP_COLLECTION } from "@/lib/appPopups";
import { PopupsClient, type Popup } from "./_components/PopupsClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function load(): Promise<Popup[]> {
  const snap = await getFirebaseFirestore().collection(POPUP_COLLECTION).get();
  const iso = (v: unknown) => (v as Timestamp | undefined)?.toDate().toISOString() ?? null;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  return snap.docs
    .map((d) => {
      const r = d.data();
      return {
        id: d.id,
        name: s(r.name),
        active: r.active === true,
        audience: s(r.audience) || "both",
        frequency: s(r.frequency) || "every_open",
        startsAt: iso(r.startsAt),
        endsAt: iso(r.endsAt),
        eyebrow: s(r.eyebrow),
        strikePrice: s(r.strikePrice),
        price: s(r.price),
        body: s(r.body),
        imageUrl: s(r.imageUrl),
        badgeText: s(r.badgeText),
        badgeImageUrl: s(r.badgeImageUrl),
        ctaText: s(r.ctaText),
        ctaUrl: s(r.ctaUrl),
        finePrint: s(r.finePrint),
        updated: iso(r.updatedAt) ?? "",
      };
    })
    .sort((a, b) => b.updated.localeCompare(a.updated));
}

// The New Year offer built into the app (lib/pages/sale/sale_popup.dart). It needs no
// admin entry: it shows to non-members whose free trial is over, on every app open,
// until this moment, unless one of the pop-ups below is live for that person.
const BUILT_IN_ENDS = new Date("2027-02-01T00:00:00");

type Who = "trial" | "expired";

function liveFor(who: Who, popups: Popup[], now: Date) {
  const hit = popups
    .filter((p) => p.active)
    .filter((p) => !p.startsAt || now >= new Date(p.startsAt))
    .filter((p) => !p.endsAt || now <= new Date(p.endsAt))
    .filter((p) => p.audience === "both" || (who === "trial" ? p.audience === "trial" : p.audience === "nonsubscribed"))
    .sort((a, b) => b.updated.localeCompare(a.updated))[0];
  if (hit) return { kind: "admin" as const, name: hit.name || "(unnamed)", ends: hit.endsAt };
  if (who === "expired" && now < BUILT_IN_ENDS) return { kind: "builtin" as const, name: "New Year Offer (built in)", ends: BUILT_IN_ENDS.toISOString() };
  return null;
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Denver" }) : "no end date";

export default async function PopupsPage() {
  const popups = await load();
  const now = new Date();
  const builtInLive = now < BUILT_IN_ENDS;
  const rows: { label: string; who: Who }[] = [
    { label: "Non-member whose free trial ended", who: "expired" },
    { label: "Person in their 7-day free trial", who: "trial" },
  ];
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <AdminNav />
        <h1 className="text-2xl font-bold mb-1">App pop-ups</h1>
        <p className="text-sm text-gray-400 mb-6">
          Offers shown when someone opens the app. Only people <b>without an active paid membership</b> see them (free
          trial and non-members). Changes go live right away, no app update needed. If more than one is on, the most
          recently edited one is shown.
        </p>
        <section className="mb-8 rounded-2xl border border-gray-800 bg-gray-900 p-5">
          <h2 className="text-lg font-bold mb-3">What people see right now</h2>
          <div className="space-y-2 mb-5">
            {rows.map((r) => {
              const live = liveFor(r.who, popups, now);
              return (
                <div key={r.who} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-950 px-4 py-3 text-sm">
                  <span className="text-gray-300">{r.label}</span>
                  {live ? (
                    <span>
                      <b className="text-[#defa32]">{live.name}</b>
                      <span className="text-gray-400"> · {live.kind === "builtin" ? "built into the app" : "from the list below"} · until {fmt(live.ends)}</span>
                    </span>
                  ) : (
                    <span className="text-gray-500">No pop-up</span>
                  )}
                </div>
              );
            })}
            <div className="rounded-xl bg-gray-950 px-4 py-3 text-sm text-gray-400">
              Active members never see a pop-up. Times are Mountain Time.
            </div>
          </div>

          <h3 className="text-base font-bold mb-2">Built into the app: New Year Offer</h3>
          <div className="rounded-xl border border-gray-800 p-4 text-sm space-y-1.5">
            <div>
              <b>Status:</b>{" "}
              {builtInLive ? <span className="text-green-400">Live</span> : <span className="text-gray-500">Ended</span>}
              {" "}· ends <b>{fmt(BUILT_IN_ENDS.toISOString())}</b> (the last day is Jan 31, 2027)
            </div>
            <div><b>Who sees it:</b> non-members whose free trial is over. People in their trial never see it.</div>
            <div><b>How often:</b> every time the app is opened.</div>
            <div><b>Hidden when:</b> one of the pop-ups below is live for that person (theirs shows instead).</div>
            <div><b>What it says:</b> &ldquo;NEW YEAR OFFER · SAVE 67%&rdquo;, $299 crossed out, <b>$99</b> first year, button &ldquo;CLAIM OFFER&rdquo;. Fine print: $99 is charged today for the first year, then it renews at $179.99/yr.</div>
            <div className="text-gray-500">To change its text, price or end date it needs an app update. To replace it right away, add a pop-up below and turn it on.</div>
          </div>
        </section>
        <PopupsClient initial={popups} />
      </div>
    </div>
  );
}
