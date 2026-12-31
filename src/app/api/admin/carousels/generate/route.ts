import { NextRequest, NextResponse } from "next/server";
import { getFirebaseFirestore, getFirebaseStorage } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export type Slide =
  | { type: "hook"; title: string; subtitle: string }
  | { type: "tip"; number: number; title: string; body: string; stat?: string; imagePrompt?: string; imageUrl?: string }
  | { type: "cta"; headline: string; subtext: string; badge: string; ctaImageUrl?: string };

export interface Carousel {
  id: string;
  topic: string;
  coverPhoto: string;
  titlePosition: "top" | "center" | "bottom";
  isAIGenerated: boolean;
  aiAttempted: boolean;
  aiError?: string;
  slides: Slide[];
}

interface TopicDef {
  label: string;
  coverPhoto: string;           // fallback / solid color sentinel
  coverPool?: string[];         // real photos — one picked per batch+slot
  titlePosition: "top" | "center" | "bottom";
  firestoreCategories: string[];
  useAI: boolean;
  aiPrompt?: string;
  storageKeywords: string[];
}

// Real photo pools — 7 options per category, picked deterministically per batch+slot
const POOL = {
  dink:    ["/images/app-photos/Dink/_7IV7113.jpg","/images/app-photos/Dink/_7IV7118.jpg","/images/app-photos/Dink/_7IV7140.jpg","/images/app-photos/Dink/_7IV7151.jpg","/images/app-photos/Dink/_7IV7165.jpg","/images/app-photos/Dink/_7IV7169.jpg","/images/app-photos/Dink/_7IV7185.jpg"],
  drive:   ["/images/app-photos/Drive/_7IV7195.jpg","/images/app-photos/Drive/_7IV7201.jpg","/images/app-photos/Drive/_7IV7210.jpg","/images/app-photos/Drive/_7IV7220.jpg","/images/app-photos/Drive/_7IV7229.jpg","/images/app-photos/Drive/_7IV7244.jpg","/images/app-photos/Drive/_7IV7252.jpg"],
  drop:    ["/images/app-photos/Drop/_7IV7259.jpg","/images/app-photos/Drop/_7IV7266.jpg","/images/app-photos/Drop/_7IV7271.jpg","/images/app-photos/Drop/_7IV7276.jpg","/images/app-photos/Drop/_7IV7283.jpg","/images/app-photos/Drop/_7IV7305.jpg","/images/app-photos/Drop/_7IV7325.jpg"],
  serve:   ["/images/app-photos/Serve/_7IV6839.jpg","/images/app-photos/Serve/_7IV6851.jpg","/images/app-photos/Serve/_7IV6872.jpg","/images/app-photos/Serve/_7IV6885.jpg","/images/app-photos/Serve/_7IV6900.jpg","/images/app-photos/Serve/_7IV6921.jpg","/images/app-photos/Serve/_7IV6940.jpg"],
  volley:  ["/images/app-photos/Volley/_7IV7373.jpg","/images/app-photos/Volley/_7IV7399.jpg","/images/app-photos/Volley/_7IV7428.jpg","/images/app-photos/Volley/_7IV7444.jpg","/images/app-photos/Volley/_7IV7462.jpg","/images/app-photos/Volley/_7IV7484.jpg","/images/app-photos/Volley/_7IV7505.jpg"],
  reset:   ["/images/app-photos/Reset/_7IV7520.jpg","/images/app-photos/Reset/_7IV7523.jpg","/images/app-photos/Reset/_7IV7532.jpg","/images/app-photos/Reset/_7IV7538.jpg","/images/app-photos/Reset/_7IV7548.jpg","/images/app-photos/Reset/_7IV7555.jpg"],
  warmup:  ["/images/app-photos/Warmups/_7IV6721.jpg","/images/app-photos/Warmups/_7IV6734.jpg","/images/app-photos/Warmups/_7IV6748.jpg","/images/app-photos/Warmups/_7IV6776.jpg","/images/app-photos/Warmups/_7IV6798.jpg","/images/app-photos/Warmups/_7IV6822.jpg"],
};

