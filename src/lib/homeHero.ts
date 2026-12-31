import type { Paddle, ReviewGroup } from "@/types";
import { siteConfig } from "@/config/site";
import { isPreLaunch } from "@/lib/launchStatus";

export interface HeroReview {
  videoId: string;
  title: string;
  brand: string;
}

/** The pinned monthly video. */
export function getPinnedReview(): HeroReview {
  return { videoId: siteConfig.pinnedFeaturedVideoId, title: siteConfig.pinnedVideoTitle, brand: "" };
}

/** Newest video reviews of paddles that have launched, one entry per video. */
export function getHeroReviews(groups: ReviewGroup[], paddles: Paddle[], count: number): HeroReview[] {
  const bySlug = new Map(paddles.map((p) => [p.slug, p]));
  const seen = new Set<string>([siteConfig.pinnedFeaturedVideoId]);
  const out: HeroReview[] = [];
  for (const g of groups) {
    if (out.length === count) break;
    if (seen.has(g.videoId)) continue;
    seen.add(g.videoId);
    const launched = g.paddles
      .map(({ slug }) => bySlug.get(slug))
      .filter((p): p is Paddle => !!p && !isPreLaunch(p))
      .slice(0, 2);
    if (!launched.length) continue;
    const names = Array.from(new Set(launched.map((p) => p.name)));
    out.push({ videoId: g.videoId, title: names.join(" + "), brand: launched[0].brand });
  }
  return out;
}
