export interface Racket {
  // ── Identity ──────────────────────────────────────────────────────────────
  id: string;
  slug: string;
  brand: string;
  name: string;
  subtitle?: string;

  // ── Physical measurements ─────────────────────────────────────────────────
  // These use whatever unit the brand publishes (grams, oz, etc.).
  // Typti racket swing/twist weights operate on a different scale than
  // pickleball paddles — keep them separate to avoid cross-contamination of
  // any sorting or comparison logic.
  weight?: string;         // e.g. "305g" or "10.8 oz"
  swingWeight?: number;    // Typti-scale (typically 300–340 range)
  twistWeight?: number;    // e.g. 14.5
  balancePoint?: number;   // cm from butt

  // ── Racket-specific specs ─────────────────────────────────────────────────
  headSize?: string;       // e.g. "86 sq in"
  // String pattern stored both as display string ("14×13") and as individual
  // numeric fields so catalog pages can filter/sort by mains or crosses.
  // Convention: mains run left→right, crosses run top→bottom.
  stringPattern?: string;  // display string, e.g. "14×13"
  mains?: number;          // first number — strings running left to right
  crosses?: number;        // second number — strings running top to bottom
  stringTension?: string;  // e.g. "38–48 lbs"
  length?: string;         // e.g. "22 in"
  material?: string;       // e.g. "3K Carbon Fiber", "Unidirectional T700"
  construction?: string;   // e.g. "Braided Carbon", "Aluminum"

  // ── Commerce ──────────────────────────────────────────────────────────────
  price?: string;
  amountOff?: string;
  discountLink?: string;

  // Temporary sale window — same system as paddles (ISR revalidates hourly).
  tempSaleAmountOff?: string;
  tempSaleCode?: string;
  tempSaleLink?: string;
  tempSaleStartAt?: string;
  tempSaleEndsAt?: string;

  // ── Media ──────────────────────────────────────────────────────────────────
  image?: string;
  reviewUrl?: string;
  featuredReviewUrls?: string[];

  // ── Editorial content ─────────────────────────────────────────────────────
  buyReasons?: string[];
  skipReason?: string;
  verdict?: string;
  overallRating?: number;  // e.g. 8.5 (scale ~6–10)

  // ── Categorisation ────────────────────────────────────────────────────────
  playStyle?: "power" | "control" | "all-court" | "spin";
  seriesSlug?: string;

  // ── Feel map ──────────────────────────────────────────────────────────────
  feelX?: number;  // -1 (dense) → 1 (hollow)
  feelY?: number;  // -1 (soft)  → 1 (stiff)

  // ── Catalog metadata ──────────────────────────────────────────────────────
  addedAt: string;        // ISO date
  trendingScore: number;  // 0–100
}