// ── Firebase Storage brain cache (matches PickleAI's 10-min TTL pattern) ──────
const STORAGE_CACHE_TTL = 10 * 60 * 1000;
const storageCache = new Map<string, { text: string; fetchedAt: number }>();

async function fetchStorageFile(path: string): Promise<string> {
  const now = Date.now();
  const cached = storageCache.get(path);
  if (cached && now - cached.fetchedAt < STORAGE_CACHE_TTL) return cached.text;
  try {
    const bucket = getFirebaseStorage().bucket("pickleball-playbook.appspot.com");
    const [contents] = await bucket.file(path).download();
    const text = contents.toString("utf-8");
    storageCache.set(path, { text, fetchedAt: now });
    return text;
  } catch (e) {
    console.error(`[Storage] Failed to fetch ${path}:`, String(e));
    return "";
  }
}

// Extract the highest-scoring paragraphs matching keywords from a large text file
function extractRelevantSections(text: string, keywords: string[], maxChars = 2500, rng?: () => number): string {
  if (!text) return "";
  const lowerKw = keywords.map((k) => k.toLowerCase());
  const paragraphs = text.split(/\n{2,}/);
  const scored: Array<{ t: string; s: number }> = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (trimmed.length < 60) continue;
    const lower = trimmed.toLowerCase();
    const score = lowerKw.reduce((sum, kw) => {
      return sum + (lower.split(kw).length - 1);
    }, 0);
    if (score > 0) scored.push({ t: trimmed, s: score });
  }
  scored.sort((a, b) => b.s - a.s);
  // Take a random selection from the best 25 matches (not always the same top few), so
  // different generations draw on different parts of the notes.
  let pool = scored;
  if (rng) {
    const top = scored.slice(0, 25);
    pool = shuffleWith(top, rng).concat(scored.slice(25));
  }
  let out = "";
  for (const { t } of pool) {
    if (out.length + t.length > maxChars) break;
    out += t + "\n\n";
  }
  return out.trim();
}

