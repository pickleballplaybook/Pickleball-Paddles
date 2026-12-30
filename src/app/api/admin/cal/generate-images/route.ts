import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";

export const runtime = "nodejs";
export const maxDuration = 120;

const MODEL = "gemini-nano-banana-3";

const VISUAL_STYLE =
  "Cartoon caricature illustration style — like a professional animated series or sports cartoon. Characters have simplified cartoon bodies: clean black outlines, slightly exaggerated proportions, bold flat colors, no photorealism. Every character's head is entirely replaced by a round neon chartreuse-yellow pickleball. The pickleball face has: large expressive cartoon eyes (white sclera, black pupils), visible cartoon eyebrows that show emotion, and a drawn mouth — all rendered on the ball surface like a cartoon character's face. The expression on each pickleball head MUST match the emotional tone of the scene (nervous = furrowed brows + worried mouth + sweat drop; excited = wide eyes + big grin; focused = narrowed eyes + tight lips; shocked = huge eyes + open mouth). Background is richly painted and illustrated — NOT a photograph — like a high-quality animated movie background.";

const CHARACTERS =
  "Cal Mitchell: cartoon caricature hero, athletic 20s male, navy athletic shirt and shorts, Joola pickleball paddle. ALWAYS wears a dark navy baseball cap with a stylized double-P 'PP' logo featuring a small pickleball emblem (Pickleball Playbook brand hat). Neon yellow-green pickleball head with expressive cartoon face — eyes, eyebrows, and mouth showing his emotion for the scene. " +
  "Ben Johns: tall cartoon caricature, black athletic outfit. ALWAYS wears a navy Joola brand baseball cap with Joola logo. Show Ben from behind or side ONLY — never his face. When Ben is texting or doing casual everyday things his expression is CALM, relaxed, and slightly confident — NOT angry or tense. " +
  "Gabe Tardio: athletic cartoon caricature, 20s-30s male, standard athletic wear, neon yellow-green pickleball head with expressive face.";

const PORTRAIT = "PORTRAIT FORMAT ONLY. 9:16 vertical aspect ratio. Image must be taller than wide — like a phone screen or TikTok/Instagram Reel frame. DO NOT generate landscape or square images.";

function buildPrompts(scene: string): [string, string, string] {
  const base = `${PORTRAIT} ${VISUAL_STYLE} Characters: ${CHARACTERS} Scene to illustrate: ${scene}`;
  return [
    `${PORTRAIT} Wide establishing shot. ${base} Show full illustrated environment — pickleball court, surroundings, atmosphere. The main character's pickleball face expression clearly shows their emotion for this moment.`,
    `${PORTRAIT} Medium action shot. ${base} Focus on the main character's action or key dramatic moment. Dynamic composition. The pickleball face expression is vivid and readable — big eyes, strong brow, expressive mouth matching the scene's tension or energy.`,
    `${PORTRAIT} Close-up reaction or detail shot. ${base} Tight framing on the character's pickleball face showing peak expression, OR a key detail (phone screen, paddle, hands). If a face is shown, the emotion must be unmistakable and exaggerated like a cartoon.`,
  ];
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
  }>;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing GOOGLE_AI_API_KEY" }, { status: 500 });
  }

  let body: { scene: string; sceneIndex: number; day: number };
  try {
    body = (await req.json()) as { scene: string; sceneIndex: number; day: number };
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  // Single scene per request — keeps response under 4.5MB limit
  const sceneText = body.scene;
  if (!sceneText) {
    return NextResponse.json({ error: "scene is required" }, { status: 400 });
  }

  const prompts = buildPrompts(sceneText);
  const images: (string | null)[] = [null, null, null];
  const errors: string[] = [];

  for (let pi = 0; pi < prompts.length; pi++) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompts[pi] }] }],
            generationConfig: {
              responseModalities: ["image"],
              imageGenerationConfig: { aspectRatio: "9:16" },
            },
          }),
        }
      );

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`Gemini ${res.status}: ${txt.slice(0, 200)}`);
      }

      const data = (await res.json()) as GeminiResponse;
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!part?.inlineData) throw new Error("No image in response");
      images[pi] = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    } catch (e) {
      errors.push(`shot${pi}: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (pi < prompts.length - 1) await new Promise((r) => setTimeout(r, 500));
  }

  return NextResponse.json({
    sceneIndex: body.sceneIndex,
    images,
    errors: errors.length ? errors : undefined,
  });
}
