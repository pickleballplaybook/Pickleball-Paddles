import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getFirebaseFirestore } from "@/lib/firebase-admin";
import { BUILTIN_ID, POPUP_COLLECTION, parseBuiltin } from "@/lib/appPopups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin-gated by the shorts_auth cookie in src/middleware.ts.
export async function PUT(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = parseBuiltin(body);
  if (!parsed.data) return NextResponse.json({ error: parsed.error }, { status: 400 });
  await getFirebaseFirestore()
    .collection(POPUP_COLLECTION)
    .doc(BUILTIN_ID)
    .set({ ...parsed.data, updatedAt: FieldValue.serverTimestamp() });
  return NextResponse.json({ ok: true });
}

// "Reset to the app's original wording".
export async function DELETE() {
  await getFirebaseFirestore().collection(POPUP_COLLECTION).doc(BUILTIN_ID).delete();
  return NextResponse.json({ ok: true });
}