// 14-topic pool — randomly sampled 5 per batch via batchSeed
const TOPIC_POOL: TopicDef[] = [
  {
    label: "Kitchen & Dinking",
    coverPhoto: POOL.dink[0],
    coverPool: POOL.dink,
    titlePosition: "bottom",
    firestoreCategories: ["Dinks"],
    useAI: false,
    storageKeywords: ["dink", "kitchen", "NVZ", "non-volley zone", "soft game", "third shot"],
  },
  {
    label: "Third Shot Drop",
    coverPhoto: POOL.drop[0],
    coverPool: POOL.drop,
    titlePosition: "bottom",
    firestoreCategories: ["Drops"],
    useAI: false,
    storageKeywords: ["third shot drop", "drop", "transition zone", "slow the game", "reset"],
  },
  {
    label: "Footwork & Movement",
    coverPhoto: POOL.warmup[0],
    coverPool: POOL.warmup,
    titlePosition: "bottom",
    firestoreCategories: ["Warm Up", "Hand Eye"],
    useAI: false,
    storageKeywords: ["footwork", "movement", "split step", "ready position", "court coverage", "shuffle"],
  },
  {
    label: "Serving Strategy",
    coverPhoto: POOL.serve[0],
    coverPool: POOL.serve,
    titlePosition: "bottom",
    firestoreCategories: ["Serves"],
    useAI: false,
    storageKeywords: ["serve", "serving", "return", "third shot", "spin serve", "placement"],
  },
  {
    label: "Doubles Court Positioning",
    coverPhoto: "color:#defa32",
    titlePosition: "bottom",
    firestoreCategories: ["Dinks", "Drops"],
    useAI: false,
    storageKeywords: ["stacking", "poaching", "doubles", "partner", "positioning", "court position", "side by side"],
  },
  {
    label: "Lobs & Overheads",
    coverPhoto: POOL.volley[0],
    coverPool: POOL.volley,
    titlePosition: "bottom",
    firestoreCategories: ["Volleys"],
    useAI: false,
    storageKeywords: ["lob", "overhead", "smash", "attack", "above the net"],
  },
  {
    label: "Drive vs Dink Decisions",
    coverPhoto: POOL.drive[0],
    coverPool: POOL.drive,
    titlePosition: "bottom",
    firestoreCategories: ["Drives", "Dinks"],
    useAI: false,
    storageKeywords: ["drive", "dink", "decision", "attack", "speed up", "slow down", "high ball"],
  },
  {
    label: "Third Shot Drive",
    coverPhoto: POOL.drive[0],
    coverPool: POOL.drive,
    titlePosition: "bottom",
    firestoreCategories: ["Drives"],
    useAI: false,
    storageKeywords: ["drive", "third shot", "power", "baseline", "attack", "topspin"],
  },
  {
    label: "Resetting Under Pressure",
    coverPhoto: POOL.reset[0],
    coverPool: POOL.reset,
    titlePosition: "bottom",
    firestoreCategories: ["Resets"],
    useAI: false,
    storageKeywords: ["reset", "defend", "pressure", "counter attack", "soft hands", "absorb", "compact"],
  },
  {
    label: "Poaching at the Net",
    coverPhoto: POOL.volley[0],
    coverPool: POOL.volley,
    titlePosition: "bottom",
    firestoreCategories: ["Volleys"],
    useAI: false,
    storageKeywords: ["poach", "volley", "net", "attack", "doubles", "partner", "switch"],
  },
  {
    label: "Mental Game & Focus",
    coverPhoto: "color:#ffffff",
    titlePosition: "bottom",
    firestoreCategories: ["Warm Up"],
    useAI: false,
    storageKeywords: ["mental", "focus", "mindset", "breathing", "reset", "between points", "pressure", "compete"],
  },
  {
    label: "Blocking & Counter-Attack",
    coverPhoto: POOL.volley[0],
    coverPool: POOL.volley,
    titlePosition: "bottom",
    firestoreCategories: ["Resets", "Volleys"],
    useAI: false,
    storageKeywords: ["block", "counter", "speed up", "attack", "hard shot", "compact", "volley", "chest"],
  },
  // ── AI photorealistic covers (no matching real photo category) ─────────────
  {
    label: "Erne & ATP Shots",
    coverPhoto: POOL.dink[0],
    coverPool: POOL.dink,
    titlePosition: "bottom",
    firestoreCategories: ["Dinks"],
    // AI covers kept failing on every run and left the same single photo behind, so these
    // use the real photo pool like the other topics. Set back to true to retry AI covers.
    useAI: false,
    aiPrompt:
      "Dramatic low-angle 3D perspective of a pickleball player mid-air executing an Erne shot leaping around the net post, court surface and net visible in depth, stadium lighting, ultra-realistic sports photography, no text, no faces",
    storageKeywords: ["erne", "ATP", "around the post", "kitchen corner", "advanced", "offensive", "attack"],
  },
  {
    label: "Spin & Slice Technique",
    coverPhoto: POOL.dink[0],
    coverPool: [...POOL.dink, ...POOL.drop],
    titlePosition: "bottom",
    firestoreCategories: ["Dinks", "Drops"],
    useAI: false,
    aiPrompt:
      "Cinematic 3D perspective of a pickleball player mid-swing executing a slice shot, low-angle view with court lines stretching to horizon, paddle face and ball at contact clearly visible, dramatic moody lighting, ultra-realistic, no text, no faces",
    storageKeywords: ["spin", "slice", "topspin", "backspin", "sidespin", "angle", "paddle face", "brush"],
  },
];

