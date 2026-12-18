import { NextRequest, NextResponse } from "next/server";
import { getFirebaseFirestore } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET  /api/admin/sessions/[date]?mode=partner|machine|wall
// PUT  /api/admin/sessions/[date]  — body: { mode, propagate_video?, ...session }
// DELETE /api/admin/sessions/[date]?mode=partner|machine|wall

const MODE_COLLECTIONS: Record<string, string> = {
  partner: "drill_sessions",
  machine: "drill_sessions_machine",
  wall:    "drill_sessions_wall",
};

type Ctx = { params: Promise<{ date: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const { date } = await params;
  const mode = req.nextUrl.searchParams.get("mode") ?? "partner";
  const collection = MODE_COLLECTIONS[mode] ?? "drill_sessions";
  try {
    const db = getFirebaseFirestore();
    const doc = await db.collection(collection).doc(date).get();
    if (!doc.exists) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(doc.data());
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "unknown" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const { date } = await params;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body." }, { status: 400 });
  }
  try {
    const db = getFirebaseFirestore();
    const mode = (body.mode as string) ?? "partner";
    const propagateVideo = body.propagate_video !== false; // default true
    const collection = MODE_COLLECTIONS[mode] ?? "drill_sessions";

    // Strip client-only fields before writing
    const { mode: _m, propagate_video: _p, ...docBody } = body;

    await db.collection(collection).doc(date).set(
      { ...docBody, id: date, date, updated_at: new Date().toISOString() },
      { merge: true }
    );

    // Propagate video items to the other 2 mode collections
    if (propagateVideo) {
      const drills = (body.drills as any[]) ?? [];
      const videoItems = drills.filter(
        (d) => d.item_type === "video" || d.slot === "video"
      );
      if (videoItems.length > 0) {
        const otherCollections = Object.entries(MODE_COLLECTIONS)
          .filter(([k]) => k !== mode)
          .map(([, v]) => v);

        await Promise.all(
          otherCollections.map(async (col) => {
            const otherDoc = await db.collection(col).doc(date).get();
            if (otherDoc.exists) {
              const otherDrills = (otherDoc.data()?.drills as any[]) ?? [];
              const nonVideoDrills = otherDrills.filter(
                (d) => d.item_type !== "video" && d.slot !== "video"
              );
              await db.collection(col).doc(date).set(
                {
                  drills: [...videoItems, ...nonVideoDrills],
                  updated_at: new Date().toISOString(),
                },
                { merge: true }
              );
            }
          })
        );
      }
    }

    return NextResponse.json({ ok: true, date });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "unknown" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { date } = await params;
  const mode = req.nextUrl.searchParams.get("mode") ?? "partner";
  const collection = MODE_COLLECTIONS[mode] ?? "drill_sessions";
  try {
    const db = getFirebaseFirestore();
    await db.collection(collection).doc(date).delete();
    return NextResponse.json({ ok: true, date });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "unknown" }, { status: 500 });
  }
}
