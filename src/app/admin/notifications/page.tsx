import { AdminNav } from "../_components/AdminNav";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { Timestamp } from "firebase-admin/firestore";
import { NotificationsClient, type LogRow } from "./_components/NotificationsClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadLog(): Promise<LogRow[]> {
  const snap = await getFirebaseFirestore()
    .collection("admin_notification_log")
    .orderBy("at", "desc")
    .limit(15)
    .get();
  return snap.docs.map((d) => {
    const r = d.data();
    return {
      id: d.id,
      title: (r.title as string) ?? "",
      body: (r.body as string) ?? "",
      url: (r.url as string) ?? "",
      mode: (r.mode as string) ?? "",
      targeted: (r.targeted as number) ?? 0,
      sent: (r.sent as number) ?? 0,
      failed: (r.failed as number) ?? 0,
      at: (r.at as Timestamp | undefined)?.toDate().toISOString() ?? null,
    };
  });
}

export default async function NotificationsPage() {
  const log = await loadLog().catch(() => []);
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <AdminNav />
        <h1 className="text-2xl font-bold mb-1">Push notifications</h1>
        <p className="text-sm text-gray-400 mb-6">
          Send a notification to the iPhone app any time. Tapping it can open any link on our sites. Always send a
          test to yourself first.
        </p>
        <NotificationsClient log={log} />
      </div>
    </div>
  );
}
