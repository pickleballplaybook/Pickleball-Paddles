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

export default async function PopupsPage() {
  const popups = await load();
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
        <PopupsClient initial={popups} />
      </div>
    </div>
  );
}
