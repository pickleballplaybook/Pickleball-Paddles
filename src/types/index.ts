// ─────────────────────────────────────────────────────────────────────────────
//  Core paddle types — sourced from CSV columns:
//  Brand | Paddle Name | Shape | Weight | Swing Weight | Twist Weight |
//  Thickness | Amount off | Discount link
// ─────────────────────────────────────────────────────────────────────────────

export interface PaddleRatings {
  power: number;      // 1–10
  spin: number;       // 1–10
  control: number;    // 1–10
  pop: number;        // 1–10 (legacy)
  handSpeed: number;  // 1–10
}

export type SkillLevel    = "beginner" | "intermediate" | "advanced" | "all";
export type PlayStyle     = "power" | "control" | "all-court" | "spin";
export type BudgetCategory = "under-100" | "100-150" | "150-plus";

export interface Paddle {
  // ── Required CSV fields ───────────────────────────────────────────────────
  id: string;
  slug: string;         // derived from Brand + Paddle Name + Shape (unique)
  brand: string;        // CSV: Brand
  name: string;         // CSV: Paddle Name
  shape: string;        // CSV: Shape
  weight: string;       // CSV: Weight  (e.g. "8.0 oz")
  swingWeight: number;  // CSV: Swing Weight
  twistWeight: number;  // CSV: Twist Weight
  // Balance point in cm, measured from the butt of the handle. Optional —
  // the BalancePointSpec component on the paddle detail page renders only
  // when a value is set, so populating these can be a rolling effort.
  // Typical pickleball range: 22–26 cm. Below ~23.5 = head-light;
  // 23.5–24.0 = balanced; above ~24.0 = head-heavy.
  balancePoint?: number;
  thickness: string;    // CSV: Thickness (e.g. "16mm")
  amountOff: string;    // CSV: Amount off — "$10", "10%", "$0", or ""
  discountLink: string; // CSV: Discount link — empty string means no link

  // ── Optional enrichment fields (added when a full review is published) ────
  tagline?: string;
  description?: string;
  image?: string;
  price?: string;
  badge?: string;
  ratings?: PaddleRatings;
  overallRating?: number;  // Austin's expert score, e.g. 7.5 (scale ~6–8.5)
  verdict?: string;        // "Why we recommend it" — 1–2 sentence summary
  reviewUrl?: string;        // CSV: Review column — full YouTube URL
  // Optional secondary featured review — used for head-to-head or special
  // crossover videos that should appear ALONGSIDE the primary review, not
  // replace it. Renders below the main review with a "Featured" label.
  featuredReviewUrl?: string;
  // Multiple comparison/head-to-head videos — each renders as an additional
  // "Head-to-Head Review" block below the main review.
  featuredReviewUrls?: string[];
  manualVideoId?: string;

  // ── Categorisation ────────────────────────────────────────────────────────
  skillLevel?: SkillLevel;
  playStyle?: PlayStyle;
  budgetCategory?: BudgetCategory;
  sweetSpot?: "large" | "medium" | "small";

  // ── Series / family grouping ──────────────────────────────────────────────
  seriesSlug?: string;    // paddles with same seriesSlug are shown together on /series/[slug]

  // ── Extended dimensions (optional; populated as measured) ─────────────────
  // These power the "Specifications" card on the paddle detail page. Each
  // is a free-form string so unit/format stays consistent with how brands
  // publish ("16.5\"", "4 1/4\"", etc.). Skipped rows just don't render.
  paddleLength?: string;
  paddleWidth?: string;
  handleLength?: string;
  gripSize?: string;
  surface?: string;        // e.g. "Infinigrit Ultra", "Raw Carbon Fiber T700"
  coreType?: string;       // e.g. "Full-Foam (EPP with EVA border)", "Polypropylene Honeycomb"
  manufacturing?: string;  // e.g. "Thermoformed", "Cold-Pressed"
  deflection?: string;     // e.g. "Medium", "Stiff", "Soft"
  giftCardAmount?: string; // e.g. "$40" — shown in DiscountCodeBox when giftCard treatment is active

  // ── Feel map coordinates ──────────────────────────────────────────────────
  // Subjective feel placement. X: -1 (dense) → 1 (hollow). Y: -1 (soft) → 1 (stiff).
  feelX?: number;
  feelY?: number;

  // ── Categories / certifications ───────────────────────────────────────────
  // Free-form so brands' inconsistent generation labels still fit
  // ("Gen 3", "Gen 4", "Pro IV"). yearReleased is the calendar year the
  // paddle launched. usapApproved drives a green checkmark on the
  // Specifications card.
  generation?: string;
  yearReleased?: string;
  usapApproved?: boolean;

  // ── Related paddle overrides ──────────────────────────────────────────────
  // Slugs always shown in the "You Might Also Like" comparable grid, bypassing
  // the 2-per-brand cap. Use sparingly — algorithmic picks cover most cases.
  pinnedRelated?: string[];

  // ── Catalog metadata ──────────────────────────────────────────────────────
  addedAt: string;        // ISO date — powers "Just Added"
  trendingScore: number;  // 0–100 — powers "What's Trending"

  // Optional launch date. When set AND in the future, the buy buttons swap
  // to a "Coming Soon" state. Use a full ISO string with timezone offset
  // (e.g. "2026-06-15T00:00:00-04:00" for midnight ET). Helper: isPreLaunch().
  launchAt?: string;

