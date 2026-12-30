import { NextRequest, NextResponse } from "next/server";
import { getPaddleBySlug } from "@/data/paddles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

export type PaddleSlide =
  | { type: "paddle-cover";       imageUrl: string; paddleName: string; brand: string; tagline: string }
  | { type: "paddle-specs";       imageUrl: string; specs: { label: string; value: string }[]; paddleWidth?: string; paddleLength?: string; handleLength?: string; balancePt?: number }
  | { type: "paddle-feel";        imageUrl: string; feelX: number; feelY: number; feelLabel: string; feelDetail: string }
  | { type: "paddle-performance"; imageUrl: string; category: string; headline: string; subtext?: string; points: string[] }
  | { type: "paddle-discount";    imageUrl: string; discount?: string; paddleName: string; brand: string }
  | { type: "paddle-youtube";     youtubeUrl: string; headline: string; subtext: string }
  | { type: "paddle-drills-cta" }
  // Ranked-list carousels (e.g. a monthly top 10). Rendered by carousels/ListSlides.tsx.
  | { type: "paddle-list-cover";  title: string; tagline: string; images: string[] }
  | { type: "paddle-rank";        rank: number; slug: string; imageUrl: string; paddleName: string; brand: string; note: string; price?: string; salePrice?: string; code: string }
  | { type: "paddle-list-cta";    title: string; tagline: string; code: string };

export interface PaddleCarousel {
  id: string;
  paddleName: string;
  brand: string;
  sourceUrl: string;
  youtubeUrl?: string;
  coverLabel: string;
  allImages: string[];
  slides: PaddleSlide[];
  palette?: { bg: string; accent: string };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1).split("?")[0];
    return u.searchParams.get("v");
  } catch { return null; }
}

async function fetchTranscript(videoId: string): Promise<string> {
  try {
    const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept": "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(14000),
    });
    if (!pageRes.ok) return "";
    const html = await pageRes.text();

    // Extract captionTracks from ytInitialPlayerResponse
    const captionMatch = html.match(/"captionTracks":\[(\{"baseUrl":[^[\]]+?(?:\}(?:,\{)?[^[\]]*?)*)\]/);
    if (!captionMatch) return "";

    // Extract all baseUrl values
    const baseUrls: string[] = [];
    const langCodes: string[] = [];
    const baseUrlRe = /"baseUrl":"([^"]+)"/g;
    const langRe = /"languageCode":"([^"]+)"/g;
    let m;
    const block = captionMatch[1];
    while ((m = baseUrlRe.exec(block)) !== null) baseUrls.push(m[1].replace(/\\u0026/g, "&").replace(/\\u003d/g, "="));
    while ((m = langRe.exec(block)) !== null) langCodes.push(m[1]);

    if (!baseUrls.length) return "";
    // Prefer English
    const enIdx = langCodes.findIndex(l => l.startsWith("en"));
    const captionUrl = baseUrls[enIdx >= 0 ? enIdx : 0];

    const captionRes = await fetch(captionUrl, { signal: AbortSignal.timeout(8000) });
    if (!captionRes.ok) return "";
    const xml = await captionRes.text();

    const textRe = /<text[^>]*>([^<]+)<\/text>/g;
    const texts: string[] = [];
    let tm: RegExpExecArray | null;
    while ((tm = textRe.exec(xml)) !== null) {
      texts.push(tm[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\n/g, " "));
    }
    return texts.join(" ").replace(/\s+/g, " ").trim().slice(0, 8000);
  } catch (e) {
    console.warn("[generate-paddle] Transcript fetch failed:", String(e));
    return "";
  }
}


