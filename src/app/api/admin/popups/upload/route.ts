import { NextRequest, NextResponse } from "next/server";
import { getFirebaseStorage } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Admin-gated by the shorts_auth cookie in src/middleware.ts.
// Uploads a pop-up image to Firebase Storage and returns its public https URL.
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No file provided." }, { status: 400 });
    if (!ALLOWED.includes(file.type)) {
      return NextResponse.json({ error: "Use a JPG, PNG or WebP image." }, { status: 400 });
    }
    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "Image is over 8 MB." }, { status: 400 });
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `app-popups/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const fileRef = getFirebaseStorage().bucket().file(path);
    await fileRef.save(Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      public: true,
      metadata: { cacheControl: "public, max-age=31536000" },
    });
    return NextResponse.json({ url: fileRef.publicUrl() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error)?.message ?? "Upload failed." }, { status: 500 });
  }
}
