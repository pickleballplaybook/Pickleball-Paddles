import { NextRequest, NextResponse } from "next/server";
import { getPaddleBySlug } from "@/data/paddles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

export type ComparisonSlide =
  | { type: "comp-cover"; imageUrlA: string; imageUrlB: string; imageUrlC?: string; paddleNameA: string; paddleNameB: string; paddleNameC?: string; brandA: string; brandB: string; brandC?: string; tagline: string }
  | { type: "comp-specs"; paddleNameA: string; paddleNameB: string; paddleNameC?: string; imageUrlA?: string; imageUrlB?: string; imageUrlC?: string; specs: { label: string; valueA: string; valueB: string; valueC?: string }[]; balancePtA?: number; balancePtB?: number; balancePtC?: number; paddleLengthA?: string; paddleLengthB?: string; paddleLengthC?: string }
  | { type: "comp-feel"; paddleNameA: string; paddleNameB: string; paddleNameC?: string; feelXA: number; feelYA: number; feelLabelA: string; feelXB: number; feelYB: number; feelLabelB: string; feelXC?: number; feelYC?: number; feelLabelC?: string }
  | { type: "comp-difference"; category: string; headline: string; subtext?: string; winner: "A" | "B" | "C" | "tie"; paddleNameA: string; paddleNameB: string; paddleNameC?: string; imageUrl: string }
  | { type: "comp-verdict"; paddleNameA: string; paddleNameB: string; paddleNameC?: string; brandA: string; brandB: string; brandC?: string; aForWho: string; bForWho: string; cForWho?: string; imageUrlA: string; imageUrlB: string; imageUrlC?: string }
  | { type: "comp-discount"; paddleNameA: string; paddleNameB: string; paddleNameC?: string; brandA: string; brandB: string; brandC?: string; discountA?: string; discountB?: string; discountC?: string; imageUrlA?: string; imageUrlB?: string; imageUrlC?: string }
  | { type: "comp-youtube"; youtubeUrl: string; headline: string; subtext: string }

export interface ComparisonCarousel {
  id: string;
  paddleNameA: string;
  paddleNameB: string;
  paddleNameC?: string;
  brandA: string;
  brandB: string;
  brandC?: string;
  youtubeUrl?: string;
  coverLabel: string;
  allImagesA: string[];
  allImagesB: string[];
  allImagesC?: string[];
  slides: ComparisonSlide[];
  paletteA?: { bg: string; accent: string };
  paletteB?: { bg: string; accent: string };
  paletteC?: { bg: string; accent: string };
}

// ── Image helpers (mirrors generate-paddle route) ─────────────────────────────

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

function extractProductUrl(discountLink: string): string | null {
  try {
    const u = new URL(discountLink);
    const host = `${u.protocol}//${u.host}`;
    const redirect = u.searchParams.get("redirect");
    if (redirect) {
      const decoded = decodeURIComponent(redirect).split("?")[0];
      if (decoded.includes("/products/") || decoded.includes("/collections/")) return `${host}${decoded}`;
    }
    if (u.pathname.includes("/products/")) return `${host}${u.pathname}`;
    return null;
  } catch { return null; }
}