  // Announced but not released, with no date yet. Buy buttons read "Not Launched
  // Yet" until this is removed. Use launchAt instead once the date is known.
  notLaunched?: boolean;

  // Temporary sale window. When server time is within [tempSaleStartAt, tempSaleEndsAt),
  // these values override amountOff, discountLink, and the shown discount code.
  // Pages revalidate hourly (ISR), so the override flips on/off within ~1 hour.
  tempSaleAmountOff?: string;   // e.g. "$70" — replaces amountOff during sale
  tempSaleCode?: string;        // e.g. "PLAYBOOK-BF" — replaces shown code
  tempSaleLink?: string;        // e.g. "https://brand.com/PLAYBOOK-BF" — replaces discountLink
  tempSaleStartAt?: string;     // ISO date string — sale window start
  tempSaleEndsAt?: string;      // ISO date string — sale window end

  // When true, paddle is no longer sold — exclude from auto-generated compare pages.
  discontinued?: boolean;

  // When true, blur the specs section and show "More Information Coming Soon".
  specsComingSoon?: boolean;

  // Locker Room–specific product URL. When set, this paddle appears on
  // /locker-room using PBLR code, independent of discountLink on paddle pages.
  lockerRoomLink?: string;

  // ── Video-sourced editorial content ──────────────────────────────────────
  // Filled in after watching Austin's review video. Used by WhoItsFor to
  // display specific, non-generic buy/skip reasons instead of auto-generated
  // spec bullets. buyReasons can be as many as needed; skipReason is always
  // a single most-important trade-off.
  buyReasons?: string[];
  skipReason?: string;
  proPlayers?: string[];

  // ── Lab measurement fields ────────────────────────────────────────────────
  // Physical measurements from on-court testing. All are optional — gauges
  // and readouts only render when real values are present. Never use
  // ratings.power / ratings.spin as proxies for these physical units.
  exitSpeedMph?: number;    // ball exit speed from Stalker Pro 3S, in mph
  spinRpm?: number;         // ball spin from topspin test, in RPM
  resetAbsorption?: number; // 0–100 dampening score
  testedDate?: string;      // ISO date when physical lab measurements were taken

  // ── Video-sourced editorial long-form sections ───────────────────────────
  // Extracted from Austin's review video transcript. Paragraphs separated by \n\n.
  courtNotes?: string;    // On-court performance — dinks, drives, serves, etc.
  finalVerdict?: string;  // Closing summary / final thoughts

  // ── Brand / colorway accent color ────────────────────────────────────────
  // Optional hex color (e.g. "#22c55e") used to tint UI highlights —
  // brand label, card border, buy button glow — to match the paddle's
  // visual identity. Falls back to brand-level defaults in PaddleCard.
  accentColor?: string;

  // ── Visual content ────────────────────────────────────────────────────────
  // X-ray / internal cross-section image for the slide-to-reveal section.
  xrayImage?: string;
  // Per-paddle exterior scale override for the x-ray slider. Default is 1.9.
  xrayExteriorScale?: number;
  // Edge-on image of the paddle (paddle held sideways) — shows core thickness
  // and grip profile. Displayed in the Specifications section when present.
  edgeImage?: string;
  // Alternating feature rows on the detail page (image + headline + copy).
  featureImages?: { image: string; headline: string; body: string }[];
  // Additional product images displayed as a small horizontal row below the main paddle image.
  // Paths relative to /public (e.g. "/images/paddles/extras/selkirk-boomstik-st-02.webp")
  additionalImages?: string[];
}

// ── Filter types ──────────────────────────────────────────────────────────────

export type SortOption =
  | "default"
  | "price-high"
  | "price-low"
  | "newest"
  | "oldest"
  | "most-hearts"
  | "popular-month"
  | "power"
  | "control"
  | "spin"
  | "twist-weight"
  | "best-deal";

// ── Price cache — populated by server-side sync ────────────────────────────────

export type PriceStatus = "active" | "unavailable" | "failed" | "pending";

export interface PriceCacheEntry {
  currentPrice:  number | null;
  originalPrice: number | null;
  currency:      string;
  lastChecked:   string | null;   // ISO timestamp
  status:        PriceStatus;
  retailer:      string | null;
}

export type PriceCache = Record<string, PriceCacheEntry>;

export interface ActiveFilters {
  brand: string;
  shape: string;
  priceRange: string;
  playStyle: string;
  thickness: string;
  sweetSpot: string;
  sort: SortOption;
}

// ── Reaction types ─────────────────────────────────────────────────────────────

export type Reaction      = "heart" | "dislike" | null;
export type ReactionEntry = { r: "heart" | "dislike"; ts: number };
export type ReactionMap   = Record<string, ReactionEntry>;

// ── Review group — one card per unique review video ────────────────────────────

export interface ReviewGroup {
  videoId: string;
  brand: string;
  title: string;                       // e.g. "11SIX24 Power 2 Review"
  paddles: { name: string; slug: string }[]; // all paddles in this review
  primarySlug: string;                 // highest-trending paddle's page
  reviewDate: string;                  // ISO "YYYY-MM-DD" or ""
  viewCount?: number;                  // fetched from YouTube Statistics API
}

// ── YouTube types ─────────────────────────────────────────────────────────────

export interface YouTubeVideo {
  videoId: string;
  title: string;
  thumbnail: string;
  publishedAt: string;
  description: string;
}
