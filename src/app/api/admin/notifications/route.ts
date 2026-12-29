import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  getFirebaseMessaging,
} from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Admin-gated by the shorts_auth cookie in src/middleware.ts.
//
// POST { title, body, url?, mode: "test" | "all", testEmail?, confirm? }
//   Sends a push notification to the iOS app. "test" goes to one person's phone;
//   "all" goes to everyone who has the app with notifications allowed and needs
//   confirm: true. The app opens `url` in the browser when the notification is tapped
//   (only our own sites; the app ignores any other link).

const ALLOWED_HOSTS = new Set(["pickleball-playbook.web.app", "pballdrills.app", "www.pballdrills.app"]);

export async function POST(req: NextRequest) {
  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const title = typeof input.title === "string" ? input.title.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  const url = typeof input.url === "string" ? input.url.trim() : "";
  const mode = input.mode === "all" ? "all" : "test";

  if (!title || title.length > 80) return NextResponse.json({ error: "Title is required (80 characters max)." }, { status: 400 });
  if (!body || body.length > 240) return NextResponse.json({ error: "Message is required (240 characters max)." }, { status: 400 });
  if (url) {
    let ok = false;
    try {
      const u = new URL(url);
      ok = u.protocol === "https:" && ALLOWED_HOSTS.has(u.hostname);
    } catch {}
    if (!ok) {
      return NextResponse.json(
        { error: "Link must be an https link on pickleball-playbook.web.app or pballdrills.app (the app ignores other links)." },
        { status: 400 }
      );
    }
  }

  const db = getFirebaseFirestore();
  const tokens: string[] = [];

  if (mode === "test") {
    const email = typeof input.testEmail === "string" ? input.testEmail.trim().toLowerCase() : "";
    if (!email) return NextResponse.json({ error: "Enter the email of the account to test on." }, { status: 400 });
    let uid: string;
    try {
      uid = (await getFirebaseAuth().getUserByEmail(email)).uid;
    } catch {
      return NextResponse.json({ error: "No app account with that email." }, { status: 404 });
    }
    const token = (await db.collection("users").doc(uid).get()).data()?.fcmToken;
    if (!token) {
      return NextResponse.json(
        { error: "That account has no notification token. Open the iPhone app, sign in and allow notifications." },
        { status: 404 }
      );
    }
    tokens.push(token);
  } else {
    if (input.confirm !== true) {
      return NextResponse.json({ error: "Confirmation required to send to everyone." }, { status: 400 });
    }
    const snap = await db.collection("users").where("fcmToken", "!=", null).get();
    const seen = new Set<string>();
    for (const d of snap.docs) {
      const t = d.data().fcmToken;
      if (typeof t === "string" && t && !seen.has(t)) {
        seen.add(t);
        tokens.push(t);
      }
    }
  }

  if (tokens.length === 0) return NextResponse.json({ error: "Nobody to send to." }, { status: 404 });

  const messaging = getFirebaseMessaging();
  let sent = 0;
  let failed = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const res = await messaging.sendEachForMulticast({
      tokens: batch,
      notification: { title, body },
      data: url ? { type: "offer", url } : { type: "offer" },
      apns: { payload: { aps: { sound: "default" } } },
      android: { notification: { sound: "default", channelId: "pickleball_default" } },
    });
    sent += res.successCount;
    failed += res.failureCount;
  }

  await db.collection("admin_notification_log").add({
    title,
    body,
    url,
    mode,
    targeted: tokens.length,
    sent,
    failed,
    at: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ targeted: tokens.length, sent, failed });
}
