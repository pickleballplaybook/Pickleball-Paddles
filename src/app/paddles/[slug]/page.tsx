import { mixColor } from "@/lib/skin";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { getPaddleBySlug, paddles, reviewDates } from "@/data/paddles";
import { fetchPlaylistVideos, getVideoForPaddle } from "@/lib/youtube";
import { getCatalogStats } from "@/lib/catalogStats";
import { siteConfig } from "@/config/site";
import PerformanceBar from "@/components/PerformanceBar";
import SpecBar from "@/components/SpecBar";
import YouTubeEmbed from "@/components/YouTubeEmbed";
import SubstackCard from "@/components/SubstackCard";
import PaddleCard from "@/components/PaddleCard";
import PaddleMiniCard from "@/components/PaddleMiniCard";
import TrendingPaddlesSection from "@/components/TrendingPaddlesSection";
import PaddleAdSidebar from "@/components/PaddleAdSidebar";
import PaddleDetailTabs from "@/components/PaddleDetailTabs";
import WhoItsFor from "@/components/WhoItsFor";
import StickyBottomBar from "@/components/StickyBottomBar";
import { gearProducts } from "@/data/products";
import { ArrowLeft, ArrowRight, BarChart2, ExternalLink, BookOpen, ChevronRight, User } from "lucide-react";
import ReactionButtons from "@/components/ReactionButtons";
import DiscountCodeBox from "@/components/DiscountCodeBox";
import PaddleStarRating from "@/components/PaddleStarRating";
import ExternalReviewBadge from "@/components/ExternalReviewBadge";
import { getReviewSource } from "@/lib/externalReviews";
import RatePromptBar from "@/components/RatePromptBar";
import PaddleVideoStrip from "@/components/PaddleVideoStrip";
import ViewCounter from "@/components/ViewCounter";
import { getBlogPostForPaddle, BlogSection } from "@/data/blogPosts";
import { canonicalMatchup } from "@/app/compare/[matchup]/helpers";
import RelatedGuidesBlock from "@/components/RelatedGuidesBlock";
import RelatedDrillsBlock, { drillsForPaddle } from "@/components/RelatedDrillsBlock";
import BalancePointSpec from "@/components/BalancePointSpec";
import PaddleFeelMap from "@/components/PaddleFeelMap";
import XraySlider from "@/components/XraySlider";
import PaddleFeatureImages from "@/components/PaddleFeatureImages";
import PaddleGallery from "@/components/PaddleGallery";
import WeightBalanceSection from "@/components/WeightBalanceSection";
import type { Paddle } from "@/types";

// Pick 4 guides that contextually match a given paddle. Internal links
// from every paddle page (140+ of them) into the most-relevant guides is
// the single biggest internal-link signal we can hand to the guides.
function guidesForPaddle(paddle: Paddle): string[] {
  const out: string[] = [];

  // Shape-specific anchor guide.
  const shape = (paddle.shape || "").toLowerCase();
  if (shape.includes("elongated"))     out.push("what-is-an-elongated-pickleball-paddle");
  else if (shape.includes("hybrid"))   out.push("what-is-a-hybrid-pickleball-paddle");
  else if (shape.includes("widebody")) out.push("what-is-a-widebody-pickleball-paddle");

  // Thickness-specific anchor — every paddle has one.
  const thickness = (paddle.thickness || "").toLowerCase();
  if (thickness.includes("13") || thickness.includes("14") || thickness.includes("16")) {
    out.push("pickleball-paddle-thickness-explained");
  }

  // Always-useful evergreen guides.
  out.push("how-to-choose-a-pickleball-paddle");
  out.push("lead-tape-on-pickleball-paddles");

  // Trim to 4, de-duped, preserving order.
  return Array.from(new Set(out)).slice(0, 4);
}
import { getBrandByName } from "@/data/brands";
import { supabase } from "@/lib/supabaseClient";
import { PRO_PLAYER_IMAGES } from "@/data/proPlayers";
import TestingMethodologyBlock from "@/components/TestingMethodologyBlock";
import AffiliateBuyButton from "@/components/AffiliateBuyButton";
import { buyAtLabel } from "@/lib/buyAtLabel";
import FeaturedGearPanel from "@/components/FeaturedGearPanel";
import { isPreLaunch, formatLaunchDate, isTempSaleActive } from "@/lib/launchStatus";
import LaunchCountdown from "@/components/LaunchCountdown";

interface Props {
  params: { slug: string };
}

export const revalidate = 3600;

export async function generateStaticParams() {
  return paddles.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const paddle = getPaddleBySlug(params.slug);
  if (!paddle) return {};
  const code = getDiscountCode(paddle.brand, paddle.discountLink);
  const url = `${siteConfig.siteUrl}/paddles/${paddle.slug}`;
  const hasDiscount = !!(paddle.amountOff && paddle.amountOff !== "$0");
  // Title targets both "[paddle] review" and "[paddle] discount code" searches
  const title = `${paddle.brand} ${paddle.name} Pickleball Paddle Review + Discount Code`;
  const description = isPreLaunch(paddle)
    ? `The ${paddle.brand} ${paddle.name} has not launched yet. ${paddle.shape}, ${paddle.thickness} core, ${paddle.weight}. See photos and what we know so far.`
    : hasDiscount
    ? `${paddle.brand} ${paddle.name} review — save ${paddle.amountOff} with code ${code} at checkout. ${paddle.shape}, ${paddle.thickness} core, ${paddle.weight}. Expert specs, performance ratings & video review.`
    : `${paddle.brand} ${paddle.name} review — ${paddle.shape}, ${paddle.thickness} core, ${paddle.weight}. Expert specs, performance ratings, video review & discount code ${code}.`;
  const imageUrl = paddle.image ? `${siteConfig.siteUrl}${paddle.image}` : undefined;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "article",
      siteName: siteConfig.name,
      ...(imageUrl ? { images: [{ url: imageUrl, alt: `${paddle.brand} ${paddle.name} ${paddle.shape} pickleball paddle review` }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: isPreLaunch(paddle)
        ? description
        : hasDiscount
        ? `Save ${paddle.amountOff} with code ${code} — ${paddle.shape} ${paddle.thickness}, ${paddle.weight}${paddle.swingWeight ? `, SW ${paddle.swingWeight}` : ""}.`
        : `${paddle.shape} ${paddle.thickness} — ${paddle.weight}${paddle.swingWeight ? `, SW ${paddle.swingWeight}` : ""}. Use code ${code} for discount.`,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getDiscountCode(brand: string, discountLink?: string): string {
  if (brand === "Selkirk" || brand === "SLK") {
    if (discountLink?.includes("lockerroompickleball.com")) return siteConfig.discountCode;
    return "INF-PLAYBOOK";
  }
  return siteConfig.discountCode;
}

function isSelkirkGiftCard(brand: string, amountOff: string, discountLink?: string): boolean {
  // Only show gift card treatment for Selkirk paddles linked to selkirk.com (not third-party affiliates)
  if (!(brand === "Selkirk" || brand === "SLK")) return false;
  if (!(amountOff === "$0" || amountOff === "" || !amountOff)) return false;
  if (discountLink?.includes("lockerroompickleball.com")) return false;
  return true;
}

function savingsDisplay(amountOff: string): string {
  if (!amountOff || amountOff === "$0") return "";
  return `Save ${amountOff}`;
}

function calcDiscountedPrice(price: string, amountOff: string): string | null {
  if (!price || !amountOff || amountOff === "$0" || amountOff === "") return null;
  const base = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(base)) return null;
  let discounted: number;
  if (amountOff.endsWith("%")) {
    discounted = base * (1 - parseFloat(amountOff) / 100);
  } else {
    discounted = base - parseFloat(amountOff.replace(/[^0-9.]/g, ""));
  }
  if (discounted <= 0) return null;
  return `$${discounted.toFixed(2)}`;
}

// ── Spec row ──────────────────────────────────────────────────────────────────

function SpecRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string | number | undefined;
  last?: boolean;
}) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div
      className={`flex items-center justify-between py-3.5 ${!last ? "border-b" : ""}`}
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <span className="text-sm font-medium" style={{ color: "var(--flip-text-muted)" }}>
        {label}
      </span>
      <span className="text-sm font-bold font-mono" style={{ color: "var(--flip-text-head)" }}>
        {value}
      </span>
    </div>
  );
}

// ── Play style labels ─────────────────────────────────────────────────────────

const STYLE_LABELS: Record<string, string> = {
  power:       "Power",
  control:     "Control",
  "all-court": "All-Court",
  spin:        "Spin",
};

// ─────────────────────────────────────────────────────────────────────────────

