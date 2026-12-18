import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const HIGGSFIELD_BASE = "https://api.higgsfield.ai";
const CINEMA_STUDIO_PATH = "/higgsfield/cinema-studio/4.0";

// Prepended to every prompt to enforce the pickleball-head visual style
const STYLE_PREFIX =
  "Stylized cinematic sport video (9:16 vertical, short-form reel). " +
  "All human characters have round yellow-green pickleball balls for their heads on otherwise realistic athletic bodies — " +
  "this is the show's signature visual style. Identify characters by their build, clothing, and context, never by facial features. ";

function checkAdminAuth(req: NextRequest): boolean {
  const cookie = req.cookies.get("shorts_auth");
  return cookie?.value === "ok";
}

function higgsfieldAuth(): string {
  const key = process.env.HIGGSFIELD_API_KEY;
  if (!key) throw new Error("Missing HIGGSFIELD_API_KEY env var");
  return `Key ${key}`;
}

// POST — submit a video generation job to Higgsfield Cinema Studio 4.0
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!checkAdminAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { videoPrompt: string };
  try {
    body = (await req.json()) as { videoPrompt: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.videoPrompt?.trim()) {
    return NextResponse.json({ error: "videoPrompt is required" }, { status: 400 });
  }

  let authHeader: string;
  try {
    authHeader = higgsfieldAuth();
  } catch {
    return NextResponse.json({ error: "Missing HIGGSFIELD_API_KEY" }, { status: 500 });
  }

  const styledPrompt = `${STYLE_PREFIX}${body.videoPrompt}`;

  try {
    const res = await fetch(`${HIGGSFIELD_BASE}${CINEMA_STUDIO_PATH}`, {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: styledPrompt,
        aspect_ratio: "9:16",
        duration: 10,
        resolution: "720p",
        genre: "action",
        pacing: "dynamic",
        generate_audio: true,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Higgsfield ${res.status}: ${text.slice(0, 300)}` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      request_id: string;
      status_url: string;
      cancel_url: string;
    };

    return NextResponse.json({
      requestId: data.request_id,
      statusUrl: data.status_url,
    });
  } catch (e) {
    return NextResponse.json(
      { error: `Higgsfield error: ${(e as Error).message}` },
      { status: 502 }
    );
  }
}

// GET — proxy a status check for an in-progress video generation job
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!checkAdminAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const statusUrl = req.nextUrl.searchParams.get("statusUrl");
  if (!statusUrl) {
    return NextResponse.json({ error: "statusUrl query param is required" }, { status: 400 });
  }

  let authHeader: string;
  try {
    authHeader = higgsfieldAuth();
  } catch {
    return NextResponse.json({ error: "Missing HIGGSFIELD_API_KEY" }, { status: 500 });
  }

  try {
    const res = await fetch(statusUrl, {
      headers: { Authorization: authHeader },
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Higgsfield ${res.status}: ${text.slice(0, 300)}` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      status: string;
      request_id: string;
      video?: { url: string };
    };

    return NextResponse.json({
      status: data.status,
      videoUrl: data.video?.url ?? null,
    });
  } catch (e) {
    return NextResponse.json(
      { error: `Higgsfield error: ${(e as Error).message}` },
      { status: 502 }
    );
  }
}
