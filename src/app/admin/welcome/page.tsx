import { AdminNav } from "../_components/AdminNav";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { WelcomeClient, type ModeStatus } from "./WelcomeClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODES: { mode: string; label: string; collection: string }[] = [
  { mode: "partner", label: "Partner", collection: "drill_sessions" },
  { mode: "wall", label: "Wall", collection: "drill_sessions_wall" },
  { mode: "machine", label: "Ball Machine", collection: "drill_sessions_machine" },
];

type Item = { drill_id?: string; name?: string; item_type?: string; slot?: string };

async function load(): Promise<ModeStatus[]> {
  const db = getFirebaseFirestore();
  return Promise.all(
    MODES.map(async (m) => {
      const doc = await db.collection(m.collection).doc("welcome").get();
      const data = doc.data();
      const drills = ((data?.drills as Item[] | undefined) ?? []).filter(
        (d) => d.drill_id && d.item_type !== "video" && d.slot !== "video"
      );
      return {
        mode: m.mode,
        label: m.label,
        configured: doc.exists && drills.length > 0,
        sessionLabel: (data?.label as string | undefined) ?? "",
        copiedFrom: (data?.copied_from as string | undefined) ?? "",
        drillNames: drills.map((d) => d.name ?? d.drill_id ?? ""),
      };
    })
  );
}

export default async function WelcomePage() {
  let modes: ModeStatus[] = [];
  let error: string | null = null;
  try {
    modes = await load();
  } catch (e) {
    error = e instanceof Error ? e.message : "Failed to load";
  }
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <AdminNav />
        <h1 className="text-2xl font-bold mb-1">Welcome sessions</h1>
        <p className="text-sm text-gray-400 mb-2">
          Every new account finishes one welcome session to unlock its free week. There are three versions, matched to
          the equipment picked in onboarding: Partner, Wall and Ball Machine.
        </p>
        <p className="text-sm text-gray-400 mb-6">
          Press <b>Create starter sessions</b> to fill any version that isn&apos;t set up yet (it starts each one from the
          next scheduled weekday session; versions that already exist are left alone). Then edit them in{" "}
          <a href="/admin/drills/sessions" className="underline text-white">Drills → Sessions</a>: each mode has a{" "}
          <b>Welcome session</b> card at the top. <b>A version that isn&apos;t set up is skipped</b> (new accounts with
          that equipment just get the normal free week), so nobody is ever locked out.
        </p>
        {error && <p className="text-red-400 mb-4">{error}</p>}
        <WelcomeClient modes={modes} />
      </div>
    </div>
  );
}