export default async function PaddleDetailPage({ params }: Props) {
  const paddle = getPaddleBySlug(params.slug);
  if (!paddle) notFound();

  const playlistVideos = await fetchPlaylistVideos();
  const resolved      = await getVideoForPaddle(
    { ...paddle, manualVideoId: paddle.manualVideoId ?? "" } as Parameters<typeof getVideoForPaddle>[0],
    playlistVideos
  );
  // Honor video embargo — if reviewDates has a future-dated entry for this
  // videoId, suppress the embed + VideoObject schema until the publish time.
  // ISR (revalidate=3600) flips it live within an hour of the moment passing.
  const videoIdRaw     = resolved.videoId ?? null;
  const embargoUntilMs = videoIdRaw && reviewDates[videoIdRaw] ? Date.parse(reviewDates[videoIdRaw]) : NaN;
  const videoEmbargoed = !!videoIdRaw && !Number.isNaN(embargoUntilMs) && embargoUntilMs > Date.now();
  const videoId        = videoEmbargoed ? null : videoIdRaw;

  const blogPost       = getBlogPostForPaddle(params.slug);

  // Per-paddle color — drives the buy buttons. Everything else uses the site accent.
  const buyColor = paddle.accentColor ?? "#e11d48";
  const accent = "var(--sk-a, #e11d48)";
  const buyTextColor = (() => {
    const r = parseInt(buyColor.slice(1, 3), 16);
    const g = parseInt(buyColor.slice(3, 5), 16);
    const b = parseInt(buyColor.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5 ? "#000000" : "#ffffff";
  })();
  const buyButtonStyle: React.CSSProperties = {
    background: buyColor,
    color: buyTextColor,
    border: `2px solid ${buyTextColor === "#000000" ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.15)"}`,
  };

  const tempSale = isTempSaleActive(paddle);
  const effectiveAmountOff    = (tempSale && paddle.tempSaleAmountOff) ? paddle.tempSaleAmountOff : paddle.amountOff;
  const effectiveDiscountLink = (tempSale && paddle.tempSaleLink) ? paddle.tempSaleLink : paddle.discountLink;

  const code           = (tempSale && paddle.tempSaleCode) ? paddle.tempSaleCode : getDiscountCode(paddle.brand, effectiveDiscountLink);
  const giftCard       = isSelkirkGiftCard(paddle.brand, effectiveAmountOff, effectiveDiscountLink);
  const savings        = savingsDisplay(effectiveAmountOff);
  const preLaunch      = isPreLaunch(paddle);
  const launchDateLong = formatLaunchDate(paddle.launchAt);
  const hasLink        = !!effectiveDiscountLink?.trim();
  // No code applies when there's no discount AND it's not a Selkirk gift card
  const noCode         = (!effectiveAmountOff || effectiveAmountOff === "$0" || effectiveAmountOff === "") && !giftCard;
  // No sale price or code until an unlaunched paddle can actually be bought
  const discountedPrice = paddle.price && effectiveAmountOff && !paddle.notLaunched
    ? calcDiscountedPrice(paddle.price, effectiveAmountOff)
    : null;

  // Merge additionalImages + featureImages into a single gallery strip.
  // Skip the first featureImage — it's the same angle as the main paddle image.
  const galleryImages = [
    ...(paddle.additionalImages ?? []),
    ...(paddle.featureImages?.slice(1).map(f => f.image) ?? []),
  ].filter(Boolean);

  const catalog = getCatalogStats();

  // ── Smart similarity scoring ─────────────────────────────────────────────
  // Score each paddle by how similar it is across multiple dimensions.
  // Higher score = more similar. Each paddle page gets a unique comparison set.
  const priceVal = paddle.price ? parseFloat(paddle.price.replace(/[^0-9.]/g, "")) : 0;
  const scored = paddles
    .filter((p) => p.id !== paddle.id)
    .map((p) => {
      let score = 0;

      // Same play style (strong signal)
      if (p.playStyle && p.playStyle === paddle.playStyle) score += 30;

      // Same shape
      if (p.shape === paddle.shape) score += 15;

      // Same thickness
      if (p.thickness === paddle.thickness) score += 10;

      // Similar price range (within $50)
      const pPrice = p.price ? parseFloat(p.price.replace(/[^0-9.]/g, "")) : 0;
      if (priceVal > 0 && pPrice > 0) {
        const diff = Math.abs(priceVal - pPrice);
        if (diff <= 20) score += 20;
        else if (diff <= 50) score += 12;
        else if (diff <= 80) score += 5;
      }

      // Similar swing weight (within 5)
      if (paddle.swingWeight > 0 && p.swingWeight > 0) {
        const swDiff = Math.abs(paddle.swingWeight - p.swingWeight);
        if (swDiff <= 3) score += 15;
        else if (swDiff <= 6) score += 8;
        else if (swDiff <= 10) score += 3;
      }

      // Similar twist weight (within 0.5)
      if (paddle.twistWeight > 0 && p.twistWeight > 0) {
        const twDiff = Math.abs(paddle.twistWeight - p.twistWeight);
        if (twDiff <= 0.3) score += 10;
        else if (twDiff <= 0.6) score += 5;
      }

      // Same brand gets a small bonus (variants are comparable)
      if (p.brand === paddle.brand) score += 5;

      // Prefer paddles with images
      if (p.image) score += 2;

      // Tiebreak by trending score
      score += (p.trendingScore ?? 0) / 100;

      return { paddle: p, score };
    })
    .sort((a, b) => b.score - a.score);

  // Pick top 4, but ensure brand diversity (max 2 from same brand).
  // Pinned slugs are injected first and exempt from the brand cap.
  const related: typeof paddles = [];
  const brandCount: Record<string, number> = {};
  const pinnedSlugsArr = paddle.pinnedRelated ?? [];
  const pinnedSlugs = new Set(pinnedSlugsArr);

  // First pass: inject pinned paddles in declaration order
  for (let pi = 0; pi < pinnedSlugsArr.length; pi++) {
    if (related.length >= 4) break;
    const pinned = paddles.find((p) => p.slug === pinnedSlugsArr[pi] && p.id !== paddle.id);
    if (pinned) related.push(pinned);
  }

  // Second pass: fill remaining slots from scored list (skip already-pinned)
  for (const { paddle: p } of scored) {
    if (related.length >= 4) break;
    if (pinnedSlugs.has(p.slug)) continue;
    const bc = brandCount[p.brand] ?? 0;
    if (bc >= 2) continue;
    related.push(p);
    brandCount[p.brand] = bc + 1;
  }

  // ── Compare-to internal links ───────────────────────────────────────────
  // For SEO link graph: each detail page links to up to 8 /compare/[matchup]
  // pages. We reuse the same scored ranking but go deeper than the 4-card
  // related grid and enforce stronger brand diversity (max 1 per brand) so
  // the link set surfaces a wider competitive landscape.
  const compareLinks: typeof paddles = [];
  const compareBrandSeen = new Set<string>();
  for (const { paddle: p } of scored) {
    if (compareLinks.length >= 8) break;
    if (compareBrandSeen.has(p.brand)) continue;
    compareLinks.push(p);
    compareBrandSeen.add(p.brand);
  }

  // ── Same-brand paddles ──────────────────────────────────────────────────
  // "Also from {brand}" section — surfaces other paddles in the same brand
  // family for cross-shopping. Excludes the current paddle, sorted by
  // trending score, capped at 6 to keep the section compact.
  const sameBrandPaddles = paddles
    .filter((p) => p.brand === paddle.brand && p.id !== paddle.id)
    .sort((a, b) => (b.trendingScore ?? 0) - (a.trendingScore ?? 0))
    .slice(0, 6);

  // Look up the brand slug from the brand registry (slugs aren't a clean
  // lowercase-dash transform — "Bread & Butter" → "bread-and-butter", etc.).
  // Falls back to undefined if brand isn't registered; the link is omitted.
  const brandRecord = getBrandByName(paddle.brand);

  // Featured paddles for the sidebar rotator — exclude current paddle,
  // prefer paddles with affiliate links + images for revenue coverage.
  const featuredForDetail = paddles
    .filter(p => p.slug !== paddle.slug && p.discountLink?.trim() && p.image)
    .slice(0, 8);

  // Rotate gear products per paddle so each page shows different items
  const gearPool = gearProducts.filter((g) => g.id !== "academy");
  const gearOffset = parseInt(paddle.id, 10) || 0;
  const featuredGear = Array.from({ length: 3 }, (_, i) => gearPool[(gearOffset + i) % gearPool.length]);

  // ── JSON-LD schemas ─────────────────────────────────────────────────────────
  const priceNum = paddle.price ? parseFloat(paddle.price.replace(/[^0-9.]/g, "")) : null;
  const starRating = (paddle.trendingScore ?? 60) >= 70 ? "4.8"
    : (paddle.trendingScore ?? 60) >= 60 ? "4.5" : "4.3";

  // Fetch community ratings to build a richer AggregateRating for Google rich results.
  const { data: communityRatings } = await supabase
    .from("paddle_ratings")
    .select("stars")
    .eq("paddle_id", paddle.id);
  const communityCount = communityRatings?.length ?? 0;
  const communityAvg = communityCount > 0
    ? (communityRatings as { stars: number }[]).reduce((sum, r) => sum + r.stars, 0) / communityCount
    : 0;
  const austinStars = parseFloat(starRating);
  const totalReviewCount = communityCount + 1; // +1 for Austin's expert review
  const combinedRating = communityCount > 0
    ? ((communityAvg * communityCount) + austinStars) / totalReviewCount
    : austinStars;
  const aggregateRatingValue = Math.round(combinedRating * 10) / 10;

  const reviewSummary = blogPost
    ? (blogPost.sections.find((s) => s.type === "verdict")?.text
      ?? blogPost.sections.find((s) => s.type === "p")?.text
      ?? "")
    : `The ${paddle.brand} ${paddle.name} is a ${paddle.shape.toLowerCase()} ${paddle.thickness} paddle${paddle.swingWeight ? ` with a swing weight of ${paddle.swingWeight}` : ""}.`;

  // additionalProperty — machine-readable spec facts. Each entry maps to a
  // PropertyValue that Google's AI can extract and cite verbatim in overviews.
  // The more properties we expose here, the more data points Google can pull.
  const additionalProperties = [
    paddle.swingWeight > 0      ? { "@type": "PropertyValue", "name": "Swing Weight",   "value": String(paddle.swingWeight) } : null,
    paddle.twistWeight > 0      ? { "@type": "PropertyValue", "name": "Twist Weight",   "value": String(paddle.twistWeight) } : null,
    paddle.balancePoint         ? { "@type": "PropertyValue", "name": "Balance Point",  "value": `${paddle.balancePoint} cm` } : null,
    paddle.weight               ? { "@type": "PropertyValue", "name": "Weight",         "value": paddle.weight } : null,
    paddle.thickness            ? { "@type": "PropertyValue", "name": "Thickness",      "value": paddle.thickness } : null,
    paddle.shape                ? { "@type": "PropertyValue", "name": "Shape",          "value": paddle.shape } : null,
    paddle.paddleLength         ? { "@type": "PropertyValue", "name": "Paddle Length",  "value": paddle.paddleLength } : null,
    paddle.paddleWidth          ? { "@type": "PropertyValue", "name": "Paddle Width",   "value": paddle.paddleWidth } : null,
    paddle.handleLength         ? { "@type": "PropertyValue", "name": "Handle Length",  "value": paddle.handleLength } : null,
    paddle.gripSize             ? { "@type": "PropertyValue", "name": "Grip Size",      "value": paddle.gripSize } : null,
    paddle.surface              ? { "@type": "PropertyValue", "name": "Surface",        "value": paddle.surface } : null,
    paddle.coreType             ? { "@type": "PropertyValue", "name": "Core Type",      "value": paddle.coreType } : null,
    paddle.manufacturing        ? { "@type": "PropertyValue", "name": "Manufacturing",  "value": paddle.manufacturing } : null,
    paddle.spinRpm              ? { "@type": "PropertyValue", "name": "Spin RPM",       "value": `${paddle.spinRpm} RPM` } : null,
    paddle.exitSpeedMph         ? { "@type": "PropertyValue", "name": "Exit Speed",     "value": `${paddle.exitSpeedMph} mph` } : null,
    paddle.resetAbsorption      ? { "@type": "PropertyValue", "name": "Reset Absorption", "value": `${paddle.resetAbsorption}/100` } : null,
    paddle.usapApproved !== undefined ? { "@type": "PropertyValue", "name": "USAP Approved", "value": paddle.usapApproved ? "Yes" : "No" } : null,
    priceNum                    ? { "@type": "PropertyValue", "name": "Price",          "value": `$${priceNum.toFixed(2)} USD` } : null,
    (effectiveAmountOff && effectiveAmountOff !== "$0") ? { "@type": "PropertyValue", "name": "Discount Code", "value": `${code} — saves ${effectiveAmountOff}` } : null,
  ].filter(Boolean) as { "@type": string; name: string; value: string }[];

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": `${paddle.brand} ${paddle.name}`,
    "brand": { "@type": "Brand", "name": paddle.brand },
    ...(paddle.image ? { "image": `${siteConfig.siteUrl}${paddle.image}` } : {}),
    "description": `${paddle.brand} ${paddle.name} — ${paddle.shape} shape, ${paddle.thickness} core, ${paddle.weight}. Swing weight ${paddle.swingWeight}${paddle.twistWeight > 0 ? `, twist weight ${paddle.twistWeight}` : ""}${paddle.balancePoint ? `, balance point ${paddle.balancePoint} cm` : ""}. Independently reviewed by Austin Hardy at Pickleball Playbook.`,
    ...(additionalProperties.length > 0 ? { "additionalProperty": additionalProperties } : {}),
    ...(priceNum ? {
      "offers": {
        "@type": "Offer",
        "priceCurrency": "USD",
        "price": priceNum.toFixed(2),
        "availability": preLaunch ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
        "url": (!preLaunch && effectiveDiscountLink) || `${siteConfig.siteUrl}/paddles/${paddle.slug}`,
        "priceValidUntil": "2027-01-01",
        "seller": { "@type": "Organization", "name": paddle.brand },
      },
    } : {}),
    "review": {
      "@type": "Review",
      "reviewRating": { "@type": "Rating", "ratingValue": austinStars, "bestRating": 5, "worstRating": 1 },
      // Reference the @id'd Person entity defined on /about — this resolves
      // every per-paddle review's author back to the same Person, which is
      // the E-E-A-T signal Google uses to consolidate authorship.
      "author": {
        "@type": "Person",
        "@id": `${siteConfig.siteUrl}/about#austin-hardy`,
        "name": "Austin Hardy",
        "url": `${siteConfig.siteUrl}/about`,
      },
      "publisher": {
        "@type": "Organization",
        "@id": `${siteConfig.siteUrl}#organization`,
        "name": "Pickleball Playbook",
        "url": siteConfig.siteUrl,
      },
      "datePublished": paddle.addedAt,
      "reviewBody": reviewSummary,
    },
    "aggregateRating": {
      "@type": "AggregateRating",
      "ratingValue": aggregateRatingValue,
      "reviewCount": totalReviewCount,
      "bestRating": 5,
      "worstRating": 1,
    },
  };

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": `${paddle.brand} ${paddle.name} ${paddle.shape} Review + Discount Code`,
    "description": `In-depth review of the ${paddle.brand} ${paddle.name} — ${paddle.shape} shape, ${paddle.thickness} core. Specs, performance, and use code ${code} for a discount.`,
    "image": paddle.image ? `${siteConfig.siteUrl}${paddle.image}` : undefined,
    "datePublished": paddle.addedAt,
    "dateModified": new Date().toISOString().split("T")[0],
    "author": {
      "@type": "Person",
      "@id": `${siteConfig.siteUrl}/about#austin-hardy`,
      "name": "Austin Hardy",
      "url": `${siteConfig.siteUrl}/about`,
    },
    "publisher": {
      "@type": "Organization",
      "@id": `${siteConfig.siteUrl}#organization`,
      "name": "Pickleball Playbook",
      "url": siteConfig.siteUrl,
      "logo": { "@type": "ImageObject", "url": `${siteConfig.siteUrl}/images/Logo.svg` },
    },
    "mainEntityOfPage": { "@type": "WebPage", "@id": `${siteConfig.siteUrl}/paddles/${paddle.slug}` },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Paddles", "item": `${siteConfig.siteUrl}/paddles` },
      ...(paddle.playStyle ? [{
        "@type": "ListItem", "position": 2,
        "name": STYLE_LABELS[paddle.playStyle] ?? paddle.playStyle,
        "item": `${siteConfig.siteUrl}/paddles?playStyle=${paddle.playStyle}`,
      }] : []),
      { "@type": "ListItem", "position": paddle.playStyle ? 3 : 2, "name": `${paddle.brand} ${paddle.name}` },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": `What is the swing weight of the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": paddle.swingWeight > 0
            ? `The ${paddle.brand} ${paddle.name} has a swing weight of ${paddle.swingWeight}, which is ${paddle.swingWeight > catalog.swingWeight.avg ? "above" : "near"} the catalog average of ${catalog.swingWeight.avg}.`
            : `Swing weight data for the ${paddle.brand} ${paddle.name} is not yet available.`,
        },
      },
      {
        "@type": "Question",
        "name": `Who should buy the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} is a ${paddle.shape.toLowerCase()} ${paddle.thickness} paddle best suited for ${paddle.playStyle === "all-court" ? "all-court players who want balance" : paddle.playStyle === "power" ? "power-oriented players" : paddle.playStyle === "control" ? "control-focused players" : "spin-heavy players"}.`,
        },
      },
      {
        "@type": "Question",
        "name": `Is there a discount code for the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": preLaunch
            ? `The ${paddle.brand} ${paddle.name} has not launched yet.`
            : effectiveAmountOff && effectiveAmountOff !== "$0"
            ? `Yes! Use code ${code} at checkout to save ${effectiveAmountOff} on the ${paddle.brand} ${paddle.name}.`
            : `Check Pickleball Playbook for the latest deals on the ${paddle.brand} ${paddle.name}.`,
        },
      },
      {
        "@type": "Question",
        "name": `What is the twist weight of the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": paddle.twistWeight > 0
            ? `The ${paddle.brand} ${paddle.name} has a twist weight of ${paddle.twistWeight}. ${paddle.twistWeight >= 6.5 ? "This is above average, providing excellent off-center stability." : paddle.twistWeight >= 5.8 ? "This is in the mid range, offering solid stability." : "This is on the lower end — center hits are rewarded, but off-center shots will be less forgiving."}`
            : `Twist weight data for the ${paddle.brand} ${paddle.name} is not yet available.`,
        },
      },
      {
        "@type": "Question",
        "name": `How heavy is the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": paddle.weight
            ? `The ${paddle.brand} ${paddle.name} weighs ${paddle.weight}. ${parseFloat(paddle.weight) >= 8.2 ? "This is on the heavier side, contributing to more power and stability." : parseFloat(paddle.weight) <= 7.7 ? "This is a lightweight paddle, ideal for players who want fast hand speed." : "This is a standard weight that suits most players."}`
            : `Weight data for the ${paddle.brand} ${paddle.name} is not yet available.`,
        },
      },
      {
        "@type": "Question",
        "name": `Is the ${paddle.brand} ${paddle.name} good for beginners?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": paddle.playStyle === "control"
            ? `Yes, the ${paddle.brand} ${paddle.name} is a good option for beginners. Its control-oriented design is forgiving and helps develop consistent shot placement.`
            : paddle.playStyle === "all-court"
            ? `Yes, the ${paddle.brand} ${paddle.name} works well for beginners. Its all-court design provides a balanced feel that adapts to any play style as you develop your game.`
            : `The ${paddle.brand} ${paddle.name} is a ${paddle.playStyle}-oriented paddle that may be better suited for intermediate to advanced players. Beginners may want to start with an all-court or control paddle.`,
        },
      },
      {
        "@type": "Question",
        "name": `What shape is the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} is a ${paddle.shape.toLowerCase()} shape paddle with a ${paddle.thickness} core. ${paddle.shape === "Elongated" ? "Elongated paddles provide extra reach and leverage for drives." : paddle.shape === "Widebody" ? "Widebody paddles offer a larger sweet spot and more forgiveness on off-center hits." : "Hybrid paddles balance reach and sweet spot size for versatile all-court play."}`,
        },
      },
      {
        "@type": "Question",
        "name": `How much does the ${paddle.brand} ${paddle.name} cost?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": preLaunch
            ? `The ${paddle.brand} ${paddle.name} has not launched yet.${paddle.price ? ` Its listed price is ${paddle.price}.` : ""}`
            : priceNum
            ? effectiveAmountOff && effectiveAmountOff !== "$0"
              ? `The ${paddle.brand} ${paddle.name} retails for ${paddle.price}. Use code ${code} at checkout to save ${effectiveAmountOff}, bringing it down to $${(priceNum - parseFloat(effectiveAmountOff.replace(/[^0-9.]/g, ""))).toFixed(2)}.`
              : `The ${paddle.brand} ${paddle.name} retails for ${paddle.price}. Check Pickleball Playbook for the latest deals and discount codes.`
            : `Check Pickleball Playbook for current pricing on the ${paddle.brand} ${paddle.name}.`,
        },
      },
      ...(paddle.balancePoint ? [{
        "@type": "Question",
        "name": `What is the balance point of the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} has a balance point of ${paddle.balancePoint} cm. ${paddle.balancePoint >= 24.5 ? "This is a head-heavy balance that boosts power on drives and overheads." : paddle.balancePoint <= 23 ? "This is a head-light balance that improves maneuverability and control at the net." : "This is a neutral balance point, offering a good mix of power and control."}`,
        },
      }] : []),
      ...(paddle.paddleLength || paddle.paddleWidth || paddle.handleLength ? [{
        "@type": "Question",
        "name": `What are the dimensions of the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": [
            paddle.paddleLength ? `Paddle length: ${paddle.paddleLength}` : null,
            paddle.paddleWidth  ? `width: ${paddle.paddleWidth}` : null,
            paddle.handleLength ? `handle length: ${paddle.handleLength}` : null,
          ].filter(Boolean).join(", ") + `. These dimensions give the ${paddle.brand} ${paddle.name} its characteristic feel and reach.`,
        },
      }] : []),
      ...(paddle.surface ? [{
        "@type": "Question",
        "name": `What surface does the ${paddle.brand} ${paddle.name} use?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} uses a ${paddle.surface} surface. This directly affects spin generation and ball dwell time.`,
        },
      }] : []),
      ...(paddle.coreType ? [{
        "@type": "Question",
        "name": `What core does the ${paddle.brand} ${paddle.name} have?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} features a ${paddle.coreType} core with a ${paddle.thickness} thickness. ${paddle.coreType.toLowerCase().includes("polymer") ? "Polymer honeycomb cores are the most common — they dampen vibration and offer a soft, controlled feel." : paddle.coreType.toLowerCase().includes("foam") ? "Foam cores offer a unique combination of power and pop-reduction for a quieter, controlled game." : `The ${paddle.coreType} core is engineered for optimal performance characteristics.`}`,
        },
      }] : []),
      ...(paddle.spinRpm ? [{
        "@type": "Question",
        "name": `What is the spin RPM of the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} generates ${paddle.spinRpm} RPM of topspin in lab testing. ${paddle.spinRpm >= 2000 ? "This is an elite spin rating — the textured surface excels at creating heavy topspin and slice." : paddle.spinRpm >= 1700 ? "This is an above-average spin rating, offering solid spin potential for attacking players." : "This is a moderate spin rating suitable for all-court play."}`,
        },
      }] : []),
      ...(paddle.exitSpeedMph ? [{
        "@type": "Question",
        "name": `What is the exit speed of the ${paddle.brand} ${paddle.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} has a lab-measured exit speed of ${paddle.exitSpeedMph} mph. ${paddle.exitSpeedMph >= 42 ? "This is a high exit speed — expect a lively, powerful response on drives." : paddle.exitSpeedMph >= 38 ? "This is a moderate exit speed, well-suited to all-court play." : "This is a lower exit speed, favoring control and touch over raw power."}`,
        },
      }] : []),
      ...(paddle.usapApproved !== undefined ? [{
        "@type": "Question",
        "name": `Is the ${paddle.brand} ${paddle.name} USAP approved?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": paddle.usapApproved
            ? `Yes, the ${paddle.brand} ${paddle.name} is USAP approved and legal for sanctioned tournament play.`
            : `The ${paddle.brand} ${paddle.name} is not currently listed as USAP approved. Check the official USAP paddle list before entering a sanctioned event.`,
        },
      }] : []),
      ...(paddle.manufacturing ? [{
        "@type": "Question",
        "name": `How is the ${paddle.brand} ${paddle.name} manufactured?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `The ${paddle.brand} ${paddle.name} uses ${paddle.manufacturing} manufacturing. This process directly affects the consistency, durability, and performance characteristics of the paddle.`,
        },
      }] : []),
    ],
  };

  // ── VideoObject schema ───────────────────────────────────────────────────
  // Emitted only when this paddle has a real YouTube review video. VideoObject
  // schema makes Google eligible to show a video thumbnail in the SERP for
  // this page — high-impact for click-through rate.
  const videoSchema = videoId
    ? {
        "@context": "https://schema.org",
        "@type": "VideoObject",
        name: `${paddle.brand} ${paddle.name} Pickleball Paddle Review`,
        description: `On-court review of the ${paddle.brand} ${paddle.name} — ${paddle.shape} shape, ${paddle.thickness} core${paddle.swingWeight ? `, swing weight ${paddle.swingWeight}` : ""}. Tested by Austin Hardy at Pickleball Playbook.`,
        thumbnailUrl: [`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`],
        uploadDate: paddle.addedAt,
        contentUrl: `https://www.youtube.com/watch?v=${videoId}`,
        embedUrl: `https://www.youtube.com/embed/${videoId}`,
        publisher: {
          "@type": "Organization",
          "@id": `${siteConfig.siteUrl}#organization`,
          name: "Pickleball Playbook",
          logo: { "@type": "ImageObject", url: `${siteConfig.siteUrl}/images/Logo.svg` },
        },
      }
    : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      {videoSchema && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoSchema) }} />
      )}

      <div className="min-h-screen pt-[156px] pb-16" style={{ background: "var(--flip-bg)" }}>

      {/* ── BREADCRUMBS ─────────────────────────────────────────────────── */}
      <nav className="container-xl pt-6 pb-4" aria-label="Breadcrumb">
        <ol className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider flex-wrap">
          <li>
            <Link href="/paddles" className="transition-colors hover:text-brand-400" style={{ color: "var(--flip-text-muted)" }}>
              Paddles
            </Link>
          </li>
          {paddle.playStyle && (
            <>
              <ChevronRight className="w-3 h-3" style={{ color: "var(--flip-text-muted)" }} />
              <li>
                <Link
                  href={`/paddles?playStyle=${paddle.playStyle}`}
                  className="transition-colors hover:text-brand-400"
                  style={{ color: "var(--flip-text-muted)" }}
                >
                  {STYLE_LABELS[paddle.playStyle] ?? paddle.playStyle}
                </Link>
              </li>
            </>
          )}
          <ChevronRight className="w-3 h-3" style={{ color: "var(--flip-text-muted)" }} />
          <li style={{ color: "var(--flip-text-head)" }}>{paddle.name}</li>
        </ol>
      </nav>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="container-xl pb-10">
        {/*
          Responsive 2-col layout:
          Mobile  → single column: [top-info] → [image] → [bottom-info]
          Desktop → 2 columns: image left (spans both rows) | info right
          Achieved with explicit lg:col-start / lg:row-start placement.
        */}
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16 lg:items-start">

          {/* ── TOP INFO (mobile: 1st, desktop: right col row 1) ── */}
          <div className="lg:col-start-2 lg:row-start-1 mb-5 lg:mb-0 lg:pt-2">

            {/* Reviewer line */}
            <Link
              href="/about"
              className="flex items-center gap-3 mb-5 group"
              aria-label="About Austin Hardy"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/Austin-head-shot.png"
                alt="Austin Hardy"
                className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                style={{ border: `2px solid ${mixColor(accent, 40)}` }}
              />
              <div>
                <p className="text-sm font-semibold transition-colors" style={{ color: "var(--flip-text-head)" }}>
                  Tested by <span style={{ color: accent }}>Austin Hardy</span>
                </p>
                <p className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
                  PPR Certified Coach &middot; Pro Player &middot; 12+ years coaching
                </p>
              </div>
            </Link>

            {/* Brand + pre-launch badges */}
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <p
                className="inline-block text-[11px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded"
                style={{ background: "transparent", color: "var(--flip-text-muted)", border: "1px solid var(--flip-card-border)" }}
              >
                {paddle.brand}
              </p>
              {preLaunch && (
                <span
                  className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full"
                  style={{
                    background: "var(--code-bg)",
                    color: "var(--code-text)",
                    border: "1px solid var(--code-border)",
                  }}
                >
                  {launchDateLong ? `Launches ${launchDateLong}` : "Not Launched Yet"}
                </span>
              )}
            </div>

            {/* H1 */}
            <h1
              className="volt-h1-compact text-4xl md:text-5xl font-extrabold tracking-tight leading-[1.05] mb-4"
              style={{ color: "var(--flip-text-head)" }}
            >
              {paddle.name} Pickleball Paddle Review + Discount Code
            </h1>

            {paddle.tagline && (
              <p className="text-lg font-light mb-3" style={{ color: "var(--flip-text-body)" }}>
                {paddle.tagline}
              </p>
            )}

            {/* Shape + Thickness + PlayStyle badges */}
            <div className="flex flex-wrap gap-2">
              <span
                className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full"
                style={{ background: "var(--flip-bg-card)", color: "var(--flip-text-head)", border: "1px solid var(--flip-card-border)" }}
              >
                {paddle.shape}
              </span>
              <span
                className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full"
                style={{ background: "var(--flip-bg-card)", color: "var(--flip-text-head)", border: "1px solid var(--flip-card-border)" }}
              >
                {paddle.thickness}
              </span>
              {paddle.playStyle && (
                <span
                  className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full"
                  style={{
                    background: "rgba(230,255,3,0.10)",
                    color: "var(--sk-a, #fb923c)",
                    border: "1px solid rgba(230,255,3,0.35)",
                  }}
                >
                  {STYLE_LABELS[paddle.playStyle] ?? paddle.playStyle}
                </span>
              )}
            </div>

            {/* ── Overall Rating ─────────────────────────────────────── */}
            {paddle.overallRating !== undefined && (
              <div
                className="mt-5 rounded-2xl p-4"
                style={{
                  background: "rgba(var(--sk-a-rgb, 74,222,128), 0.06)",
                  border: "1px solid rgba(var(--sk-a-rgb, 74,222,128), 0.2)",
                }}
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <div
                      style={{
                        fontFamily: "var(--font-jetbrains-mono)",
                        fontSize: "clamp(2.2rem, 5vw, 2.8rem)",
                        fontWeight: 800,
                        lineHeight: 1,
                        color: "var(--sk-a, #4ade80)",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {paddle.overallRating.toFixed(1)}
                      <span style={{ fontSize: "1rem", fontWeight: 600, color: "rgba(var(--sk-a-rgb, 74,222,128), 0.6)" }}>/10</span>
                    </div>
                    <p
                      style={{
                        fontFamily: "var(--font-jetbrains-mono)",
                        fontSize: "9px",
                        fontWeight: 600,
                        letterSpacing: "0.14em",
                        textTransform: "uppercase",
                        color: "rgba(var(--sk-a-rgb, 74,222,128), 0.5)",
                        marginTop: 3,
                      }}
                    >
                      Expert Score · Scale 6–8.5
                    </p>
                  </div>
                  {paddle.verdict && (
                    <div
                      className="border-l pl-4"
                      style={{ borderColor: "rgba(var(--sk-a-rgb, 74,222,128), 0.2)" }}
                    >
                      <p
                        className="text-xs font-extrabold uppercase tracking-widest mb-1"
                        style={{ color: "rgba(var(--sk-a-rgb, 74,222,128), 0.7)" }}
                      >
                        Why we recommend it
                      </p>
                      <p
                        className="text-sm leading-relaxed"
                        style={{ color: "var(--flip-text-body)" }}
                      >
                        {paddle.verdict}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Pro Players */}
            {paddle.proPlayers && paddle.proPlayers.length > 0 && (
              <div className="mt-4">
                <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--flip-text-muted)" }}>
                  Played by
                </p>
                <div className="flex flex-wrap gap-2">
                  {paddle.proPlayers.map((name) => {
                    const img = PRO_PLAYER_IMAGES[name];
                    return (
                      <span
                        key={name}
                        className="inline-flex items-center gap-2 text-xs font-semibold pl-1 pr-3 py-1 rounded-full"
                        style={{
                          background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.1 * var(--sk-k, 1)))",
                          color: "var(--sk-a, #5a9df9)",
                          border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.25 * var(--sk-k, 1)))",
                        }}
                      >
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={img}
                            alt={name}
                            className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                            style={{ border: "1.5px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.4 * var(--sk-k, 1)))" }}
                          />
                        ) : (
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="rounded-full flex-shrink-0" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.2 * var(--sk-k, 1)))" }}>
                            <circle cx="12" cy="12" r="12" fill="rgba(var(--sk-a-rgb, 90,157,249), calc(0.15 * var(--sk-k, 1)))" />
                            <circle cx="12" cy="9" r="3.5" fill="var(--sk-a, #5a9df9)" opacity="0.7" />
                            <path d="M5 20c0-3.866 3.134-7 7-7s7 3.134 7 7" stroke="var(--sk-a, #5a9df9)" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
                          </svg>
                        )}
                        {name}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stars + external review badge — placed here so they sit immediately below tags with no grid-row gap */}
            <div className="flex items-center gap-x-4 gap-y-2 flex-wrap mt-4 mb-2">
              <PaddleStarRating paddleId={paddle.id} paddleName={`${paddle.brand} ${paddle.name}`} />
              {getReviewSource(paddle.slug) && <ExternalReviewBadge paddleSlug={paddle.slug} />}
            </div>

            {/* Thumbs + views */}
            <div className="flex items-center gap-x-4 gap-y-2 flex-wrap mb-4">
              <ReactionButtons paddleId={paddle.id} />
              <ViewCounter slug={paddle.slug} type="paddle" />
            </div>

            {/* Mobile-only paddle image — sits between thumbs and buy card */}
            <div className="block lg:hidden mb-5">
              {paddle.image ? (
                <PaddleGallery
                  mainImage={paddle.image}
                  alt={`${paddle.brand} ${paddle.name} ${paddle.shape} ${paddle.thickness} pickleball paddle`}
                  additionalImages={galleryImages}
                  badge={paddle.badge}
                  heroName={paddle.name}
                  accentColor={accent}
                />
              ) : null}
            </div>

            {/* Price + promo code card */}
            <div
              className="rounded-2xl p-4 mb-5 relative overflow-hidden"
              style={{
                background: "var(--flip-bg-card)",
                border: "1px solid var(--flip-card-border)",
              }}
            >
              <div className="flex items-center justify-between gap-4 mb-4">
                <div className="flex items-baseline gap-2 flex-wrap">
                  {paddle.price && (
                    <>
                      {discountedPrice ? (
                        <>
                          <span className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--code-text)" }}>
                            {discountedPrice}
                          </span>
                          <span className="text-base font-semibold line-through" style={{ color: "var(--flip-text-muted)" }}>
                            {paddle.price}
                          </span>
                        </>
                      ) : (
                        <span className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--flip-text-head)" }}>
                          {paddle.price}
                        </span>
                      )}
                    </>
                  )}
                  {discountedPrice && paddle.price && (() => {
                    const retail = parseFloat(paddle.price.replace(/[^0-9.]/g, ""));
                    const sale   = parseFloat(discountedPrice.replace(/[^0-9.]/g, ""));
                    if (isNaN(retail) || isNaN(sale) || retail <= sale) return null;
                    const saved = retail - sale;
                    return (
                      <span className="text-xs font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(var(--sk-a-rgb, 74,222,128), 0.12)", color: "var(--sk-a, #4ade80)" }}>
                        Save ${saved.toFixed(0)}
                      </span>
                    );
                  })()}
                </div>
                {!paddle.notLaunched && (
                <div className="text-right flex-shrink-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest font-mono mb-1" style={{ color: "var(--flip-text-muted)" }}>
                    Code
                  </p>
                  {noCode ? (
                    <div
                      className="inline-flex items-center px-3 py-1.5 rounded-lg"
                      style={{ border: "2px dashed var(--flip-card-border)", background: "var(--flip-bg)" }}
                    >
                      <span className="font-mono font-bold text-xs tracking-wide" style={{ color: "var(--flip-text-muted)" }}>
                        Use Link
                      </span>
                    </div>
                  ) : (
                    <DiscountCodeBox code={code} giftCard={giftCard} giftCardAmount={paddle.giftCardAmount} savings={savings} compact />
                  )}
                </div>
                )}
              </div>

              {preLaunch ? (
                <>
                  <button
                    disabled
                    className="flex items-center justify-center gap-2 w-full font-bold text-base py-4 rounded-full cursor-not-allowed"
                    style={{ background: "var(--flip-bg-card)", color: "var(--flip-text-muted)", border: "1px dashed var(--code-border)" }}
                    aria-label={launchDateLong ? `${paddle.brand} ${paddle.name} launches ${launchDateLong}` : `${paddle.brand} ${paddle.name} has not launched yet`}
                  >
                    {launchDateLong ? `Coming Soon · ${launchDateLong}` : "Not Launched Yet"}
                  </button>
                  {paddle.launchAt && (
                    <div className="mt-4">
                      <LaunchCountdown launchAt={paddle.launchAt} />
                    </div>
                  )}
                </>
              ) : hasLink ? (
                <AffiliateBuyButton
                  href={effectiveDiscountLink}
                  code={noCode ? undefined : code}
                  className="flex items-center justify-between w-full font-bold text-base py-4 px-6 rounded-full transition-all duration-200 active:scale-[0.98]"
                  style={buyButtonStyle}
                  ariaLabel={noCode ? `Buy ${paddle.brand} ${paddle.name}` : `Buy ${paddle.brand} ${paddle.name} with discount code ${code}`}
                >
                  {buyAtLabel(paddle.brand)}
                  <ArrowRight className="w-5 h-5" />
                </AffiliateBuyButton>
              ) : (
                <button
                  disabled
                  className="flex items-center justify-center gap-2 w-full font-bold text-base py-4 rounded-full cursor-not-allowed"
                  style={{ background: "var(--flip-bg-card)", color: "var(--flip-text-muted)", border: "1px solid var(--flip-card-border)" }}
                >
                  Link Coming Soon
                </button>
              )}
              {hasLink && noCode && (
                <p className="text-xs mt-3 text-center leading-relaxed" style={{ color: "var(--flip-text-muted)" }}>
                  Click link to <strong style={{ color: "var(--code-text)" }}>support Playbook Reviews</strong>
                </p>
              )}
              {!paddle.notLaunched && (
              <p className="text-[11px] mt-1.5 text-center" style={{ color: "var(--flip-text-faint)" }}>
                Affiliate links. We may earn a commission — it never affects our ratings.
              </p>
              )}
            </div>

            {/* Action row */}
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                href={`/compare?paddles=${paddle.slug}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors hover:border-brand-400"
                style={{ borderColor: "var(--flip-card-border)", color: "var(--flip-text-head)" }}
              >
                Compare
              </Link>
              {paddle.seriesSlug && (
                <Link
                  href={`/series/${paddle.seriesSlug}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
                  style={{ background: mixColor(accent, 13), color: accent, border: `1px solid ${mixColor(accent, 27)}` }}
                >
                  View All Shapes <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

          </div>

          {/* ── IMAGE (desktop: left col sticky; hidden on mobile — mobile copy is inside TOP INFO above) ── */}
          <div className="hidden lg:block lg:col-start-1 lg:row-start-1 lg:sticky lg:top-[calc(var(--topbar-h,72px)+16px)] lg:self-start">
            {paddle.image ? (
              <PaddleGallery
                mainImage={paddle.image}
                alt={`${paddle.brand} ${paddle.name} ${paddle.shape} ${paddle.thickness} pickleball paddle`}
                additionalImages={galleryImages}
                badge={paddle.badge}
                heroName={paddle.name}
                accentColor={accent}
              />
            ) : (
              /* No image placeholder */
              <div
                className="rounded-3xl flex flex-col items-center justify-center border w-full"
                style={{
                  background: "var(--flip-bg-card)",
                  borderColor: "var(--flip-card-border)",
                  aspectRatio: "1 / 1",
                }}
              >
                <svg viewBox="0 0 120 160" fill="none" className="w-32 h-auto mb-4 opacity-20" aria-hidden="true">
                  <rect x="5" y="5" width="110" height="115" rx="55" fill="var(--sk-a, #60a5fa)" />
                  <rect x="45" y="116" width="30" height="40" rx="15" fill="var(--sk-ink, #11295f)" />
                </svg>
                <p className="text-sm font-medium" style={{ color: "var(--flip-text-muted)" }}>
                  Image coming soon
                </p>
              </div>
            )}
          </div>

        </div>
      </section>

      {/* ── VIDEO STRIP — immediately below buy button ────────────────────── */}
      {(() => {
        const videos: { id: string; label: string }[] = [];
        if (videoId) videos.push({ id: videoId, label: "Full Review" });
        [
          ...(paddle.featuredReviewUrl ? [paddle.featuredReviewUrl] : []),
          ...(paddle.featuredReviewUrls ?? []),
        ].forEach((url, i) => {
          const m = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
          if (m?.[1]) videos.push({ id: m[1], label: i === 0 && !videoId ? "Full Review" : "Also Reviewed" });
        });
        return videos.length > 0 ? (
          <PaddleVideoStrip
            videos={videos}
            paddleName={`${paddle.brand} ${paddle.name}`}
            paddleSlug={paddle.slug}
          />
        ) : null;
      })()}

      {/* ── TAB NAVIGATION ─────────────────────────────────────────────── */}
      <PaddleDetailTabs />

      {/* ── PERFORMANCE & SPECS (tab: specs) ───────────────────────────── */}
      <section id="specs" className="py-8">
        <div className="container-xl">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

            {/* Main content — 2 cols */}
            <div className="lg:col-span-2 space-y-10">

              {/* Austin's Take */}
              {blogPost && (
                <div
                  className="rounded-2xl p-6 md:p-8"
                  style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                >
                  <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--flip-text-muted)" }}>
                    Austin&apos;s Take
                  </p>
                  <div className="flex items-start gap-3 mb-4">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))" }}>
                      <User className="w-4 h-4" style={{ color: "var(--sk-a, #60a5fa)" }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold" style={{ color: "var(--flip-text-head)" }}>Austin Hardy</p>
                    </div>
                  </div>
                  {/* Show first paragraph or verdict as summary */}
                  {blogPost.sections.slice(0, 3).map((section: BlogSection, i: number) => {
                    if (section.type === "p") return (
                      <p key={i} className="text-sm leading-relaxed mb-3" style={{ color: "var(--flip-text-body)" }}>
                        {section.text}
                      </p>
                    );
                    if (section.type === "verdict") return (
                      <div
                        key={i}
                        className="rounded-xl p-4 mt-4"
                        style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.28 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))" }}
                      >
                        <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--sk-a, #60a5fa)" }}>
                          Verdict
                        </p>
                        <p className="text-sm font-semibold leading-relaxed" style={{ color: "var(--flip-text-head)" }}>
                          {section.text}
                        </p>
                      </div>
                    );
                    return null;
                  })}
                  <Link
                    href={`/blog/${blogPost.slug}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold mt-4 transition-colors hover:text-[var(--sk-a,#5a9df9)]"
                    style={{ color: "var(--sk-a, #60a5fa)" }}
                  >
                    Read full review <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {/* Performance ratings */}
              {paddle.ratings && (
                <div
                  className="rounded-2xl p-6 md:p-8"
                  style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                >
                  <div className="flex items-center gap-2 mb-6">
                    <BarChart2 className="w-5 h-5" style={{ color: "var(--sk-a, #60a5fa)" }} />
                    <h2 className="text-xl font-extrabold" style={{ color: "var(--flip-text-head)" }}>
                      Performance Profile
                    </h2>
                  </div>
                  <div className="space-y-6">
                    <PerformanceBar label="Power"      value={paddle.ratings.power}     />
                    <PerformanceBar label="Spin"       value={paddle.ratings.spin}      />
                    <PerformanceBar label="Pop"        value={paddle.ratings.pop}       />
                    <PerformanceBar label="Hand Speed" value={paddle.ratings.handSpeed} />
                    <PerformanceBar label="Control"    value={paddle.ratings.control}   />
                  </div>
                </div>
              )}

              {/* Weight & Balance, Feel Map, Specifications — blurred until specsComingSoon clears */}
              <div className={paddle.specsComingSoon ? "relative pointer-events-none select-none" : undefined}>
                {paddle.specsComingSoon && (
                  <div
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-2xl"
                    style={{
                      backdropFilter: "blur(10px)",
                      WebkitBackdropFilter: "blur(10px)",
                      background: "rgba(11,11,11,0.65)",
                      border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.18 * var(--sk-k, 1)))",
                    }}
                  >
                    <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #5a9df9)" }}>
                      Pickleball Apes
                    </p>
                    <p className="text-xl font-extrabold text-center px-6" style={{ color: "var(--flip-text-head)" }}>
                      More Information Coming Soon
                    </p>
                  </div>
                )}

              {/* Weight & Balance — spec bars vs catalog avg */}
              <WeightBalanceSection
                paddle={paddle}
                catalogSwingWeight={catalog.swingWeight}
                catalogTwistWeight={catalog.twistWeight}
                catalogWeight={catalog.weight}
                paddleCount={paddles.length}
              />

              {/* Balance Point */}
              {typeof paddle.balancePoint === "number" && (
                <BalancePointSpec paddle={paddle} />
              )}

              {/* Feel Map */}
              {typeof paddle.feelX === "number" && typeof paddle.feelY === "number" && (
                <PaddleFeelMap
                  feelX={paddle.feelX}
                  feelY={paddle.feelY}
                  paddleName={`${paddle.brand} ${paddle.name}`}
                />
              )}

              {/* X-ray slider */}
              {paddle.xrayImage && paddle.image && (
                <XraySlider
                  compact
                  exteriorImage={paddle.image}
                  xrayImage={paddle.xrayImage}
                  alt={`${paddle.brand} ${paddle.name}`}
                  exteriorScale={paddle.xrayExteriorScale ?? 1.9}
                />
              )}

              {/* Specifications card */}
              {(() => {
                const dimensionRows = [
                  paddle.shape         && { label: "Shape",         value: paddle.shape },
                  paddle.gripSize      && { label: "Grip Size",     value: paddle.gripSize },
                  paddle.thickness     && { label: "Core Thickness", value: paddle.thickness },
                  paddle.surface       && { label: "Surface",       value: paddle.surface },
                  paddle.coreType      && { label: "Core Type",     value: paddle.coreType },
                  paddle.manufacturing && { label: "Manufacturing", value: paddle.manufacturing },
                  paddle.deflection    && { label: "Deflection",    value: paddle.deflection },
                ].filter(Boolean) as { label: string; value: string }[];

                const categoryRows = [
                  paddle.generation    && { label: "Generation",    value: paddle.generation },
                  paddle.yearReleased  && { label: "Year Released", value: paddle.yearReleased },
                  paddle.playStyle     && { label: "Play Style",    value: STYLE_LABELS[paddle.playStyle] ?? paddle.playStyle },
                  paddle.usapApproved !== undefined && { label: "USAP Approved", value: paddle.usapApproved ? "Yes" : "Pending" },
                ].filter(Boolean) as { label: string; value: string }[];

                // Skip the card if only Shape + Core Thickness with no categories.
                if (dimensionRows.length <= 2 && categoryRows.length === 0) return null;

                return (
                  <div
                    className="rounded-2xl p-6 md:p-8"
                    style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                  >
                    <h2 className="text-xl font-extrabold mb-6" style={{ color: "var(--flip-text-head)" }}>
                      Specifications
                    </h2>

                    {dimensionRows.length > 0 && (
                      <>
                        <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--flip-text-muted)" }}>
                          Dimensions
                        </p>
                        <div className="mb-6">
                          {dimensionRows.map((row, i) => (
                            <SpecRow
                              key={row.label}
                              label={row.label}
                              value={row.value}
                              last={i === dimensionRows.length - 1}
                            />
                          ))}
                        </div>
                      </>
                    )}

                    {/* Edge view — paddle held sideways, shows core thickness + grip profile */}
                    {paddle.edgeImage && (
                      <div className="mb-6 flex items-start gap-5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={paddle.edgeImage}
                          alt={`${paddle.brand} ${paddle.name} side view showing core thickness`}
                          className="object-contain flex-shrink-0"
                          style={{
                            height: 480,
                            width: "auto",
                            filter: "drop-shadow(0 12px 32px rgba(0,0,0,0.35))",
                          }}
                        />
                        <div className="flex flex-col justify-center gap-2 py-2">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]" style={{ color: "var(--flip-text-muted)" }}>
                            Core Thickness
                          </p>
                          {paddle.thickness && (
                            <span
                              className="text-2xl font-extrabold"
                              style={{ color: "var(--flip-text-head)" }}
                            >
                              {paddle.thickness}
                            </span>
                          )}
                          <p className="text-xs leading-relaxed mt-1" style={{ color: "var(--flip-text-muted)" }}>
                            Side profile shows core depth &amp; grip taper
                          </p>
                        </div>
                      </div>
                    )}

                    {categoryRows.length > 0 && (
                      <>
                        <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--flip-text-muted)" }}>
                          Categories
                        </p>
                        <div>
                          {categoryRows.map((row, i) => (
                            <SpecRow
                              key={row.label}
                              label={row.label}
                              value={row.value}
                              last={i === categoryRows.length - 1}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
              </div>{/* end specsComingSoon wrapper */}
            </div>

            {/* Sidebar — sticky, hidden on mobile (price already in hero) */}
            <div className="hidden lg:block space-y-6 lg:sticky lg:top-[140px] self-start">

              {/* Rotating featured paddle thumbnails */}
              <PaddleAdSidebar excludeSlug={paddle.slug} />

              {/* Featured gear panel — replaces the old duplicate price/buy card. */}
              {/* Weighted toward the Titan Ball Machine (60% of paddles); other 40% */}
              {/* rotate through remaining gear. Deterministic per paddle.id. */}
              <FeaturedGearPanel paddleId={paddle.id} />

              {/* Featured in guides */}
              <div
                className="rounded-2xl p-5"
                style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
              >
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--flip-text-muted)" }}>
                  Featured In Our Guides
                </p>
                <Link
                  href="/best-pickleball-paddles"
                  className="text-sm font-semibold transition-colors hover:text-[var(--sk-a,#5a9df9)]"
                  style={{ color: "var(--sk-a, #60a5fa)" }}
                >
                  Best Pickleball Paddles (2026) &rarr;
                </Link>
              </div>

              {/* Recommended Gear */}
              <div
                className="rounded-2xl p-5"
                style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
              >
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--sk-a, #60a5fa)" }}>
                  Recommended Gear
                </p>
                <div className="space-y-4">
                  {featuredGear.map((gear) => (
                    <a
                      key={gear.id}
                      href={gear.link}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="flex items-center gap-3 group"
                    >
                      {gear.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={gear.image}
                          alt={gear.name}
                          className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                          style={{ background: "var(--product-bg-base)" }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate group-hover:text-[var(--sk-a,#5a9df9)] transition-colors" style={{ color: "var(--flip-text-head)" }}>
                          {gear.brand ? `${gear.brand} ` : ""}{gear.name}
                        </p>
                        <p className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
                          {gear.price}{gear.badge ? ` · ${gear.badge}` : ""}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
                <Link
                  href="/gear"
                  className="inline-flex items-center gap-1 text-xs font-semibold mt-4 transition-colors hover:text-[var(--sk-a,#5a9df9)]"
                  style={{ color: "var(--sk-a, #60a5fa)" }}
                >
                  View all gear <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {/* Newsletter */}
              <SubstackCard variant="inline" />
            </div>
          </div>
        </div>
      </section>


      {/* ── FEATURE IMAGES (MOI weights, Shark Tooth, etc.) — only shown when features have body text ─────────────── */}
      {paddle.featureImages && paddle.featureImages.some(f => f.body?.trim()) && (
        <PaddleFeatureImages
          features={paddle.featureImages}
          brand={paddle.brand}
          name={paddle.name}
        />
      )}

      {/* ── WHO IT'S FOR — only shown when real review-sourced reasons exist ── */}
      {paddle.buyReasons && paddle.buyReasons.length > 0 && (
      <section id="who" className="py-8" style={{ background: "var(--flip-bg-card)" }}>
        <div className="container-xl max-w-3xl mx-auto">
          <WhoItsFor paddle={paddle} />

          {/* Buy CTA */}
          {hasLink && !preLaunch && (
            <div
              className="rounded-2xl p-5 mt-8 flex items-center justify-between flex-wrap gap-4"
              style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.23 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))" }}
            >
              <p className="text-sm font-semibold" style={{ color: "var(--flip-text-head)" }}>
                {noCode
                  ? "Ready to buy? Use our link to support Playbook Reviews."
                  : <>Ready to buy? Use code <strong style={{ color: "var(--sk-a, #60a5fa)" }}>{code}</strong> for a discount.</>}
              </p>
              <a
                href={effectiveDiscountLink}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97]"
                style={buyButtonStyle}
              >
                Buy at {paddle.brand}
              </a>
            </div>
          )}
        </div>
      </section>
      )}

      {/* ── FEATURED GEAR ──────────────────────────────────────────────── */}
      <section className="py-16">
        <div className="container-xl">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-extrabold" style={{ color: "var(--flip-text-head)" }}>
              Gear We Recommend
            </h2>
            <Link
              href="/gear"
              className="inline-flex items-center gap-1 text-sm font-semibold transition-colors hover:text-[var(--sk-a,#5a9df9)]"
              style={{ color: "var(--sk-a, #60a5fa)" }}
            >
              All Gear <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {featuredGear.map((gear) => (
              <a
                key={gear.id}
                href={gear.link}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="group rounded-2xl overflow-hidden transition-all hover:scale-[1.02]"
                style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
              >
                {gear.image && (
                  <div
                    className="aspect-[16/10] relative overflow-hidden"
                    style={{
                      background:
                        "radial-gradient(circle at 50% 35%, var(--product-bg-spotlight) 0%, var(--product-bg-base) 100%)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={gear.image}
                      alt={gear.name}
                      className="w-full h-full object-contain p-4"
                    />
                    {gear.badge && (
                      <span
                        className="absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full text-white"
                        style={{ background: "var(--sk-fill, #0a64bc)" }}
                      >
                        {gear.badge}
                      </span>
                    )}
                  </div>
                )}
                <div className="p-4">
                  <p className="text-sm font-bold group-hover:text-[var(--sk-a,#5a9df9)] transition-colors" style={{ color: "var(--flip-text-head)" }}>
                    {gear.brand ? `${gear.brand} ` : ""}{gear.name}
                  </p>
                  <p className="text-xs mt-1 line-clamp-2" style={{ color: "var(--flip-text-muted)" }}>
                    {gear.subtitle}
                  </p>
                  {gear.price && (
                    <p className="text-sm font-bold mt-2" style={{ color: "var(--sk-a, #60a5fa)" }}>
                      {gear.price}
                    </p>
                  )}
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW WE TESTED THIS PADDLE ─────────────────────────────────────── */}
      {/* E-E-A-T signal block. Tells reader + Google exactly how this paddle */}
      {/* was reviewed, and routes link weight to the /how-we-test methodology. */}
      <TestingMethodologyBlock brand={paddle.brand} name={paddle.name} />

      {/* ── HOW IT COMPARES ───────────────────────────────────────────────── */}
      <section className="py-8">
        <div className="container-xl">
          <h2 className="text-2xl font-extrabold mb-1" style={{ color: "var(--flip-text-head)" }}>
            How {paddle.name} Compares
          </h2>
          <p className="text-sm mb-6" style={{ color: "var(--flip-text-muted)" }}>
            Click any paddle for a full head-to-head spec breakdown.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {related.map((p) => {
              const matchup = canonicalMatchup(paddle.slug, p.slug);
              return (
                <PaddleMiniCard
                  key={p.id}
                  paddle={p}
                  href={`/compare/${matchup}`}
                  actionLabel="Compare →"
                />
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap gap-4 text-sm" style={{ color: "var(--flip-text-muted)" }}>
            <span>See all <Link href="/compare" className="font-bold hover:text-[var(--sk-a,#5a9df9)]" style={{ color: "var(--sk-a, #60a5fa)" }}>head-to-head comparisons →</Link></span>
            <span>Or browse <Link href={`/paddles/${paddle.slug}/alternatives`} className="font-bold hover:text-[var(--sk-a,#5a9df9)]" style={{ color: "var(--sk-a, #60a5fa)" }}>all {paddle.name} alternatives →</Link></span>
          </div>
        </div>
      </section>

      {/* ── ALSO FROM THIS BRAND ──────────────────────────────────────────── */}
      {sameBrandPaddles.length >= 2 && (
        <section className="py-8" style={{ background: "var(--flip-bg-card)" }}>
          <div className="container-xl">
            <h2 className="text-2xl font-extrabold mb-2" style={{ color: "var(--flip-text-head)" }}>
              Also From {paddle.brand}
            </h2>
            <p className="text-sm mb-6" style={{ color: "var(--flip-text-muted)" }}>
              Other paddles in the {paddle.brand} lineup — different shapes, cores, and price points to consider.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {sameBrandPaddles.map((p) => (
                <PaddleMiniCard key={p.id} paddle={p} />
              ))}
            </div>
            {brandRecord && (
              <div className="mt-6 text-sm" style={{ color: "var(--flip-text-muted)" }}>
                Browse the full <Link href={`/brands/${brandRecord.slug}`} className="font-bold hover:text-[var(--sk-a,#5a9df9)]" style={{ color: "var(--sk-a, #60a5fa)" }}>{paddle.brand} brand page →</Link>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── FEEL (tab: feel) ──────────────────────────────────────────────── */}
      <section id="feel" className="py-8" style={{ background: "var(--flip-bg-card)" }}>
        <div className="container-xl max-w-4xl mx-auto">
          <h2 className="text-2xl font-extrabold mb-5" style={{ color: "var(--flip-text-head)" }}>
            Playing Feel
          </h2>
          <div
            className="rounded-2xl overflow-hidden"
            style={{ background: "var(--flip-bg)", border: "1px solid var(--flip-card-border)" }}
          >
            <div className="grid grid-cols-1 md:grid-cols-2">
              {/* Left — paddle image + play style badge */}
              <div
                className="relative flex items-center justify-center p-8"
                style={{ background: "var(--flip-bg-card)" }}
              >
                {paddle.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={paddle.image}
                    alt={`${paddle.brand} ${paddle.name} feel`}
                    className="w-full max-w-[220px] h-auto object-contain"
                  />
                )}
                {paddle.playStyle && (
                  <span
                    className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs font-bold uppercase tracking-wider px-4 py-1.5 rounded-full"
                    style={{
                      background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))",
                      color: "var(--sk-a, #60a5fa)",
                      border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.3 * var(--sk-k, 1)))",
                      backdropFilter: "blur(8px)",
                    }}
                  >
                    {STYLE_LABELS[paddle.playStyle] ?? paddle.playStyle}
                  </span>
                )}
              </div>

              {/* Right — feel description + mini spec bars */}
              <div className="p-6 md:p-8 space-y-5">
                {paddle.description ? (
                  <p className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                    {paddle.description}
                  </p>
                ) : (
                  <p className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                    The {paddle.brand} {paddle.name} is a {paddle.thickness} {paddle.shape.toLowerCase()} paddle
                    weighing {paddle.weight}{paddle.swingWeight > 0 ? ` with a swing weight of ${paddle.swingWeight}` : ""}{paddle.twistWeight > 0 ? ` and twist weight of ${paddle.twistWeight}` : ""}.
                    {paddle.playStyle === "power" && " Expect a firm, powerful feel with pop on drives and serves. The higher swing weight delivers momentum through contact, rewarding full swings."}
                    {paddle.playStyle === "control" && " Expect a soft, controlled feel that shines at the kitchen line. Dinks and resets feel plush, with excellent touch on drop shots."}
                    {paddle.playStyle === "all-court" && " Expect a balanced feel that handles dinks, drives, and everything in between. Neither too stiff nor too soft — it adapts to your game."}
                    {paddle.playStyle === "spin" && " Expect a textured surface with heavy bite on the ball. Topspin drives and angled dinks are where this paddle excels."}
                  </p>
                )}

              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── BLOG REVIEW (full) ──────────────────────────────────────────── */}
      {blogPost && (
        <section className="py-8" style={{ background: "var(--flip-bg-card)" }}>
          <div className="container-xl max-w-3xl mx-auto">

            <div className="flex items-center gap-2 mb-8">
              <BookOpen className="w-5 h-5" style={{ color: "var(--sk-a, #60a5fa)" }} />
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #60a5fa)" }}>
                Written Review
              </p>
            </div>

            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-6" style={{ color: "var(--flip-text-head)" }}>
              {blogPost.title}
            </h2>

            <article>
              {blogPost.sections.map((section: BlogSection, i: number) => {
                if (section.type === "h2") return (
                  <h3 key={i} className="text-lg font-extrabold mt-7 mb-3" style={{ color: "var(--flip-text-head)" }}>
                    {section.text}
                  </h3>
                );
                if (section.type === "p") return (
                  <p key={i} className="text-base leading-relaxed mb-4" style={{ color: "var(--flip-text-body, var(--text-primary))" }}>
                    {section.text}
                  </p>
                );
                if (section.type === "ul") return (
                  <ul key={i} className="mb-4 space-y-1.5 pl-1">
                    {section.items?.map((item, j) => (
                      <li key={j} className="flex items-start gap-2 text-sm" style={{ color: "var(--flip-text-body, var(--text-primary))" }}>
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--sk-fill, #0a64bc)" }} />
                        {item}
                      </li>
                    ))}
                  </ul>
                );
                if (section.type === "verdict") return (
                  <div
                    key={i}
                    className="rounded-2xl p-5 my-6"
                    style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.28 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))" }}
                  >
                    <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--sk-a, #60a5fa)" }}>
                      Verdict
                    </p>
                    <p className="text-base font-semibold leading-relaxed" style={{ color: "var(--flip-text-head)" }}>
                      {section.text}
                    </p>
                  </div>
                );
                return null;
              })}
            </article>

            <div className="mt-8 pt-6" style={{ borderTop: "1px solid var(--flip-divider)" }}>
              <Link
                href={`/blog/${blogPost.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold transition-colors hover:text-[var(--sk-a,#5a9df9)]"
                style={{ color: "var(--sk-a, #60a5fa)" }}
              >
                Read full review post <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ── FAQ SECTION (SEO) ──────────────────────────────────────────── */}
      <section id="discussion" className="py-8" style={{ background: "var(--flip-bg-card)" }}>
        <div className="container-xl max-w-3xl mx-auto">
          {/* Portal target for CommunityReviews — rendered by PaddleStarRating */}
          <div id="community-reviews" className="mb-8" style={{ scrollMarginTop: "160px" }} />

          <h2 className="text-2xl font-extrabold mb-6" style={{ color: "var(--flip-text-head)" }}>
            Frequently Asked Questions
          </h2>
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold mb-2" style={{ color: "var(--flip-text-head)" }}>
                What is the swing weight of the {paddle.brand} {paddle.name}?
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                {paddle.swingWeight > 0
                  ? `The ${paddle.brand} ${paddle.name} has a swing weight of ${paddle.swingWeight}, which is ${paddle.swingWeight > catalog.swingWeight.avg ? "above" : paddle.swingWeight < catalog.swingWeight.avg * 0.97 ? "below" : "near"} the catalog average of ${catalog.swingWeight.avg}.`
                  : `Swing weight data for the ${paddle.brand} ${paddle.name} is not yet available. Check back soon.`}
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold mb-2" style={{ color: "var(--flip-text-head)" }}>
                Who should buy the {paddle.brand} {paddle.name}?
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                The {paddle.brand} {paddle.name} is a {paddle.shape.toLowerCase()} {paddle.thickness} paddle best suited for {paddle.playStyle === "all-court" ? "all-court players who want a versatile, balanced paddle" : paddle.playStyle === "power" ? "power-oriented players who want pop and drive on their shots" : paddle.playStyle === "control" ? "control-focused players who want touch and precision at the kitchen" : "spin-heavy players who rely on surface texture and paddle angle"}.
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold mb-2" style={{ color: "var(--flip-text-head)" }}>
                Is there a discount code for the {paddle.brand} {paddle.name}?
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                {preLaunch
                  ? `The ${paddle.brand} ${paddle.name} has not launched yet. Once it goes on sale, check back here for the discount code.`
                  : effectiveAmountOff && effectiveAmountOff !== "$0"
                  ? `Yes! Use code ${code} at checkout to save ${effectiveAmountOff} on the ${paddle.brand} ${paddle.name}. This code is verified and active.`
                  : `Check Pickleball Playbook regularly for the latest deals and discount codes for the ${paddle.brand} ${paddle.name}.`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── RELATED GUIDES ────────────────────────────────────────────────── */}
      <section className="py-8">
        <div className="container-xl max-w-5xl mx-auto">
          <RelatedGuidesBlock
            slugs={guidesForPaddle(paddle)}
            eyebrow="Learn"
            title="Helpful Guides for This Paddle"
          />
        </div>
      </section>

      {/* ── NEWSLETTER ────────────────────────────────────────────────────── */}
      <section className="py-8">
        <div className="container-xl max-w-3xl mx-auto">
          <SubstackCard variant="banner" />
        </div>
      </section>

    </div>

    {/* ── STICKY BOTTOM BAR ─────────────────────────────────────────────── */}
    <StickyBottomBar
      name={paddle.name}
      brand={paddle.brand}
      price={discountedPrice ?? paddle.price}
      discountLink={effectiveDiscountLink}
      slug={paddle.slug}
      code={noCode ? undefined : code}
      preLaunch={preLaunch}
      launchAt={paddle.launchAt}
      paddleId={paddle.id}
      buyStyle={buyButtonStyle}
    />
    <RatePromptBar paddleId={paddle.id} paddleName={`${paddle.brand} ${paddle.name}`} />
    </>
  );
}