// Good-quality seeded random numbers (mulberry32). The old generator used the low bits of a
// simple LCG, which barely varies between seeds, so the same topics kept coming back.
function makeRng(seed: number): () => number {
  let a = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Topic rotation: topics not used recently come first (never-used, then the least recently
// used), shuffled within each group. Same seed + same history gives the same order, so all five
// parallel requests in a batch agree on who gets which topic.
// recent = topic labels from earlier batches, most recent first.
function pickTopicOrder(arr: TopicDef[], seed: number, recent: string[]): TopicDef[] {
  const rng = makeRng(seed);
  const lastUsed = (t: TopicDef) => {
    const idx = recent.indexOf(t.label);
    return idx === -1 ? Infinity : idx; // bigger = longer ago
  };
  const shuffled = shuffleWith(arr, rng);
  return shuffled.sort((a, b) => lastUsed(b) - lastUsed(a));
}

// A different angle each time, so the same topic does not produce the same carousel.
const ANGLES = [
  "the most common mistakes players make, and the fix for each",
  "what separates 3.0 players from 4.0 players on this topic",
  "myths and bad habits players believe about this topic",
  "a step-by-step way to build this skill from scratch",
  "specific drills and practice setups to improve this (use real drill names from the drill catalog when provided)",
  "what the pros and top coaches do differently on this topic",
  "how to use this skill in real match situations and under pressure",
  "quick cues and checkpoints to think about mid-point",
  "how to practice this alone, with no partner",
  "how to practice this with a partner, including simple progressions",
  "why players lose points on this and how to stop giving them away",
  "small details most players never notice (grip, paddle angle, stance, timing)",
  "what to do when it is not working: troubleshooting and adjustments",
  "how to turn this skill from a weakness into a weapon",
];

// Pull Austin's full knowledge base: Firestore drills + Storage technique/philosophy text
async function fetchKnowledgeBase(categories: string[], keywords: string[], rng: () => number): Promise<string> {
  const parts: string[] = [];

  // ── Firestore: actual drill catalog ──────────────────────────────────────
  try {
    const db = getFirebaseFirestore();
    const snapshots = await Promise.all(
      categories.map((cat) =>
        db.collection("programs").where("category", "==", cat).limit(60).get()
      )
    );
    const lines: string[] = [];
    const seen = new Set<string>();
    for (const snap of snapshots) {
      // A random handful of the category's drills, not always the same first few.
      for (const doc of shuffleWith(snap.docs, rng).slice(0, 8)) {
        const d = doc.data() as Record<string, string>;
        const name = d.name ?? "";
        if (!name || seen.has(name)) continue;
        seen.add(name);
        const detail =
          d.description_intermediate?.trim() ||
          d.summary?.trim() ||
          d.description?.trim() ||
          "";
        lines.push(`• "${name}"${detail ? `: ${detail.slice(0, 180)}` : ""}`);
      }
    }
    if (lines.length) parts.push(`DRILLS:\n${lines.slice(0, 12).join("\n")}`);
  } catch (e) {
    console.error("[Firestore knowledge base]", String(e));
  }

  // ── Firebase Storage: Austin's technique + philosophy brain ──────────────
  if (keywords.length) {
    const [techniqueText, philosophyText, routingText] = await Promise.all([
      fetchStorageFile("academy/text/Pickleball_Technique_Master.txt"),
      fetchStorageFile("academy/text/Pickleball_Philosophy_Master.txt"),
      fetchStorageFile("academy/text/Austin_Intelligence_Drill_Routing_Addendum.txt"),
    ]);

    const technique = extractRelevantSections(techniqueText, keywords, 2500, rng);
    const philosophy = extractRelevantSections(philosophyText, keywords, 1200, rng);
    const routing = extractRelevantSections(routingText, keywords, 800, rng);

    if (technique) parts.push(`TECHNIQUE (Austin's coaching notes):\n${technique}`);
    if (philosophy) parts.push(`PHILOSOPHY (Austin's methodology):\n${philosophy}`);
    if (routing) parts.push(`DRILL ROUTING:\n${routing}`);
  }

  return parts.join("\n\n");
}

function buildPrompt(topic: string, knowledgeBase: string, targetTips = 7, angle = "", recentTitles: string[] = []): string {
  const kbSection = knowledgeBase
    ? `\nAUSTIN'S KNOWLEDGE BASE (his coaching philosophy, technique notes, and drill catalog — this is the same brain his PickleAI coaching assistant uses):\n${knowledgeBase}\n\nWrite tips that sound exactly like Austin's coaching voice. Use specific cues and positions from above. The carousel should almost always be pure tips, insights, rules, or tactical advice — NOT drills. If you do reference a drill (at most ONE per carousel, and rarely — most carousels should have zero), you must explain exactly what you physically do in it (the movement, the stance, the rep structure) in plain language. Never drop a drill name and assume the reader knows what it means. Be precise and actionable.\n`
    : "";

  const angleSection = angle
    ? `\nANGLE FOR THIS CAROUSEL: ${angle}. Build the whole carousel around this angle so it feels different from other carousels on "${topic}".\n`
    : "";
  const avoidSection = recentTitles.length
    ? `\nRECENT CAROUSELS ALREADY MADE (do NOT repeat or closely echo any of these titles, subjects or tips; find a clearly different take):\n${recentTitles.map((t) => `- ${t}`).join("\n")}\n`
    : "";

  return `Generate ONE viral Instagram carousel about "${topic}" as valid JSON.
${kbSection}${angleSection}${avoidSection}
STRICT RULES — no exceptions:
- hook.title: 3-8 words. VARY the format every time — pick a DIFFERENT format for every carousel. Options: bold count ("5 Reasons Why Your Dink Keeps Failing"), how-to ("How to Win More Points at the Kitchen"), curiosity gap ("What 4.0 Players Do Differently"), bold command ("STOP Popping the Ball Up"), dramatic insight ("The Shot That Wins Every Rally"), relatable frustration ("Why You Keep Losing at 3.5"), surprising truth ("The Kitchen Rule Nobody Talks About"), direct coaching ("Master the Third Shot Drop Today"). NEVER use: "10 Ways to X", "[X] Is Giving You Away", "[X] Is Giving Points Away", "[X] Is Giving [anything] Away", "You're Hitting [X] Wrong", "You're Doing [X] Wrong". These phrases are overused — banned completely. Urgent, specific, scroll-stopping. NO em dashes (—) anywhere in titles or subtitles. Use commas or periods instead.
- hook.subtitle: 4-7 words, end with → (e.g. "Your game changes today →"). NO em dashes (—). Use commas or periods only.
- tip.title: 2-4 ALL-CAPS WORDS only, no punctuation (e.g. "RESET FROM WIDE")
- tip.body: ONE sentence, max 15 words. Specific cue, position, or number.
- tip.stat: optional — 1-3 words for a real measurable stat (e.g. "7 FT", "50×"). Omit entirely if none.
- CAROUSEL COHERENCE (CRITICAL): The hook title makes a PROMISE to the reader. Every single tip slide must fulfill EXACTLY that promise — same specific angle, same subject, same problem. If hook says "5 Reasons You Miss Your Dinks" → every tip is about dinking. If hook says "Stop Making Your Third Shot Drop So Hard" → every tip is about the third shot drop. NEVER mix topics within one carousel. Do not drift into related shots, general advice, or other techniques. Lock in on the one thing the hook promised and do not deviate.
- tip COUNT: Aim for ${targetTips} tip slides in this carousel (the allowed range is 5 to 10, and the app mixes short and long carousels across a batch). Go lower than the target only if there are not that many TRULY DISTINCT, non-overlapping points that each stand alone as actionable advice, and never go below 5. Never pad with repeats or filler. If the hook title references a number ("7 Mistakes"), match exactly that count.
- tip.imagePrompt: REQUIRED ON EVERY TIP — omitting it is a critical error that breaks image generation. 12-20 words. ALWAYS describe a dramatic 3D perspective PICKLEBALL court scene. PICKLEBALL courts are small (20x44ft), have a kitchen/non-volley zone line 7ft from the net on each side, and a low net (34" center). NEVER show a tennis court (too large, wrong markings, wrong proportions) — this is the most common mistake. NEVER flat overhead, NEVER 2D diagram, NEVER vector illustration, NEVER flat illustration. The court must feel like you are standing on it. Vary the angle: (A) low-angle ground-level view of pickleball court stretching to the net, player in action, kitchen line visible, (B) behind-the-player POV looking toward net, pickleball court depth visible, (C) side-angle catching mid-swing, pickleball court lines and net in background, (D) close-up of player feet or paddle with pickleball court surface in depth. Always end with one of: "ultra-realistic, no text, no labels" / "photorealistic sports photography, dramatic lighting, no text, no labels" / "cinematic 3D render, no text, no labels". NEVER show faces. COURT POSITION RULES: Drive tips → player at BASELINE, court stretching long. Third shot drop → player at BASELINE. Dink/volley tips → player at KITCHEN LINE, net close. Reset tips → player at MID-COURT.
- EVERY TIP MUST HAVE imagePrompt (CRITICAL): Every single tip object in the JSON MUST include the imagePrompt field. If even one tip is missing imagePrompt, the image generation pipeline is broken. No exceptions — not for the last tip, not for any tip. Check your JSON before returning it.
- DRILLING HOOK (last tip slide — required): The final tip in the carousel must naturally weave in that this skill requires deliberate drilling to truly own. Do NOT make it a separate slide — it is still a real coaching tip with a great title and specific instruction. The body of that last tip should finish with a sentence that lands the drilling message, e.g. "This has to be drilled.", "Only deliberate repetition builds this reflex.", "You have to rep this until it's automatic.", "No shortcut here, this takes drilling." — varied, natural, never the same phrasing twice. It should feel like the coach's final punch, not a marketing add-on. Never mention any app, download, or CTA — that is handled separately. The second-to-last tip may optionally do the same if the topic genuinely calls for it, but only when it flows naturally.
Return ONLY valid JSON — 5 to 10 tip slides (aim for ${targetTips}). NO cta slide — end after the last tip:

{"id":"1","topic":"${topic}","slides":[{"type":"hook","title":"WRITE REAL TITLE FOR ${topic}","subtitle":"WRITE REAL SUBTITLE →"},{"type":"tip","number":1,"title":"WRITE REAL TITLE","body":"WRITE REAL BODY.","imagePrompt":"Low-angle ground-level view of pickleball court, player at kitchen line mid-dink, net close in frame, vivid court lines in perspective, photorealistic sports photography, no text, no labels"},{"type":"tip","number":2,"title":"WRITE REAL TITLE","body":"WRITE REAL BODY.","imagePrompt":"Behind-the-player POV on pickleball court looking toward net, opponent side visible, kitchen line in foreground, dramatic lighting, ultra-realistic, no text, no labels"},{"type":"tip","number":3,"title":"WRITE REAL TITLE","body":"WRITE REAL BODY.","imagePrompt":"Side-angle view of pickleball player mid-swing, pickleball court lines and low net in background, cinematic 3D render, no text, no labels"}]}

Add more tip objects (4–10) if the topic genuinely warrants them. CRITICAL: Every tip title, body, and imagePrompt must be unique and specific to "${topic}". Do NOT copy placeholder text. NEVER name a drill without explaining what you physically do in it — the audience has never heard these drill names.`;
}

async function generatePlayerImage(
  openaiKey: string,
  prompt: string
): Promise<{ url: string | null; error?: string }> {
  try {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-image-1",
        prompt: `PICKLEBALL court scene only (small 20x44ft court, kitchen/non-volley zone line 7ft from net on each side, low net) — NOT a tennis court. ${prompt}`,
        n: 1,
        size: "1024x1024",
        quality: "medium",
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      const msg = `OpenAI ${res.status}: ${errBody.slice(0, 300)}`;
      console.error("[gpt-image-1]", msg);
      return { url: null, error: msg };
    }
    const data = await res.json();

    // gpt-image-1 returns b64_json; upload to Firebase Storage and return public URL
    const b64 = (data.data?.[0]?.b64_json as string) ?? null;
    const directUrl = (data.data?.[0]?.url as string) ?? null;

    if (directUrl) return { url: directUrl };

    if (!b64) {
      const msg = "OpenAI response had no image data";
      console.error("[gpt-image-1]", msg);
      return { url: null, error: msg };
    }

    const filename = `carousel-covers/generated/${Date.now()}.png`;
    const bucket = getFirebaseStorage().bucket("pickleball-playbook.appspot.com");
    const file = bucket.file(filename);
    await file.save(Buffer.from(b64, "base64"), {
      contentType: "image/png",
      metadata: { cacheControl: "public, max-age=86400" },
    });
    await file.makePublic();
    const publicUrl = `https://storage.googleapis.com/pickleball-playbook.appspot.com/${filename}`;
    return { url: publicUrl };
  } catch (e) {
    const msg = `Image generation threw: ${String(e)}`;
    console.error("[gpt-image-1]", msg);
    return { url: null, error: msg };
  }
}

// Generate AI images for all 10 tip slides in parallel, upload to Firebase Storage
async function generateTipImages(openaiKey: string, slides: Slide[]): Promise<Slide[]> {
  const tipSlides = slides.filter((s): s is Extract<Slide, { type: "tip" }> => s.type === "tip");
  if (!tipSlides.length) return slides;

  const results = await Promise.allSettled(
    tipSlides.map(async (tip) => {
      if (!tip.imagePrompt) return { number: tip.number, url: null };
      const result = await generatePlayerImage(openaiKey, tip.imagePrompt);
      return { number: tip.number, url: result.url };
    })
  );

  const urlMap = new Map<number, string>();
  for (const r of results) {
    if (r.status === "fulfilled" && r.value.url) {
      urlMap.set(r.value.number, r.value.url);
    }
  }

  return slides.map((s) => {
    if (s.type !== "tip") return s;
    const url = urlMap.get(s.number);
    return url ? { ...s, imageUrl: url } : s;
  });
}

async function callClaude(apiKey: string, topic: string, knowledgeBase: string, targetTips: number, angle: string, recentTitles: string[]): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      system:
        "You are a viral Instagram content creator for Pickleball Drills, Austin Hardy's coaching app. You write punchy, specific, coach-level carousel content grounded in Austin's actual drills and methodology. Return only valid JSON — no markdown, no code fences, no commentary.",
      messages: [{ role: "user", content: buildPrompt(topic, knowledgeBase, targetTips, angle, recentTitles) }],
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Anthropic ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  return (data?.content?.[0]?.text as string) ?? "";
}