async function scrapeImages(pageUrl: string): Promise<string[]> {
  try {
    const res = await fetch(pageUrl, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return [];
    const html = await res.text();
    const urls = new Set<string>();
    const imgRe = /<img[^>]+src=["']([^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = imgRe.exec(html)) !== null) {
      const src = m[1];
      if (/\.(jpg|jpeg|png|webp)/i.test(src) && !/icon|logo|avatar|sprite|pixel|badge|flag/i.test(src)) {
        try { urls.add(new URL(src, pageUrl).href); } catch {}
      }
    }
    const srcsetRe = /srcset=["']([^"']+)["']/gi;
    while ((m = srcsetRe.exec(html)) !== null) {
      for (const part of m[1].split(",")) {
        const u = part.trim().split(/\s+/)[0];
        if (u && /\.(jpg|jpeg|png|webp)/i.test(u)) {
          try { urls.add(new URL(u, pageUrl).href); } catch {}
        }
      }
    }
    return Array.from(urls).filter(u => !/[_-](32|48|64|thumb|icon|sm|xs)\b/i.test(u)).slice(0, 12);
  } catch { return []; }
}

async function findProductImagesOnShopify(origin: string, paddleName: string): Promise<string[]> {
  // Hit Shopify's public products.json — returns every product with images in structured JSON
  try {
    const res = await fetch(`${origin}/products.json?limit=250`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return [];
    const data = await res.json() as { products?: Array<{ title: string; handle: string; images?: Array<{ src: string }> }> };
    if (!data.products?.length) return [];

    // Score each product by how many words from the paddle name appear in the product title
    const words = paddleName.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    let bestProduct: (typeof data.products)[0] | null = null;
    let bestScore = 0;

    for (const product of data.products) {
      const titleLower = product.title.toLowerCase();
      const score = words.filter(w => titleLower.includes(w)).length;
      if (score > bestScore) { bestScore = score; bestProduct = product; }
    }

    // Require at least 60% of meaningful words to match
    const threshold = Math.max(1, Math.ceil(words.length * 0.6));
    if (bestProduct && bestScore >= threshold && bestProduct.images?.length) {
      console.log(`[image-finder] Matched "${bestProduct.title}" (score ${bestScore}/${words.length})`);
      return bestProduct.images.map(img => img.src).filter(Boolean).slice(0, 12);
    }
  } catch (e) { console.warn("[image-finder] products.json failed:", String(e)); }
  return [];
}

async function scrapeDiscountImages(discountLink: string | undefined, paddleName: string): Promise<string[]> {
  if (!discountLink) return [];

  let brandOrigin: string | null = null;
  try { brandOrigin = new URL(discountLink).origin; } catch {}

  // 1. Best approach: search Shopify's products.json for the paddle by name
  if (brandOrigin) {
    const imgs = await findProductImagesOnShopify(brandOrigin, paddleName);
    if (imgs.length) return imgs;
  }

  // 2. Try to extract a direct /products/ URL from the discount link (e.g. ?redirect=/products/...)
  let productUrl = extractProductUrl(discountLink);

  // 3. Follow the redirect to see if it lands on a product page
  if (!productUrl) {
    try {
      const r = await fetch(discountLink, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(8000) });
      if (r.ok) {
        const resolved = r.url.split("?")[0];
        if (resolved.includes("/products/")) productUrl = resolved;
        try { brandOrigin = new URL(resolved).origin; } catch {}
      }
    } catch {}
  }

  // 4. If we landed on a product URL, get images via Shopify .js endpoint
  if (productUrl?.includes("/products/")) {
    const m = productUrl.match(/\/products\/([^/?#]+)/);
    if (m && brandOrigin) {
      try {
        const res = await fetch(`${brandOrigin}/products/${m[1]}.js`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const d = await res.json() as { images?: Array<{ src: string }> };
          const imgs = (d.images ?? []).map(i => i.src).filter(Boolean).slice(0, 12);
          if (imgs.length) return imgs;
        }
      } catch {}
      return scrapeImages(productUrl);
    }
  }

  return [];
}

// ── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Missing ANTHROPIC_API_KEY" }, { status: 500 });

  const body = await req.json() as { paddleUrlA?: string; paddleUrlB?: string; paddleUrlC?: string; transcript?: string; transcriptB?: string; transcriptC?: string };
  const paddleUrlA = body.paddleUrlA?.trim();
  const paddleUrlB = body.paddleUrlB?.trim();
  const paddleUrlC = body.paddleUrlC?.trim() || undefined;
  const manualTranscript = body.transcript?.trim() ?? "";
  const manualTranscriptB = body.transcriptB?.trim() ?? "";
  const manualTranscriptC = body.transcriptC?.trim() ?? "";

  if (!paddleUrlA) return NextResponse.json({ error: "paddleUrlA required" }, { status: 400 });
  if (!paddleUrlB) return NextResponse.json({ error: "paddleUrlB required" }, { status: 400 });

  // Extract slugs
  let slugA = "";
  let slugB = "";
  let slugC = "";
  try {
    const parsedA = new URL(paddleUrlA);
    const partsA = parsedA.pathname.replace(/\/$/, "").split("/");
    slugA = partsA[partsA.length - 1];
  } catch {
    return NextResponse.json({ error: "Invalid paddleUrlA" }, { status: 400 });
  }
  try {
    const parsedB = new URL(paddleUrlB);
    const partsB = parsedB.pathname.replace(/\/$/, "").split("/");
    slugB = partsB[partsB.length - 1];
  } catch {
    return NextResponse.json({ error: "Invalid paddleUrlB" }, { status: 400 });
  }
  if (paddleUrlC) {
    try {
      const parsedC = new URL(paddleUrlC);
      const partsC = parsedC.pathname.replace(/\/$/, "").split("/");
      slugC = partsC[partsC.length - 1];
    } catch {
      return NextResponse.json({ error: "Invalid paddleUrlC" }, { status: 400 });
    }
  }

  if (!slugA) return NextResponse.json({ error: "Could not extract slug from paddleUrlA" }, { status: 400 });
  if (!slugB) return NextResponse.json({ error: "Could not extract slug from paddleUrlB" }, { status: 400 });

  const paddleA = getPaddleBySlug(slugA);
  if (!paddleA) return NextResponse.json({ error: `No paddle found for slug "${slugA}".` }, { status: 404 });

  const paddleB = getPaddleBySlug(slugB);
  if (!paddleB) return NextResponse.json({ error: `No paddle found for slug "${slugB}".` }, { status: 404 });

  const paddleC = slugC ? getPaddleBySlug(slugC) : null;
  if (slugC && !paddleC) return NextResponse.json({ error: `No paddle found for slug "${slugC}".` }, { status: 404 });

  // ── Images ────────────────────────────────────────────────────────────────
  const siteOrigin = `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  const toAbsolute = (path: string) => path.startsWith("http") ? path : `${siteOrigin}${path}`;

  const buildDataImages = (paddle: NonNullable<ReturnType<typeof getPaddleBySlug>>): string[] =>
    [paddle.image, ...(paddle.additionalImages ?? []), ...(paddle.featureImages?.map(f => f.image) ?? []), paddle.edgeImage, paddle.xrayImage]
      .filter((x): x is string => !!x).map(toAbsolute);

  // Scrape product pages in parallel
  const [scrapedA, scrapedB, scrapedC] = await Promise.all([
    scrapeDiscountImages(paddleA.discountLink, paddleA.name),
    scrapeDiscountImages(paddleB.discountLink, paddleB.name),
    paddleC ? scrapeDiscountImages(paddleC.discountLink, paddleC.name) : Promise.resolve([]),
  ]);

  const dedup = (arr: string[]): string[] => arr.filter((v, i, a) => a.indexOf(v) === i);
  const allImagesA = dedup([...buildDataImages(paddleA), ...scrapedA]);
  const allImagesB = dedup([...buildDataImages(paddleB), ...scrapedB]);
  const allImagesC = paddleC ? dedup([...buildDataImages(paddleC), ...scrapedC]) : [];

  if (scrapedA.length) console.log(`[generate-comparison] Scraped ${scrapedA.length} images for paddle A`);
  if (scrapedB.length) console.log(`[generate-comparison] Scraped ${scrapedB.length} images for paddle B`);
  if (scrapedC.length) console.log(`[generate-comparison] Scraped ${scrapedC.length} images for paddle C`);

  // ── YouTube URL ───────────────────────────────────────────────────────────
  const toYoutubeUrl = (p: NonNullable<ReturnType<typeof getPaddleBySlug>>) =>
    p.reviewUrl || (p.manualVideoId ? `https://youtu.be/${p.manualVideoId}` : null);
  const youtubeUrl = toYoutubeUrl(paddleA) || toYoutubeUrl(paddleB) || (paddleC ? toYoutubeUrl(paddleC) : null) || undefined;

  // ── Transcript ────────────────────────────────────────────────────────────
  const transcript = manualTranscript.length > 50
    ? manualTranscript.slice(0, 8000)
    : "";
  const transcriptB = manualTranscriptB.length > 50
    ? manualTranscriptB.slice(0, 4000)
    : "";
  const transcriptC = manualTranscriptC.length > 50
    ? manualTranscriptC.slice(0, 4000)
    : "";

  // ── Spec strings ──────────────────────────────────────────────────────────
  const buildSpecsText = (paddle: NonNullable<ReturnType<typeof getPaddleBySlug>>) => [
    paddle.weight         && `Static Weight: ${paddle.weight}`,
    paddle.swingWeight    && `Swing Weight: ${paddle.swingWeight}`,
    paddle.twistWeight    && `Twist Weight: ${paddle.twistWeight}`,
    paddle.balancePoint   && `Balance Point: ${paddle.balancePoint} cm`,
    paddle.thickness      && `Thickness: ${paddle.thickness}`,
    paddle.shape          && `Shape: ${paddle.shape}`,
    paddle.surface        && `Surface: ${paddle.surface}`,
    paddle.coreType       && `Core: ${paddle.coreType}`,
    paddle.generation     && `Generation: ${paddle.generation}`,
    paddle.manufacturing  && `Manufacturing: ${paddle.manufacturing}`,
    paddle.paddleLength   && `Length: ${paddle.paddleLength}`,
    paddle.paddleWidth    && `Width: ${paddle.paddleWidth}`,
    paddle.handleLength   && `Handle: ${paddle.handleLength}`,
    paddle.spinRpm        && `Lab Spin: ${paddle.spinRpm} RPM`,
    paddle.exitSpeedMph   && `Lab Exit Speed: ${paddle.exitSpeedMph} mph`,
    paddle.resetAbsorption && `Reset Absorption: ${paddle.resetAbsorption}/100`,
    paddle.price          && `Price: ${paddle.price}`,
    paddle.ratings?.power   && `Power Rating: ${paddle.ratings.power}/10`,
    paddle.ratings?.spin    && `Spin Rating: ${paddle.ratings.spin}/10`,
    paddle.ratings?.control && `Control Rating: ${paddle.ratings.control}/10`,
    paddle.ratings?.handSpeed && `Hand Speed Rating: ${paddle.ratings.handSpeed}/10`,
    paddle.overallRating  && `Austin's Score: ${paddle.overallRating}/10`,
  ].filter(Boolean).join("\n");

  const feelQuadrant = (x?: number | null, y?: number | null): string => {
    if (x == null || y == null) return "";
    const xDesc = x > 0.25 ? "hollow" : x < -0.25 ? "dense" : "neutral density";
    const yDesc = y > 0.25 ? "crisp/snappy" : y < -0.25 ? "soft/dwell-y" : "medium response";
    return `${xDesc}, ${yDesc}`;
  };

  const buildEditorial = (paddle: NonNullable<ReturnType<typeof getPaddleBySlug>>) => [
    paddle.verdict      && `Verdict: ${paddle.verdict}`,
    paddle.courtNotes   && `Court Notes: ${paddle.courtNotes?.slice(0, 500)}`,
    paddle.finalVerdict && `Final Thoughts: ${paddle.finalVerdict?.slice(0, 300)}`,
    paddle.buyReasons?.length && `Why to buy:\n${paddle.buyReasons.slice(0, 3).map(r => `- ${r}`).join("\n")}`,
    paddle.skipReason   && `Main trade-off: ${paddle.skipReason}`,
    paddle.feelX != null && paddle.feelY != null && `Feel character (authoritative): ${feelQuadrant(paddle.feelX, paddle.feelY)} (feelX=${paddle.feelX}, feelY=${paddle.feelY}; Dense=-1 to Hollow=+1, Soft=-1 to Crisp=+1)`,
  ].filter(Boolean).join("\n\n");

  const specsA = buildSpecsText(paddleA);
  const specsB = buildSpecsText(paddleB);
  const specsC = paddleC ? buildSpecsText(paddleC) : "";
  const editorialA = buildEditorial(paddleA);
  const editorialB = buildEditorial(paddleB);
  const editorialC = paddleC ? buildEditorial(paddleC) : "";

  const nameA = paddleA.name;
  const nameB = paddleB.name;
  const nameC = paddleC?.name ?? "";
  const brandA = paddleA.brand;
  const brandB = paddleB.brand;
  const brandC = paddleC?.brand ?? "";

  // ── Claude prompt ─────────────────────────────────────────────────────────
  const prompt = `You write premium Instagram carousel copy for pickleball paddle comparison reviews at PlaybookPaddles (@playbookpaddles).

PADDLE A: "${nameA}" by ${brandA}
SPECS A:
${specsA}

EDITORIAL A:
${editorialA}

PADDLE B: "${nameB}" by ${brandB}
SPECS B:
${specsB}

EDITORIAL B:
${editorialB}

${paddleC ? `PADDLE C: "${nameC}" by ${brandC}
SPECS C:
${specsC}

EDITORIAL C:
${editorialC}

` : ""}${transcript.length > 100 ? `COMPARISON REVIEW TRANSCRIPT:\n${transcript}\n\n` : ""}${transcriptB.length > 100 ? `ADDITIONAL TRANSCRIPT:\n${transcriptB}\n\n` : ""}${transcriptC.length > 100 ? `ADDITIONAL TRANSCRIPT C:\n${transcriptC}\n\n` : ""}Return ONLY valid JSON — no markdown, no code fences.

RULES:
- NO em dashes. Use commas or periods.
- FEEL RULES: Any feel descriptor you use MUST match the "Feel character" label for that paddle. If a paddle's feel character says "hollow", NEVER call it dense, solid, or firm. If it says "crisp/snappy", NEVER call it dwell-y or pillowy. Violating this is a critical error.
- coverTagline: 4-6 words. The sharpest comparison hook — what's the core tradeoff? Do NOT invent on-court sensory claims unless the transcript contains them.
- differences: 4-6 slides covering the most meaningful per-category comparisons. Category labels ALL CAPS (e.g. POWER & SPIN, CONTROL, POP & HAND SPEED, FEEL, VALUE, SPIN NUMBERS, THIRD SHOT, RESET GAME). headline: 3-5 ALL CAPS words. subtext: 1 sentence max 10 words. winner: "A", "B"${paddleC ? ', "C"' : ""}, or "tie".
- verdict.aForWho: 1 sentence max 15 words. The specific player profile who should buy Paddle A.
- verdict.bForWho: 1 sentence max 15 words. The specific player profile who should buy Paddle B.
${paddleC ? `- verdict.cForWho: 1 sentence max 15 words. The specific player profile who should buy Paddle C.` : ""}
${transcript.length > 100 ? `- Every differences slide MUST pull from a DIFFERENT moment in the transcript(s). Never repeat the same observation.
- Use Austin's exact vocabulary and phrasing from the transcript(s) — trim for brevity only. NEVER replace his specific words with generic phrases.
- If the transcript doesn't address a category, make a short inference from specs only.` : `- Base copy ONLY on Austin's editorial notes and specs. Never invent on-court observations.`}
${youtubeUrl ? '- youtube: invitation to watch the comparison video.' : ''}

{
  "coverTagline": "WHICH IS WORTH YOUR MONEY",
  "differences": [
    { "category": "POWER & SPIN", "headline": "A CLEARLY WINS", "subtext": "One punchy line max 10 words.", "winner": "A" },
    { "category": "CONTROL", "headline": "CLOSER THAN YOU THINK", "subtext": "One punchy line max 10 words.", "winner": "tie" }
  ],
  "verdict": {
    "aForWho": "Who should buy paddle A, specific player type.",
    "bForWho": "Who should buy paddle B, specific player type."${paddleC ? `,\n    "cForWho": "Who should buy paddle C, specific player type."` : ""}
  }${youtubeUrl ? `,\n  "youtube": { "headline": "WATCH THE FULL COMPARISON", "subtext": "Full breakdown on court, link in bio." }` : ''}
}`;

  // ── Call Claude ───────────────────────────────────────────────────────────
  const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 2800,
      system: "You are a JSON generator for pickleball paddle Instagram carousels. ALWAYS respond with ONLY a valid JSON object. Never explain. Never add text outside the JSON object.",
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!claudeRes.ok) {
    const errText = await claudeRes.text().catch(() => "");
    return NextResponse.json({ error: `Claude ${claudeRes.status}: ${errText.slice(0, 200)}` }, { status: 502 });
  }

  const claudeData = await claudeRes.json();
  const rawText = (claudeData?.content?.[0]?.text as string) ?? "";
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error("[generate-comparison] No JSON in Claude response:", rawText.slice(0, 500));
    return NextResponse.json({ error: "No JSON from Claude", raw: rawText.slice(0, 200) }, { status: 500 });
  }

  let parsed: {
    coverTagline: string;
    differences: Array<{ category: string; headline: string; subtext?: string; winner: "A" | "B" | "C" | "tie" }>;
    verdict: { aForWho: string; bForWho: string; cForWho?: string };
    youtube?: { headline: string; subtext: string };
  };
  try { parsed = JSON.parse(jsonMatch[0]); }
  catch { return NextResponse.json({ error: "Invalid JSON from Claude" }, { status: 500 }); }

  const strip = (s: string) => (s ?? "").replace(/\s*—\s*/g, ", ").replace(/,\s*,/g, ",");

  // ── Build slides ──────────────────────────────────────────────────────────
  const slides: ComparisonSlide[] = [];

  // comp-cover
  slides.push({
    type: "comp-cover",
    imageUrlA: allImagesA[0] ?? "",
    imageUrlB: allImagesB[0] ?? "",
    ...(paddleC ? { imageUrlC: allImagesC[0] ?? "" } : {}),
    paddleNameA: nameA,
    paddleNameB: nameB,
    ...(paddleC ? { paddleNameC: nameC } : {}),
    brandA,
    brandB,
    ...(paddleC ? { brandC } : {}),
    tagline: strip(parsed.coverTagline || ""),
  });

  // comp-specs — include a spec only when at least one paddle has it
  const specPairs: { label: string; getA: () => string | number | undefined; getB: () => string | number | undefined; getC: () => string | number | undefined }[] = [
    { label: "STATIC WT",  getA: () => paddleA.weight,      getB: () => paddleB.weight,      getC: () => paddleC?.weight },
    { label: "SWING WT",   getA: () => paddleA.swingWeight,  getB: () => paddleB.swingWeight,  getC: () => paddleC?.swingWeight },
    { label: "TWIST WT",   getA: () => paddleA.twistWeight,  getB: () => paddleB.twistWeight,  getC: () => paddleC?.twistWeight },
    { label: "THICKNESS",  getA: () => paddleA.thickness,    getB: () => paddleB.thickness,    getC: () => paddleC?.thickness },
  ];
  const specsForSlide = specPairs
    .map(sp => {
      const a = sp.getA();
      const b = sp.getB();
      const c = sp.getC();
      if (!a && !b && !c) return null;
      return { label: sp.label, valueA: a ? String(a) : "—", valueB: b ? String(b) : "—", ...(paddleC ? { valueC: c ? String(c) : "—" } : {}) };
    })
    .filter((x): x is { label: string; valueA: string; valueB: string; valueC?: string } => x !== null);

  if (specsForSlide.length > 0) {
    slides.push({
      type: "comp-specs",
      paddleNameA: nameA,
      paddleNameB: nameB,
      ...(paddleC ? { paddleNameC: nameC } : {}),
      imageUrlA: allImagesA[0] ?? undefined,
      imageUrlB: allImagesB[0] ?? undefined,
      ...(paddleC ? { imageUrlC: allImagesC[0] ?? undefined } : {}),
      specs: specsForSlide,
      balancePtA: paddleA.balancePoint ?? undefined,
      balancePtB: paddleB.balancePoint ?? undefined,
      ...(paddleC ? { balancePtC: paddleC.balancePoint ?? undefined } : {}),
      paddleLengthA: paddleA.paddleLength,
      paddleLengthB: paddleB.paddleLength,
      ...(paddleC ? { paddleLengthC: paddleC.paddleLength } : {}),
    });
  }

  // comp-feel — only if both A and B have feelX/feelY data
  if (
    paddleA.feelX != null && paddleA.feelY != null &&
    paddleB.feelX != null && paddleB.feelY != null
  ) {
    slides.push({
      type: "comp-feel",
      paddleNameA: nameA,
      paddleNameB: nameB,
      ...(paddleC ? { paddleNameC: nameC } : {}),
      feelXA: paddleA.feelX,
      feelYA: paddleA.feelY,
      feelLabelA: paddleA.name,
      feelXB: paddleB.feelX,
      feelYB: paddleB.feelY,
      feelLabelB: paddleB.name,
      ...(paddleC && paddleC.feelX != null && paddleC.feelY != null ? { feelXC: paddleC.feelX, feelYC: paddleC.feelY, feelLabelC: paddleC.name } : {}),
    });
  }

  // comp-difference slides from Claude
  for (const diff of (parsed.differences ?? [])) {
    if (!diff?.headline) continue;
    const imgUrl = diff.winner === "B" ? (allImagesB[0] ?? "") : diff.winner === "C" ? (allImagesC[0] ?? "") : (allImagesA[0] ?? "");
    slides.push({
      type: "comp-difference",
      category: diff.category ?? "COMPARISON",
      headline: strip(diff.headline),
      subtext: diff.subtext ? strip(diff.subtext) : undefined,
      winner: diff.winner ?? "tie",
      paddleNameA: nameA,
      paddleNameB: nameB,
      ...(paddleC ? { paddleNameC: nameC } : {}),
      imageUrl: imgUrl,
    });
  }

  // comp-verdict
  if (parsed.verdict) {
    slides.push({
      type: "comp-verdict",
      paddleNameA: nameA,
      paddleNameB: nameB,
      ...(paddleC ? { paddleNameC: nameC } : {}),
      brandA,
      brandB,
      ...(paddleC ? { brandC } : {}),
      aForWho: strip(parsed.verdict.aForWho || ""),
      bForWho: strip(parsed.verdict.bForWho || ""),
      ...(paddleC && parsed.verdict.cForWho ? { cForWho: strip(parsed.verdict.cForWho) } : {}),
      imageUrlA: allImagesA[0] ?? "",
      imageUrlB: allImagesB[0] ?? "",
      ...(paddleC ? { imageUrlC: allImagesC[0] ?? "" } : {}),
    });
  }

  // comp-discount — always include when at least one paddle has a discount link
  if (paddleA.discountLink || paddleB.discountLink || paddleC?.discountLink) {
    slides.push({
      type: "comp-discount",
      paddleNameA: nameA,
      paddleNameB: nameB,
      ...(paddleC ? { paddleNameC: nameC } : {}),
      brandA,
      brandB,
      ...(paddleC ? { brandC } : {}),
      discountA: paddleA.amountOff ?? undefined,
      discountB: paddleB.amountOff ?? undefined,
      ...(paddleC ? { discountC: paddleC.amountOff ?? undefined } : {}),
      imageUrlA: allImagesA[0] ?? undefined,
      imageUrlB: allImagesB[0] ?? undefined,
      ...(paddleC ? { imageUrlC: allImagesC[0] ?? undefined } : {}),
    });
  }

  // comp-youtube — always include if youtubeUrl exists
  if (youtubeUrl) {
    slides.push({
      type: "comp-youtube",
      youtubeUrl,
      headline: strip(parsed.youtube?.headline || "WATCH THE FULL COMPARISON"),
      subtext: strip(parsed.youtube?.subtext || "Full breakdown on court, link in bio."),
    });
  }

  const carousel: ComparisonCarousel = {
    id: Date.now().toString(),
    paddleNameA: nameA,
    paddleNameB: nameB,
    ...(paddleC ? { paddleNameC: nameC } : {}),
    brandA,
    brandB,
    ...(paddleC ? { brandC } : {}),
    youtubeUrl,
    coverLabel: "VS",
    allImagesA,
    allImagesB,
    ...(paddleC ? { allImagesC } : {}),
    slides,
  };

  return NextResponse.json({ carousel });
}
