import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";

export const runtime = "nodejs";
export const maxDuration = 60;

const VOICE_ID = "sEvGe9OwdHzYMnAxOHZM"; // Mike Mills
const MODEL_ID = "eleven_multilingual_v2";

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing ELEVENLABS_API_KEY" }, { status: 500 });
  }

  let body: { script: string; day?: number };
  try {
    body = (await req.json()) as { script: string; day?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.script?.trim()) {
    return NextResponse.json({ error: "script is required" }, { status: 400 });
  }

  // Strip [SCENE] markers, replace pause-heavy punctuation, collapse whitespace.
  // Em dashes, ellipses, and paragraph breaks are the primary causes of long
  // pauses in ElevenLabs — replace them with commas or spaces so the read
  // stays tight and energetic.
  const cleanedScript = body.script
    .replace(/\[SCENE[^\]]*\]/gi, "")
    .replace(/—/g, ", ")
    .replace(/\.{2,}/g, ", ")
    .replace(/…/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: cleanedScript,
        model_id: MODEL_ID,
        voice_settings: {
          stability: 0.72,
          similarity_boost: 0.75,
          style: 0.0,
          use_speaker_boost: true,
        },
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `ElevenLabs ${res.status}: ${text.slice(0, 300)}` },
        { status: 502 }
      );
    }

    const audioBuffer = await res.arrayBuffer();
    return new NextResponse(audioBuffer, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Disposition": `attachment; filename="cal-day-${body.day ?? "x"}-voiceover.mp3"`,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: `ElevenLabs error: ${(e as Error).message}` },
      { status: 502 }
    );
  }
}