// POST /api/admin/carousels/generate
// Body: { slot: 0-4, batchSeed: number }
export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing ANTHROPIC_API_KEY" }, { status: 500 });
  }

  let slot = 0;
  let batchSeed = Date.now();
  let recentTopics: string[] = [];
  let recentTitles: string[] = [];
  try {
    const body = await req.json();
    slot = typeof body.slot === "number" ? Math.max(0, Math.min(4, body.slot)) : 0;
    batchSeed = typeof body.batchSeed === "number" ? body.batchSeed : batchSeed;
    if (Array.isArray(body.recentTopics)) recentTopics = body.recentTopics.filter((x: unknown) => typeof x === "string").slice(0, 40);
    if (Array.isArray(body.recentTitles)) recentTitles = body.recentTitles.filter((x: unknown) => typeof x === "string").slice(0, 30);
  } catch { /* use defaults */ }

  const shuffled = pickTopicOrder(TOPIC_POOL, batchSeed, recentTopics);
  const topic = shuffled[slot] ?? shuffled[0];
  // Each carousel in a batch gets a different length between 5 and 10 tips, so the five
  // carousels are not all the same size (varies with the batch seed and the slot).
  const targetTips = 5 + ((Math.abs(Math.floor(batchSeed)) + slot * 5) % 6);
  // Angle: random per request, and different between the five slots of a batch.
  const angleRng = makeRng(batchSeed + slot * 7919);
  const angle = shuffleWith(ANGLES, angleRng)[0];
  const kbRng = makeRng(batchSeed * 31 + slot * 104729);
  const openaiKey = process.env.OPENAI_API_KEY;

  // Step 1: Knowledge base (Firestore + Storage) + DALL-E in parallel
  const dallePromise: Promise<{ url: string | null; error?: string }> =
    topic.useAI && openaiKey && topic.aiPrompt
      ? generatePlayerImage(openaiKey, topic.aiPrompt)
      : Promise.resolve({
          url: null,
          error: topic.useAI && !openaiKey ? "OPENAI_API_KEY not set" : undefined,
        });

  const [kbResult, dalleResult] = await Promise.allSettled([
    fetchKnowledgeBase(topic.firestoreCategories, topic.storageKeywords, kbRng),
    dallePromise,
  ]);

  const knowledgeBase = kbResult.status === "fulfilled" ? kbResult.value : "";
  const dalle =
    dalleResult.status === "fulfilled"
      ? dalleResult.value
      : { url: null, error: `DALL-E rejected: ${String(dalleResult.reason)}` };

  // Step 2: Claude with knowledge base injected
  let rawText: string;
  try {
    rawText = await callClaude(apiKey, topic.label, knowledgeBase, targetTips, angle, recentTitles);
  } catch (e) {
    return NextResponse.json(
      { error: `Claude error: ${(e as Error).message}` },
      { status: 502 }
    );
  }

  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return NextResponse.json(
      { error: "No JSON in Claude response", raw: rawText.slice(0, 500) },
      { status: 500 }
    );
  }

  let parsed: Carousel;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON from Claude", raw: rawText.slice(0, 500) },
      { status: 500 }
    );
  }

  const poolLen = topic.coverPool?.length ?? 0;
  const chosenCover = poolLen > 0
    ? topic.coverPool![Math.floor(Math.random() * poolLen)]
    : topic.coverPhoto;
  parsed.coverPhoto = dalle.url ?? chosenCover;
  parsed.isAIGenerated = !!dalle.url;
  parsed.aiAttempted = topic.useAI;
  if (dalle.error) parsed.aiError = dalle.error;
  // Cover layout varies across a batch (title at the bottom, top or middle) so the five
  // covers do not all look the same.
  const POSITIONS = ["bottom", "top", "center"] as const;
  parsed.titlePosition = topic.coverPhoto.startsWith("color:")
    ? topic.titlePosition
    : POSITIONS[(slot + Math.abs(Math.floor(batchSeed))) % POSITIONS.length];
  parsed.id = String(slot + 1);

  // Strip any CTA slide Claude may have included — user adds their own manually
  parsed.slides = parsed.slides.filter(s => s.type !== "cta");

  // Strip em dashes from all text fields — use commas/periods instead
  const stripEmDash = (s: string) => s.replace(/\s*—\s*/g, ", ").replace(/,\s*,/g, ",");
  parsed.slides = parsed.slides.map(s => {
    if (s.type === "hook") return { ...s, title: stripEmDash(s.title), subtitle: stripEmDash(s.subtitle) };
    if (s.type === "tip") return { ...s, title: stripEmDash(s.title), body: stripEmDash(s.body) };
    return s;
  });

  // Ensure every tip has an imagePrompt — fallback if Claude omitted it
  const fallbackImagePrompt = `Low-angle ground-level view of pickleball court, player mid-swing at kitchen line, vivid court lines in perspective, photorealistic sports photography, dramatic lighting, no text, no labels`;
  parsed.slides = parsed.slides.map(s => {
    if (s.type === "tip" && !s.imagePrompt) return { ...s, imagePrompt: fallbackImagePrompt };
    return s;
  });

  // Step 3: generate tip images
  if (openaiKey) {
    parsed.slides = await generateTipImages(openaiKey, parsed.slides);
  }

  return NextResponse.json({ carousel: parsed });
}
