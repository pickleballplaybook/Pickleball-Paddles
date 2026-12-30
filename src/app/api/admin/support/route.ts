import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getFirebaseFirestore } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin-gated by the shorts_auth cookie in src/middleware.ts (all /api/admin/*).
// POST { id, reply?, resolve? } — team reply into a support ticket, or mark it resolved.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; reply?: unknown; resolve?: unknown };
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Missing ticket id." }, { status: 400 });
  const ref = getFirebaseFirestore().collection("support_tickets").doc(id);
  const reply = typeof body.reply === "string" ? body.reply.trim() : "";
  if (reply) {
    await ref.update({
      messages: FieldValue.arrayUnion({ role: "assistant", text: reply, at: new Date().toISOString(), team: true }),
      status: "open_replied",
      unreadByTeam: false,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ ok: true });
  }
  if (body.resolve === true) {
    await ref.update({ status: "resolved", unreadByTeam: false, updatedAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Nothing to do." }, { status: 400 });
}
