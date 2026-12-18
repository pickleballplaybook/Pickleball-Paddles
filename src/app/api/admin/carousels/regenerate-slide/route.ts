import { NextRequest, NextResponse } from "next/server";
import type { Slide } from "@/app/api/admin/carousels/generate/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Missing ANTHROPIC_API_KEY" }, { status: 500 });

  const { topic, currentSlide, instruction } = (await req.json()) as {
    topic: string;
    currentSlide: Slide;
    instruction: string;
  };

  const typeRules =
    currentSlide.type === "hook"
      ? "- title: 3-8 words, urgent and scroll-stopping. NO em dashes (—).\n- subtitle: 4-7 words ending with →. NO em dashes (—)."
      : currentSlide.type === "tip"
      ? "- title: 2-4 ALL-CAPS WORDS only, no punctuation.\n- body: ONE sentence, max 15 words. Specific cue, position, or number.\n- stat: optional 1-3 words (e.g. '7 FT'). Omit field entirely if none."
      : "";

  const prompt = `Fix this one slide in a carousel about "${topic}".

CURRENT SLIDE:
${JSON.stringify(currentSlide, null, 2)}

USER'S INSTRUCTION: "${instruction}"

Apply the instruction precisely. Keep the same "type" field value. Rules:
${typeRules}

Return ONLY valid JSON for this single slide — same shape as the input, no extra fields, no markdown.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 512,
      system:
        "You fix individual slides in Instagram carousels. Return only valid JSON for the single slide — no markdown, no code fences, no commentary.",
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return NextResponse.json({ error: `Claude ${res.status}: ${text.slice(0, 200)}` }, { status: 502 });
  }

  const data = await res.json();
  const rawText = (data?.content?.[0]?.text as string) ?? "";
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return NextResponse.json({ error: "No JSON in response", raw: rawText.slice(0, 200) }, { status: 500 });
  }

  let slide: Slide;
  try {
    slide = JSON.parse(jsonMatch[0]);
  } catch {
    return NextResponse.json({ error: "Invalid JSON from Claude" }, { status: 500 });
  }

  // Strip em dashes
  const strip = (s: string) => s.replace(/\s*—\s*/g, ", ").replace(/,\s*,/g, ",");
  if (slide.type === "hook") slide = { ...slide, title: strip(slide.title), subtitle: strip(slide.subtitle) };
  if (slide.type === "tip") slide = { ...slide, title: strip(slide.title), body: strip(slide.body) };

  return NextResponse.json({ slide });
}