function buildPaddlePrompt(
  name: string, brand: string, specs: string, editorial: string,
  transcript: string, hasYoutube: boolean,
): string {
  const hasTranscript = transcript.length > 100;
  return `You write premium Instagram carousel copy for pickleball paddle reviews at PlaybookPaddles (@playbookpaddles).

PADDLE: "${name}" by ${brand}

SPECS & LAB DATA:
${specs}

EDITORIAL (Austin's review notes):
${editorial}

${hasTranscript ? `YOUTUBE REVIEW TRANSCRIPT (Austin's on-court testing):
${transcript}

` : ""}Return ONLY valid JSON — no markdown, no code fences.

RULES:
- NO em dashes. Use commas or periods.
- coverTagline: 3-6 words. ${hasTranscript ? "Pick the MOST intriguing specific thing Austin said — the hook that makes someone immediately swipe. Must come from the transcript." : "This paddle's character. Product launch energy."}
- feelLabel: EXACTLY 3 words in format "[CRISP or SOFT] and [HOLLOW or DENSE]". First word = Y-axis: Crisp (top/stiff) or Soft (bottom). Second word = "and". Third word = X-axis: Hollow (right) or Dense (left). The four valid values are ONLY: "Crisp and Hollow", "Crisp and Dense", "Soft and Hollow", "Soft and Dense". Use feelX and feelY values to pick the correct quadrant. Do NOT use any other words.
- feelDetail: 1 sentence max 15 words. What you feel on court.
- slides: array of performance slides. FIXED section order: POWER & SPIN first, then CONTROL, then POP & HAND SPEED, then PLAY TEST. You may insert 0-2 extra slides between sections using a short category label (e.g. "SPIN NUMBERS", "SERVE POWER", "RESET GAME", "COURT FEEL", "VERDICT", "THIRD SHOT") only when the transcript has a compelling specific quote that doesn't fit the main four sections.
- Section slide counts based on transcript richness: POWER & SPIN = 1-3 slides, CONTROL = 1-2 slides, POP & HAND SPEED = 1-2 slides, PLAY TEST = exactly 1 slide. Keep the total slides array to 5-9 entries — this is an Instagram carousel, not a novel.
- Each slide: category (ALL CAPS string), headline (3-5 ALL CAPS words), subtext (1 SHORT sentence max 10 words that DIRECTLY supports or expands on the headline — same topic, same thought, never drifts to another subject).
${hasTranscript ? `- Every slide MUST pull from a DIFFERENT moment in the transcript. Never repeat the same observation across slides.
- Use Austin's exact vocabulary and phrasing — trim for brevity only. NEVER replace his specific words with generic phrases.
- If the transcript doesn't address a section, make a short inference from specs only.` : `- Base copy ONLY on Austin's editorial notes and specs. Never invent on-court observations.`}
- youtube.headline: 3-5 words. Invitation to watch.
- youtube.subtext: 1 sentence on what they'll see.

{
  "coverTagline": "SHORT PUNCHY TAGLINE",
  "feelLabel": "Crisp and Hollow",
  "feelDetail": "One sentence describing the feel on court.",
  "slides": [
    { "category": "POWER & SPIN", "headline": "ALL CAPS HEADLINE", "subtext": "One punchy line max 10 words." },
    { "category": "CONTROL", "headline": "ALL CAPS HEADLINE", "subtext": "One punchy line max 10 words." },
    { "category": "POP & HAND SPEED", "headline": "ALL CAPS HEADLINE", "subtext": "One punchy line max 10 words." },
    { "category": "PLAY TEST", "headline": "ALL CAPS HEADLINE", "subtext": "One punchy line max 10 words." }
  ]${hasYoutube ? `,
  "youtube": { "headline": "Watch the full review", "subtext": "Spin numbers, feel, and who should buy it." }` : ""}
}`;
}

function extractProductUrl(discountLink: string): string | null {
  try {
    const u = new URL(discountLink);
    const host = `${u.protocol}//${u.host}`;
    // ?redirect=/products/... or ?redirect=/collections/.../products/...
    const redirect = u.searchParams.get("redirect");
    if (redirect) {
      const decoded = decodeURIComponent(redirect).split("?")[0];
      if (decoded.includes("/products/") || decoded.includes("/collections/")) {
        return `${host}${decoded}`;
      }
    }
    // Direct product URL
    if (u.pathname.includes("/products/")) return `${host}${u.pathname}`;
    return null;
  } catch { return null; }
}


async function scrapeImages(pageUrl: string): Promise<string[]> {
  try {
    const res = await fetch(pageUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const urls = new Set<string>();

    // <img src="...">
    const imgRe = /<img[^>]+src=["']([^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = imgRe.exec(html)) !== null) {
      const src = m[1];
      if (/\.(jpg|jpeg|png|webp)/i.test(src) && !/icon|logo|avatar|sprite|pixel|badge|flag/i.test(src)) {
        try { urls.add(new URL(src, pageUrl).href); } catch {}
      }
    }
    // srcset="url 1x, url2 2x"
    const srcsetRe = /srcset=["']([^"']+)["']/gi;
    while ((m = srcsetRe.exec(html)) !== null) {
      for (const part of m[1].split(",")) {
        const u = part.trim().split(/\s+/)[0];
        if (u && /\.(jpg|jpeg|png|webp)/i.test(u)) {
          try { urls.add(new URL(u, pageUrl).href); } catch {}
        }
      }
    }
    // Filter out very small images (thumbnails) by excluding URLs that have tiny size params
    return Array.from(urls).filter(u => !/[_-](32|48|64|thumb|icon|sm|xs)\b/i.test(u)).slice(0, 12);
  } catch { return []; }
}

async function scrapeDiscount(discountLink: string): Promise<string | null> {
  const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
  try {
    // Resolve product URL — first try extractProductUrl, then follow redirect
    let productUrl = extractProductUrl(discountLink);
    if (!productUrl) {
      const r = await fetch(discountLink, { headers: { "User-Agent": UA }, redirect: "follow", signal: AbortSignal.timeout(8000) });
      if (r.ok && r.url !== discountLink) productUrl = r.url.split("?")[0];
    }
    if (!productUrl) return null;

    // Try Shopify product.js — fastest and most reliable
    const handleMatch = productUrl.match(/\/products\/([^/?#]+)/);
    if (handleMatch) {
      const origin = new URL(productUrl).origin;
      const jsRes = await fetch(`${origin}/products/${handleMatch[1]}.js`, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(8000),
      });
      if (jsRes.ok) {
        const data = await jsRes.json() as { price?: number; compare_at_price?: number };
        const price = data.price ?? 0;
        const compareAt = data.compare_at_price ?? 0;
        if (compareAt > price && price > 0) {
          const pct = Math.round(((compareAt - price) / compareAt) * 100);
          const dollars = Math.round((compareAt - price) / 100);
          if (pct >= 5)     return `${pct}% OFF`;
          if (dollars >= 5) return `$${dollars} OFF`;
        }
      }
    }

    // Fallback: scan HTML for price comparison data
    const htmlRes = await fetch(productUrl, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
    if (!htmlRes.ok) return null;
    const html = await htmlRes.text();

    // Shopify embeds price JSON in scripts
    const compareAtMatch = html.match(/"compare_at_price"\s*:\s*(\d+)/);
    const priceMatch     = html.match(/"price"\s*:\s*(\d+)/);
    if (compareAtMatch && priceMatch) {
      const compareAt = parseInt(compareAtMatch[1]);
      const price     = parseInt(priceMatch[1]);
      if (compareAt > price && price > 0) {
        const pct     = Math.round(((compareAt - price) / compareAt) * 100);
        const dollars = Math.round((compareAt - price) / 100);
        if (pct >= 5)     return `${pct}% OFF`;
        if (dollars >= 5) return `$${dollars} OFF`;
      }
    }

    // Look for explicit sale copy in the HTML
    const pctBadge    = html.match(/(\d+)%\s*off/i) ?? html.match(/save\s+(\d+)%/i);
    if (pctBadge)    return `${pctBadge[1]}% OFF`;
    const dollarBadge = html.match(/save\s+\$(\d+(?:\.\d+)?)/i) ?? html.match(/\$(\d+(?:\.\d+)?)\s*off/i);
    if (dollarBadge) return `$${Math.round(parseFloat(dollarBadge[1]))} OFF`;

    return null;
  } catch { return null; }
}

// ── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Missing ANTHROPIC_API_KEY" }, { status: 500 });

  const body = await req.json() as { paddleUrl?: string; transcript?: string; includeDiscount?: boolean; customImages?: string[] };
  const paddleUrl = body.paddleUrl?.trim();
  const manualTranscript = body.transcript?.trim() ?? "";
  const includeDiscount = body.includeDiscount ?? false;
  const customImagesFromClient = body.customImages?.filter(s => typeof s === "string" && s.startsWith("data:image/")) ?? [];
  if (!paddleUrl) return NextResponse.json({ error: "paddleUrl required" }, { status: 400 });

  let slug = "";
  try {
    const parsed = new URL(paddleUrl);
    const parts = parsed.pathname.replace(/\/$/, "").split("/");
    slug = parts[parts.length - 1];
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }
  if (!slug) return NextResponse.json({ error: "Could not extract paddle slug from URL" }, { status: 400 });

  const paddle = getPaddleBySlug(slug);
  if (!paddle) return NextResponse.json({ error: `No paddle found for slug "${slug}".` }, { status: 404 });

  // ── Images ────────────────────────────────────────────────────────────────
  const siteOrigin = `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  const toAbsolute = (path: string) => path.startsWith("http") || path.startsWith("data:") ? path : `${siteOrigin}${path}`;

  let allImages: string[];

  if (customImagesFromClient.length > 0) {
    allImages = customImagesFromClient;
    console.log(`[generate-paddle] Using ${allImages.length} custom images from client (backgrounds removed client-side)`);
  } else {
    // Core paddle images from data
    const dataImages: string[] = [
      paddle.image, ...(paddle.additionalImages ?? []), paddle.edgeImage,
      ...(paddle.featureImages?.map(f => f.image) ?? []), paddle.xrayImage,
    ].filter((x): x is string => !!x).map(toAbsolute);

    // Auto-scrape product images via discount link
    const UA_IMG = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    let scrapedImages: string[] = [];

    if (paddle.discountLink) {
      let brandOrigin: string | null = null;
      try { brandOrigin = new URL(paddle.discountLink).origin; } catch {}

      // 1. Best: search Shopify's products.json for this paddle by name
      if (brandOrigin) {
        try {
          const pjRes = await fetch(`${brandOrigin}/products.json?limit=250`, { headers: { "User-Agent": UA_IMG }, signal: AbortSignal.timeout(12000) });
          if (pjRes.ok) {
            const pjData = await pjRes.json() as { products?: Array<{ title: string; handle: string; images?: Array<{ src: string }> }> };
            if (pjData.products?.length) {
              const words = paddle.name.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);
              let bestProduct: (typeof pjData.products)[0] | null = null;
              let bestScore = 0;
              for (const product of pjData.products) {
                const score = words.filter((w: string) => product.title.toLowerCase().includes(w)).length;
                if (score > bestScore) { bestScore = score; bestProduct = product; }
              }
              const threshold = Math.max(1, Math.ceil(words.length * 0.6));
              if (bestProduct && bestScore >= threshold && bestProduct.images?.length) {
                scrapedImages = bestProduct.images.map(img => img.src).filter(Boolean).slice(0, 12);
                console.log(`[generate-paddle] products.json matched "${bestProduct.title}" — ${scrapedImages.length} images`);
              }
            }
          }
        } catch (e) { console.warn("[generate-paddle] products.json failed:", String(e)); }
      }

      // 2. Fallback: resolve the discount link redirect to find a /products/ URL
      if (!scrapedImages.length) {
        let resolvedProductUrl = extractProductUrl(paddle.discountLink);
        if (!resolvedProductUrl) {
          try {
            const r = await fetch(paddle.discountLink, { headers: { "User-Agent": UA_IMG }, redirect: "follow", signal: AbortSignal.timeout(8000) });
            if (r.ok && r.url !== paddle.discountLink) resolvedProductUrl = r.url.split("?")[0];
          } catch (e) { console.warn("[generate-paddle] Redirect follow for images failed:", String(e)); }
        }
        if (resolvedProductUrl) {
          scrapedImages = await scrapeImages(resolvedProductUrl);
          if (scrapedImages.length) console.log(`[generate-paddle] Scraped ${scrapedImages.length} images from ${resolvedProductUrl}`);
        }
      }
    }

    // Merge: data images first (known-good), then scraped extras, deduped
    const seen = new Set<string>();
    allImages = [...dataImages, ...scrapedImages].filter(u => {
      if (seen.has(u)) return false;
      seen.add(u);
      return true;
    });
  }

  // ── Transcript ────────────────────────────────────────────────────────────
  // Resolve the paddle's specific review URL (reviewUrl takes priority, then manualVideoId)
  const paddleReviewUrl = paddle.reviewUrl
    || (paddle.manualVideoId ? `https://youtu.be/${paddle.manualVideoId}` : null)
    || null;
  // Always use a YouTube URL — fall back to the channel so the slide is never skipped
  const youtubeUrl = paddleReviewUrl ?? "https://www.youtube.com/@PlaybookPaddles";
  const hasSpecificReview = !!paddleReviewUrl;

  let transcript = "";
  if (manualTranscript.length > 50) {
    // User pasted it directly — use as-is, truncate to 8000 chars
    transcript = manualTranscript.slice(0, 8000);
    console.log(`[generate-paddle] Using manual transcript (${transcript.length} chars)`);
  } else if (hasSpecificReview) {
    const videoId = extractVideoId(youtubeUrl);
    if (videoId) {
      transcript = await fetchTranscript(videoId);
      if (transcript) console.log(`[generate-paddle] Transcript fetched (${transcript.length} chars)`);
      else console.warn("[generate-paddle] No transcript available");
    }
  }

  // ── Spec strings ──────────────────────────────────────────────────────────
  const specsText = [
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

  const editorial = [
    paddle.verdict      && `Verdict: ${paddle.verdict}`,
    paddle.courtNotes   && `Court Notes: ${paddle.courtNotes?.slice(0, 500)}`,
    paddle.finalVerdict && `Final Thoughts: ${paddle.finalVerdict?.slice(0, 300)}`,
    paddle.buyReasons?.length && `Why to buy:\n${paddle.buyReasons.slice(0, 3).map(r => `- ${r}`).join("\n")}`,
    paddle.skipReason   && `Main trade-off: ${paddle.skipReason}`,
    paddle.feelX != null && `Feel map X (Dense=-1 to Hollow=+1): ${paddle.feelX}`,
    paddle.feelY != null && `Feel map Y (Soft=-1 to Crisp=+1): ${paddle.feelY}`,
  ].filter(Boolean).join("\n\n");

  // ── Claude ────────────────────────────────────────────────────────────────
  const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 2400,
      system: "You are a JSON generator for pickleball paddle Instagram carousels. ALWAYS respond with ONLY a valid JSON object. Never explain. Never add text outside the JSON object.",
      messages: [{ role: "user", content: buildPaddlePrompt(paddle.name, paddle.brand, specsText, editorial, transcript, true) }],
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
    console.error("[generate-paddle] No JSON in Claude response:", rawText.slice(0, 500));
    return NextResponse.json({ error: "No JSON from Claude", raw: rawText.slice(0, 200) }, { status: 500 });
  }

  let parsed: {
    coverTagline: string;
    feelLabel: string;
    feelDetail: string;
    slides: Array<{ category: string; headline: string; subtext?: string }>;
    youtube?: { headline: string; subtext: string };
  };
  try { parsed = JSON.parse(jsonMatch[0]); }
  catch { return NextResponse.json({ error: "Invalid JSON from Claude" }, { status: 500 }); }

  const strip = (s: string) => (s ?? "").replace(/\s*—\s*/g, ", ").replace(/,\s*,/g, ",");

  // ── Spec slide data ───────────────────────────────────────────────────────
  const specItems: { label: string; value: string }[] = [
    paddle.weight         ? { label: "STATIC WT",  value: paddle.weight } : null,
    paddle.swingWeight    ? { label: "SWING WT",   value: String(paddle.swingWeight) } : null,
    paddle.twistWeight    ? { label: "TWIST WT",   value: String(paddle.twistWeight) } : null,
    paddle.thickness      ? { label: "THICKNESS",  value: paddle.thickness } : null,
  ].filter((x): x is { label: string; value: string } => !!x);

  // ── Slides ────────────────────────────────────────────────────────────────
  const slides: PaddleSlide[] = [];
  let imgIdx = 0;
  const nextImg = () => { const u = allImages[imgIdx % Math.max(allImages.length, 1)] ?? ""; imgIdx++; return u; };

  // Cover
  slides.push({ type: "paddle-cover", imageUrl: nextImg(), paddleName: paddle.name, brand: paddle.brand, tagline: strip(parsed.coverTagline || "") });

  // Specs — always use the original paddle image for clean balance-point visualization
  if (specItems.length) slides.push({ type: "paddle-specs", imageUrl: toAbsolute(paddle.image ?? allImages[0] ?? ""), specs: specItems, paddleWidth: paddle.paddleWidth, paddleLength: paddle.paddleLength, handleLength: paddle.handleLength, balancePt: paddle.balancePoint ?? undefined });

  // Feel map
  if (paddle.feelX != null || paddle.feelY != null) {
    slides.push({
      type: "paddle-feel",
      imageUrl: nextImg(),
      feelX: paddle.feelX ?? 0,
      feelY: paddle.feelY ?? 0,
      feelLabel: strip(parsed.feelLabel || ""),
      feelDetail: strip(parsed.feelDetail || ""),
    });
  }

  // Performance slides — dynamic section counts from Claude
  for (const item of (parsed.slides ?? [])) {
    if (!item?.headline) continue;
    slides.push({
      type: "paddle-performance",
      imageUrl: nextImg(),
      category: item.category ?? "PLAY TEST",
      headline: strip(item.headline),
      subtext: item.subtext ? strip(item.subtext) : undefined,
      points: [],
    });
  }

  // Discount slide — prefer amountOff from data, fall back to scraping
  if (includeDiscount) {
    const formatDiscount = (raw: string | undefined): string | null => {
      if (!raw) return null;
      const s = raw.trim();
      if (!s || s === "$0" || s === "0%" || s === "0") return null;
      if (/^\d+%$/.test(s))  return `${s} OFF`;
      if (/^\$\d+$/.test(s)) return `${s} OFF`;
      if (/^\d+$/.test(s))   return `$${s} OFF`;
      return s.toUpperCase().includes("OFF") ? s.toUpperCase() : `${s} OFF`;
    };
    // tempSaleAmountOff overrides amountOff during active sales
    let discount = formatDiscount(paddle.tempSaleAmountOff) ?? formatDiscount(paddle.amountOff);
    if (!discount && paddle.discountLink) {
      discount = await scrapeDiscount(paddle.discountLink).catch(() => null);
      if (discount) console.log(`[generate-paddle] Discount scraped: ${discount}`);
    }
    if (!discount) console.warn("[generate-paddle] No discount amount found");
    slides.push({
      type: "paddle-discount",
      imageUrl: toAbsolute(paddle.image ?? allImages[0] ?? ""),
      discount: discount ?? undefined,
      paddleName: paddle.name,
      brand: paddle.brand,
    });
  }

  // YouTube — always included; use review-specific copy when available, channel fallback otherwise
  slides.push({
    type: "paddle-youtube",
    youtubeUrl,
    headline: strip(parsed.youtube?.headline || (hasSpecificReview ? "WATCH THE FULL REVIEW" : "SUBSCRIBE FOR THE REVIEW")),
    subtext: strip(parsed.youtube?.subtext || (hasSpecificReview ? "Full breakdown on court — link in bio." : "Review dropping soon — subscribe so you don't miss it.")),
  });

  const carousel: PaddleCarousel = {
    id: Date.now().toString(),
    paddleName: paddle.name,
    brand: paddle.brand,
    sourceUrl: paddleUrl,
    youtubeUrl,
    coverLabel: hasSpecificReview ? "NEW REVIEW OUT" : "NEW PADDLE DROP",
    allImages,
    slides,
  };

  return NextResponse.json({ carousel });
}
