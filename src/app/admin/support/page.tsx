import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { Timestamp } from "firebase-admin/firestore";
import { SupportClient, type Ticket } from "./SupportClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function load(): Promise<Ticket[]> {
  const db = getFirebaseFirestore();
  const snap = await db.collection("support_tickets").orderBy("updatedAt", "desc").limit(100).get();
  return snap.docs.map((d) => {
    const r = d.data();
    const msgs = Array.isArray(r.messages) ? r.messages : [];
    return {
      id: d.id,
      name: (r.name as string) ?? "",
      email: (r.email as string) ?? "",
      category: (r.category as string) ?? "general",
      status: (r.status as string) ?? "open",
      updatedAt: (r.updatedAt as Timestamp | undefined)?.toDate().toISOString() ?? null,
      messages: msgs.map((m: { role?: string; text?: string; at?: string; ai?: boolean; team?: boolean }) => ({
        role: m.role === "user" ? "user" : m.team ? "team" : "ai",
        text: String(m.text ?? ""),
        at: m.at ?? "",
      })),
    };
  });
}

export default async function SupportPage() {
  const tickets = await load();
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="mx-auto max-w-4xl px-6 py-8">
        <h1 className="mb-1 text-2xl font-bold">Support inbox</h1>
        <p className="mb-6 text-sm text-gray-400">
          Drill Support chats from the app. The AI answers first; tickets it could not answer are marked{" "}
          <b>Needs you</b>. Your reply appears in the customer&apos;s chat.
        </p>
        <SupportClient initial={tickets} />
      </div>
    </div>
  );
}
