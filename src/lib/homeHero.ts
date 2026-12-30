import type { Paddle, ReviewGroup } from "@/types";
import { siteConfig } from "@/config/site";
import { isPreLaunch, isTempSaleActive } from "@/lib/launchStatus";
import { buyAtLabel } from "@/lib/buyAtLabel";

export interface HeroOffer {
  slug: string;
  brand: string;
  name: string;
  shape: string;
  image: string;
  price: string | null;      // what you pay with the code
  listPrice: string | null;  // crossed out when the code lowers it
  savings: string | null;    // "15%" or "$20"
  code: string | null;
  buyUrl: string;
  buyLabel: string;
}

export interface HeroReview {
  videoId: string;
  title: string;
  brand: string;
  offers: HeroOffer[];
}

const hasAmount = (a?: string) => !!a && a !== "$0";

function salePrice(price: string | undefined, amountOff: string): string | null {
  const base = parseFloat((price ?? "").replace(/[^0-9.]/g, ""));
  const off = parseFloat(amountOff.replace(/[^0-9.]/g, ""));
  if (!(base > 0) || !(off > 0)) return null;
  const sale = amountOff.endsWith("%") ? base * (1 - off / 100) : base - off;
  return sale > 0 ? `$${sale.toFixed(2)}` : null;
}

function toOffer(p: Paddle): HeroOffer | null {
  const sale = isTempSaleActive(p);
  const amountOff = (sale && p.tempSaleAmountOff) || p.amountOff;
  const buyUrl = ((sale && p.tempSaleLink) || p.discountLink)?.trim();
  if (!buyUrl || !p.image || isPreLaunch(p)) return null;
  const selkirk = ["Selkirk", "SLK"].includes(p.brand) && !buyUrl.includes("lockerroompickleball.com");
  const discounted = hasAmount(amountOff) ? salePrice(p.price, amountOff) : null;
  return {
    slug: p.slug,
    brand: p.brand,
    name: p.name,
    shape: p.shape,
    image: p.image,
    price: discounted ?? p.price ?? null,
    listPrice: discounted ? p.price ?? null : null,
    savings: discounted ? amountOff : null,
    code: hasAmount(amountOff) || selkirk
      ? (sale && p.tempSaleCode) || (selkirk ? "INF-PLAYBOOK" : siteConfig.discountCode)
      : null,
    buyUrl,
    buyLabel: buyAtLabel(p.brand),
  };
}

function reviewTitle(offers: HeroOffer[]): string {
  const names = Array.from(new Set(offers.map((o) => o.name)));
  return names.length > 1 ? names.slice(0, 2).join(" + ") : names[0];
}

/** The pinned monthly video, with its top paddles. */
export function getPinnedReview(paddles: Paddle[]): HeroReview {
  const offers = siteConfig.pinnedVideoPaddles
    .map((slug) => paddles.find((p) => p.slug === slug))
    .map((p) => (p ? toOffer(p) : null))
    .filter((o): o is HeroOffer => o !== null);
  return { videoId: siteConfig.pinnedFeaturedVideoId, title: siteConfig.pinnedVideoTitle, brand: "", offers };
}

/** Newest video reviews whose paddles can be bought right now, one entry per video. */
export function getHeroReviews(groups: ReviewGroup[], paddles: Paddle[], count: number): HeroReview[] {
  const bySlug = new Map(paddles.map((p) => [p.slug, p]));
  const seen = new Set<string>([siteConfig.pinnedFeaturedVideoId]);
  const out: HeroReview[] = [];
  for (const g of groups) {
    if (out.length === count) break;
    if (seen.has(g.videoId)) continue;
    seen.add(g.videoId);
    const offers = g.paddles
      .map(({ slug }) => bySlug.get(slug))
      .map((p) => (p ? toOffer(p) : null))
      .filter((o): o is HeroOffer => o !== null)
      .slice(0, 2);
    if (offers.length) out.push({ videoId: g.videoId, title: reviewTitle(offers), brand: offers[0].brand, offers });
  }
  return out;
}

/** How many paddles the main code takes money off today (brands with their own code don't count). */
export function getDealCount(paddles: Paddle[]): number {
  return paddles.map(toOffer).filter((o) => o?.savings && o.code === siteConfig.discountCode).length;
}
