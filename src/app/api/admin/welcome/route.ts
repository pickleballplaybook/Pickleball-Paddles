import { NextRequest, NextResponse } from "next/server";
import { getFirebaseFirestore } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin-gated by src/middleware.ts (/api/admin/welcome*).
//
// The welcome session is the one guided session every new account must finish to
// unlock the free week. It is stored as a normal session document with the id
// "welcome" in the same collection the daily sessions of that equipment use.
//
// POST   { mode, fromDate }  copy the session scheduled on fromDate (YYYY-MM-DD)
//                            into that mode's welcome session
// DELETE ?mode=...           remove it (new accounts are then not gated)

const MODE_COLLECTIONS: Record<string, string> = {
  partner: "drill_sessions",
  machine: "drill_sessions_machine",
  wall: "drill_sessions_wall",
};

type Item = { drill_id?: string; item_type?: string; slot?: string };

function realDrills(data: FirebaseFirestore.DocumentData | undefined): Item[] {
  const list = (data?.drills as Item[] | undefined) ?? [];
  return list.filter((d) => d.drill_id && d.item_type !== "video" && d.slot !== "video");
}

export async function POST(req: NextRequest) {
  let body: { mode?: string; fromDate?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body." }, { status: 400 });
  }
  const collection = MODE_COLLECTIONS[body.mode ?? ""];
  const fromDate = (body.fromDate ?? "").trim();
  if (!collection) return NextResponse.json({ error: "Unknown mode." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
    return NextResponse.json({ error: "Date must look like 2026-12-30." }, { status: 400 });
  }
  const db = getFirebaseFirestore();
  const src = await db.collection(collection).doc(fromDate).get();
  if (!src.exists) {
    return NextResponse.json({ error: `No ${body.mode} session is scheduled on ${fromDate}.` }, { status: 404 });
  }
  const data = src.data();
  if (realDrills(data).length === 0) {
    return NextResponse.json({ error: `The ${fromDate} session has no drills.` }, { status: 400 });
  }
  await db
    .collection(collection)
    .doc("welcome")
    .set({
      ...data,
      id: "welcome",
      date: "welcome",
      rest: false,
      copied_from: fromDate,
      updated_at: new Date().toISOString(),
    });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const collection = MODE_COLLECTIONS[req.nextUrl.searchParams.get("mode") ?? ""];
  if (!collection) return NextResponse.json({ error: "Unknown mode." }, { status: 400 });
  await getFirebaseFirestore().collection(collection).doc("welcome").delete();
  return NextResponse.json({ ok: true });
}
