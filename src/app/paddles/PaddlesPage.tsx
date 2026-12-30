"use client";

import { useState, useMemo, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PaddleCard        from "@/components/PaddleCard";
import FilterSystem      from "@/components/FilterSystem";
import DiscountBanner    from "@/components/DiscountBanner";
import PromoBar          from "@/components/PromoBar";
import { gearProducts }  from "@/data/products";
import { ActiveFilters, Paddle, PriceCache } from "@/types";
import { fetchUserReactionMap, ReactionMap } from "@/hooks/useReactions";
import { supabase } from "@/lib/supabaseClient";
import {
  applyFiltersAndSort,
  parseSearchParams,
  filtersToSearchParams,
  DEFAULT_FILTERS,
  HeartCountMap,
} from "@/lib/paddle-filter";
import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [20, 50];
const PROMO_EVERY = 12; // must be LCM(2,3,4)=12 so every chunk fills complete rows at all breakpoints

// Same hourly seed as homepage/reviews — slice [5,6] so paddles never duplicates other pages
function hourSeededShuffle<T>(arr: T[]): T[] {
  const seed = Math.floor(Date.now() / 3600000);
  const out = [...arr];
  let s = seed | 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = Math.imul(s ^ (s >>> 16), 0x45d9f3b);
    s = Math.imul(s ^ (s >>> 13), 0x8d7ea0c3);
    const j = (s >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ── Pagination controls ───────────────────────────────────────────────────────

function Pagination({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2 mb-10">
      <button
        onClick={() => onPage(page - 1)}
        disabled={page === 1}
        className="w-9 h-9 flex items-center justify-center rounded-lg transition-colors disabled:opacity-30"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
        aria-label="Previous page"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <button
          key={p}
          onClick={() => onPage(p)}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-sm font-semibold transition-colors"
          style={
            p === page
              ? { background: "var(--sk-fill, #0a64bc)", color: "#fff" }
              : { background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }
          }
        >
          {p}
        </button>
      ))}

      <button
        onClick={() => onPage(page + 1)}
        disabled={page === totalPages}
        className="w-9 h-9 flex items-center justify-center rounded-lg transition-colors disabled:opacity-30"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
        aria-label="Next page"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

// ── Inner component (uses useSearchParams — must be inside Suspense) ──────────

function PaddlesInner({ paddles, priceCache }: { paddles: Paddle[]; priceCache: PriceCache }) {
  const searchParams = useSearchParams();
  const initialParams = Object.fromEntries(searchParams.entries());

  const [filters,   setFilters]   = useState<ActiveFilters>(() => parseSearchParams(initialParams));
  const [reactions, setReactions] = useState<ReactionMap>({});
  // sortHeartCounts — used only for sort order, set once on load, never on individual clicks
  const [sortHeartCounts, setSortHeartCounts] = useState<HeartCountMap>({});
  // displayHeartCounts — shown on cards, updated optimistically on click
  const [displayHeartCounts, setDisplayHeartCounts] = useState<HeartCountMap>({});
  // Mirror for dislike counts. Same dual sort/display pattern — display
  // updates immediately on click via the dislikes-updated event.
  const [displayDislikeCounts, setDisplayDislikeCounts] = useState<HeartCountMap>({});
  const [loadingHearts, setLoadingHearts] = useState(true);
  const [pageSize,  setPageSize]  = useState(20);
  const [page,      setPage]      = useState(() => {
    if (typeof window === "undefined") return 1;
    // Restore page only when returning via browser back/forward — history.state
    // is tied to this specific history entry, so a fresh nav link creates a new
    // entry with no __ppb_paddles key and always starts at page 1.
    const saved = (window.history.state as Record<string, unknown> | null)?.__ppb_paddles as { page?: number } | undefined;
    return saved?.page ? Math.max(1, saved.page) : 1;
  });
  const scrollRestored = useRef(false);

  // Load aggregated heart + dislike counts directly from Supabase. Hearts
  // and dislikes are independent — the dislike fetch fails-soft so a missing
  // paddle_dislikes table (migration pending) keeps the rest of the page
  // working with thumbs-down counts at 0.
  async function loadReactionCounts() {
    try {
      const [{ data: hearts }, { data: dislikes }] = await Promise.all([
        supabase.from("paddle_hearts").select("paddle_id"),
        supabase.from("paddle_dislikes").select("paddle_id").then((r) => r.error ? { data: [] } : r),
      ]);
      const hmap: HeartCountMap = {};
      for (const row of hearts ?? []) hmap[row.paddle_id] = (hmap[row.paddle_id] ?? 0) + 1;
      setSortHeartCounts(hmap);
      setDisplayHeartCounts(hmap);
      const dmap: HeartCountMap = {};
      for (const row of dislikes ?? []) dmap[row.paddle_id] = (dmap[row.paddle_id] ?? 0) + 1;
      setDisplayDislikeCounts(dmap);
    } catch (err) {
      console.error("[PaddlesPage] Failed to load reaction counts:", err);
    } finally {
      setLoadingHearts(false);
    }
  }

  // Fetch user's reactions + counts on mount
  useEffect(() => {
    fetchUserReactionMap().then(setReactions);
    loadReactionCounts();

    function onHeartsUpdated(e: Event) {
      const ev = e as CustomEvent<{ paddleId?: string; delta?: number }>;
      const { paddleId, delta } = ev.detail ?? {};
      if (paddleId != null && delta != null) {
        setDisplayHeartCounts((prev) => ({
          ...prev,
          [paddleId]: Math.max(0, (prev[paddleId] ?? 0) + delta),
        }));
      }
    }
    function onDislikesUpdated(e: Event) {
      const ev = e as CustomEvent<{ paddleId?: string; delta?: number }>;
      const { paddleId, delta } = ev.detail ?? {};
      if (paddleId != null && delta != null) {
        setDisplayDislikeCounts((prev) => ({
          ...prev,
          [paddleId]: Math.max(0, (prev[paddleId] ?? 0) + delta),
        }));
      }
    }

    window.addEventListener("hearts-updated", onHeartsUpdated);
    window.addEventListener("dislikes-updated", onDislikesUpdated);
    return () => {
      window.removeEventListener("hearts-updated", onHeartsUpdated);
      window.removeEventListener("dislikes-updated", onDislikesUpdated);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Save page into this history entry — merged so we don't clobber Next.js's own state
  useEffect(() => {
    try {
      const cur = (window.history.state ?? {}) as Record<string, unknown>;
      const ppb = (cur.__ppb_paddles ?? {}) as Record<string, unknown>;
      history.replaceState({ ...cur, __ppb_paddles: { ...ppb, page } }, "");
    } catch { /* rate-limit exceeded — skip */ }
  }, [page]);

  // Continuously save scroll into this history entry.
  // Uses a 1-second trailing debounce instead of rAF — mobile momentum
  // scrolling fires ~60 scroll events/sec and would exhaust the browser's
  // 100-replaceState-per-30s rate limit (SecurityError on Safari/Firefox).
  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        try {
          const cur = (window.history.state ?? {}) as Record<string, unknown>;
          const ppb = (cur.__ppb_paddles ?? {}) as Record<string, unknown>;
          history.replaceState({ ...cur, __ppb_paddles: { ...ppb, scroll: Math.round(window.scrollY) } }, "");
        } catch { /* rate-limit exceeded — skip this save */ }
      }, 1000);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(timer); };
  }, []);

  // Take over scroll restoration so the browser doesn't fight us
  useEffect(() => {
    history.scrollRestoration = "manual";
    return () => { history.scrollRestoration = "auto"; };
  }, []);

  // Restore scroll once cards are painted. Only fires when history.state has
  // our scroll marker — meaning the user navigated back to this entry.
  useEffect(() => {
    if (loadingHearts) return;
    if (scrollRestored.current) return;
    scrollRestored.current = true;
    const ppb = ((window.history.state ?? {}) as Record<string, unknown>).__ppb_paddles as { scroll?: number } | undefined;
    const target = ppb?.scroll ?? 0;
    if (target <= 0) return;

    let attempts = 0;
    const MAX = 20;
    function tryScroll() {
      window.scrollTo(0, target);
      attempts++;
      const reached = Math.abs(window.scrollY - target) < 10;
      const atBottom = window.scrollY + window.innerHeight >= document.body.scrollHeight - 10;
      if (!reached && !atBottom && attempts < MAX) setTimeout(tryScroll, 50);
    }
    requestAnimationFrame(() => { requestAnimationFrame(tryScroll); });
  }, [loadingHearts]);

  // Slice [5,6] from the shared hourly shuffle — unique across homepage [0,1,2] and reviews [3,4]
  const promos = useMemo(() => { const s = hourSeededShuffle(gearProducts); return [s[5], s[6]]; }, []);

  // Persist applied filters to URL (no server re-render — uses replaceState)
  function handleFiltersChange(newFilters: ActiveFilters) {
    setFilters(newFilters);
    setPage(1);
    const params = filtersToSearchParams(newFilters);
    const qs     = params.toString();
    const url    = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    // Preserve __ppb_paddles so scroll/page stay tracked after a filter change
    try {
      window.history.replaceState({ ...(window.history.state ?? {}) }, "", url);
    } catch { /* rate-limit exceeded — URL update skipped */ }
  }

  const filtered = useMemo(
    () => applyFiltersAndSort(paddles, filters, priceCache, reactions, sortHeartCounts),
    [paddles, filters, priceCache, reactions, sortHeartCounts]
  );

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginated  = filtered.slice((page - 1) * pageSize, page * pageSize);

  function handlePageSizeChange(size: number) {
    setPageSize(size);
    setPage(1);
  }

  function handlePage(p: number) {
    setPage(Math.max(1, Math.min(totalPages, p)));
    try {
      const cur = (window.history.state ?? {}) as Record<string, unknown>;
      const ppb = (cur.__ppb_paddles ?? {}) as Record<string, unknown>;
      history.replaceState({ ...cur, __ppb_paddles: { ...ppb, scroll: 0 } }, "");
    } catch { /* rate-limit exceeded — scroll state lost but page still changes */ }
    window.scrollTo(0, 0);
  }

  // Build interleaved segments: chunks of PROMO_EVERY paddles with a promo between each
  const segments: { paddles: Paddle[]; promoIndex: number | null }[] = [];
  for (let i = 0; i < paginated.length; i += PROMO_EVERY) {
    const chunk = paginated.slice(i, i + PROMO_EVERY);
    const promoIndex = segments.length < promos.length ? segments.length : null;
    segments.push({ paddles: chunk, promoIndex });
  }

  // 3-column max — gives each card real estate to breathe and lets the
  // paddle image + specs read at a glance. Was 4-up at xl; the tradeoff is
  // we trade scan density for clearer hierarchy on each card.
  const GRID = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4";
  const isHeartSort = ["most-hearts", "popular-month", "default"].includes(filters.sort);

  return (
    <>
      <FilterSystem
        filters={filters}
        onChange={handleFiltersChange}
        resultCount={filtered.length}
        loadingHearts={loadingHearts}
      />

      {/* Skeleton while hearts are loading for heart-based sorts */}
      {loadingHearts && isHeartSort ? (
        <div className={`${GRID} mb-8`}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
              <div className="aspect-[3/4] animate-pulse" style={{ background: "var(--bg-section)" }} />
              <div className="px-3 py-3 space-y-2">
                <div className="h-2 w-12 rounded animate-pulse" style={{ background: "var(--bg-section)" }} />
                <div className="h-3.5 w-3/4 rounded animate-pulse" style={{ background: "var(--bg-section)" }} />
                <div className="h-3 w-1/2 rounded animate-pulse" style={{ background: "var(--bg-section)" }} />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <>
          {/* Per-page selector + count */}
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-1.5">
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>Per page:</span>
              {PAGE_SIZE_OPTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => handlePageSizeChange(s)}
                  className="px-3 py-1 rounded-lg text-xs font-semibold transition-colors"
                  style={
                    s === pageSize
                      ? { background: "var(--sk-fill, #0a64bc)", color: "#fff" }
                      : { background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }
                  }
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div key={`${page}-${JSON.stringify(filters)}`}>
          {segments.map((seg, si) => {
            const promo = seg.promoIndex !== null ? promos[seg.promoIndex] : null;
            const segOffset = si * PROMO_EVERY;
            return (
              <div key={si}>
                <div className={`${GRID} mb-8`}>
                  {seg.paddles.map((paddle, i) => (
                    <PaddleCard
                      key={paddle.id}
                      paddle={paddle}
                      index={segOffset + i}
                      heartCount={displayHeartCounts[paddle.id] ?? 0}
                      dislikeCount={displayDislikeCounts[paddle.id] ?? 0}
                    />
                  ))}
                </div>
                {/* Insert promo after every chunk except the last */}
                {promo && si < segments.length - 1 && (
                  <div className="mb-8">
                    <PromoBar
                      title={`${promo.brand} ${promo.name}`}
                      subtitle={promo.subtitle}
                      ctaText={promo.ctaText}
                      ctaHref={promo.link}
                      image={promo.image || undefined}
                      imageAlt={`${promo.brand} ${promo.name}`}
                      imageMode={promo.imageMode}
                      badge={promo.badge || undefined}
                      bg={promo.bg}
                    />
                  </div>
                )}
              </div>
            );
          })}
          </div>

          <Pagination page={page} totalPages={totalPages} onPage={handlePage} />
        </>
      ) : (
        <div className="py-20 text-center">
          <p className="text-2xl font-bold mb-2" style={{ color: "var(--text-muted)" }}>
            No paddles match
          </p>
          <p className="mb-6" style={{ color: "var(--text-muted)" }}>
            Try adjusting or clearing your filters.
          </p>
          <button
            onClick={() => handleFiltersChange(DEFAULT_FILTERS)}
            className="btn-primary text-sm py-2 px-6"
          >
            Clear Filters
          </button>
        </div>
      )}
    </>
  );
}

