import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { POPUP_COLLECTION, parsePopup } from "@/lib/appPopups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin-gated by the shorts_auth cookie in src/middleware.ts.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = parsePopup(body);
  if (!parsed.data) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const ref = getFirebaseFirestore().collection(POPUP_COLLECTION).doc(params.id);
  if (!(await ref.get()).exists) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await ref.update({ ...parsed.data, updatedAt: FieldValue.serverTimestamp() });
  return NextResponse.json({ ok: true });
}

// Quick on/off switch from the list.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  if (typeof body.active !== "boolean") {
    return NextResponse.json({ error: "active must be true or false." }, { status: 400 });
  }
  const ref = getFirebaseFirestore().collection(POPUP_COLLECTION).doc(params.id);
  if (!(await ref.get()).exists) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await ref.update({ active: body.active, updatedAt: FieldValue.serverTimestamp() });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  await getFirebaseFirestore().collection(POPUP_COLLECTION).doc(params.id).delete();
  return NextResponse.json({ ok: true });
}
