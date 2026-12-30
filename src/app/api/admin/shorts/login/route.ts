import { NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_TTL_SECONDS, createAdminSession } from "@/lib/admin-session";

export async function POST(req: Request) {
  const expected = process.env.ADMIN_SHORTS_PASSWORD;
  if (!expected) {
    return NextResponse.json(
      { error: "Server not configured: ADMIN_SHORTS_PASSWORD missing" },
      { status: 500 }
    );
  }

  let body: { password?: string; next?: string } = {};
  try {
    body = await req.json();
  } catch {
    // ignore — handled below
  }
  const password = body.password ?? "";
  const next = typeof body.next === "string" && /^\/(?![\/\\])/.test(body.next) ? body.next : "/admin/shorts";

  if (password !== expected) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, next });
  res.cookies.set(ADMIN_COOKIE, await createAdminSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_TTL_SECONDS,
  });
  return res;
}