// ── Exported page component ───────────────────────────────────────────────────

export default function PaddlesPage({
  paddles,
  priceCache,
}: {
  paddles:    Paddle[];
  priceCache: PriceCache;
}) {
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)", paddingTop: "calc(var(--topbar-h, 72px) + 104px)" }}>
      <div className="container-xl">

        <div className="pt-6 pb-5 mb-5" style={{ borderBottom: "1px solid var(--border)" }}>
          <p className="text-xs font-bold uppercase tracking-widest mb-1.5 text-brand-500">
            {paddles.length} Paddles Listed
          </p>
          <h1
            className="text-5xl md:text-6xl font-extrabold tracking-tight mb-2"
            style={{ color: "var(--text-primary)" }}
          >
            Paddle Database
          </h1>
          <p className="text-lg max-w-xl" style={{ color: "var(--text-muted)" }}>
            Filter by brand, shape, or style. Save with code{" "}
            <span className="font-mono font-semibold text-brand-600">PLAYBOOK</span>
            {" "}at checkout.
          </p>
        </div>

        {/* Full-width single column */}
        <div className="min-w-0">
          <Suspense fallback={
            <div className="h-12 mb-8 rounded-xl animate-pulse" style={{ background: "var(--bg-section)" }} />
          }>
            <PaddlesInner paddles={paddles} priceCache={priceCache} />
          </Suspense>

          <div className="mb-20">
            <DiscountBanner variant="large" />
          </div>
        </div>

      </div>
    </div>
  );
}
