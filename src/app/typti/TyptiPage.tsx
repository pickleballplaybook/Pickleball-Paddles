"use client";

import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import RacketCard from "@/components/RacketCard";
import DiscountBanner from "@/components/DiscountBanner";
import type { Racket } from "@/types/racket";

const PAGE_SIZE = 20;

type SortKey = "trending" | "price-low" | "price-high" | "swing-weight-low" | "swing-weight-high" | "weight-low" | "weight-high";

function parseWeight(w?: string): number {
  if (!w) return 0;
  return parseFloat(w.replace(/[^0-9.]/g, "")) || 0;
}

function parsePrice(p?: string): number {
  if (!p) return 0;
  return parseFloat(p.replace(/[^0-9.]/g, "")) || 0;
}

// ── Pagination ────────────────────────────────────────────────────────────────

function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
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

// ── Filter pill button ────────────────────────────────────────────────────────

function Pill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex-shrink-0 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-200"
      style={
        active
          ? { background: "linear-gradient(135deg, var(--sk-fill, #3a8bf0), var(--sk-fill, #2066d0))", color: "#fff", boxShadow: "0 0 18px rgba(var(--sk-glow-rgb, 90,157,249), 0.35)" }
          : { background: "var(--bg-card)", color: "var(--text-muted)", border: "1px solid rgba(255,255,255,0.08)" }
      }
    >
      {label}
    </button>
  );
}

// ── Main page component ───────────────────────────────────────────────────────

export default function TyptiPage({ rackets }: { rackets: Racket[] }) {
  const [playStyle, setPlayStyle] = useState<"all" | "power" | "control">("all");
  const [pattern,   setPattern]   = useState<"all" | "14×13" | "10×11">("all");
  const [sort,      setSort]      = useState<SortKey>("trending");
  const [page,      setPage]      = useState(1);

  // Collect unique brands (for future expansion)
  const brands = useMemo(() => Array.from(new Set(rackets.map((r) => r.brand))).sort(), [rackets]);
  void brands; // available for future brand filter

  const filtered = useMemo(() => {
    let out = [...rackets];

    if (playStyle !== "all") out = out.filter((r) => r.playStyle === playStyle);
    if (pattern  !== "all") out = out.filter((r) => r.stringPattern === pattern);

    switch (sort) {
      case "price-low":          out.sort((a, b) => parsePrice(a.price)        - parsePrice(b.price));        break;
      case "price-high":         out.sort((a, b) => parsePrice(b.price)        - parsePrice(a.price));        break;
      case "swing-weight-low":   out.sort((a, b) => (a.swingWeight ?? 0)       - (b.swingWeight ?? 0));       break;
      case "swing-weight-high":  out.sort((a, b) => (b.swingWeight ?? 0)       - (a.swingWeight ?? 0));       break;
      case "weight-low":         out.sort((a, b) => parseWeight(a.weight)      - parseWeight(b.weight));      break;
      case "weight-high":        out.sort((a, b) => parseWeight(b.weight)      - parseWeight(a.weight));      break;
      default:                   out.sort((a, b) => b.trendingScore            - a.trendingScore);             break;
    }

    return out;
  }, [rackets, playStyle, pattern, sort]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function resetFilters() {
    setPlayStyle("all");
    setPattern("all");
    setSort("trending");
    setPage(1);
  }

  const hasActiveFilters = playStyle !== "all" || pattern !== "all" || sort !== "trending";

  const SORT_OPTS: { label: string; value: SortKey }[] = [
    { label: "Trending",         value: "trending" },
    { label: "Price ↑",          value: "price-low" },
    { label: "Price ↓",          value: "price-high" },
    { label: "SW ↑",             value: "swing-weight-low" },
    { label: "SW ↓",             value: "swing-weight-high" },
    { label: "Weight ↑",         value: "weight-low" },
    { label: "Weight ↓",         value: "weight-high" },
  ];

  return (
    <>
      {/* Filter bar — matches the visual density of PaddlesPage's FilterSystem */}
      <div
        className="sticky z-30 py-3 mb-5"
        style={{
          top: "calc(var(--topbar-h, 72px))",
          background: "var(--bg-page)",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div className="flex flex-wrap gap-y-2 gap-x-6 items-center">

          {/* Play Style */}
          <div className="flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            <span className="text-xs font-bold uppercase tracking-widest flex-shrink-0" style={{ color: "var(--text-muted)" }}>Style</span>
            {(["all", "control", "power"] as const).map((s) => (
              <Pill key={s} label={s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)} active={playStyle === s} onClick={() => { setPlayStyle(s); setPage(1); }} />
            ))}
          </div>

          {/* String Pattern */}
          <div className="flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            <span className="text-xs font-bold uppercase tracking-widest flex-shrink-0" style={{ color: "var(--text-muted)" }}>Pattern</span>
            {(["all", "14×13", "10×11"] as const).map((p) => (
              <Pill key={p} label={p === "all" ? "All" : p} active={pattern === p} onClick={() => { setPattern(p); setPage(1); }} />
            ))}
          </div>

          {/* Sort */}
          <div className="flex items-center gap-2 overflow-x-auto ml-auto" style={{ scrollbarWidth: "none" }}>
            <span className="text-xs font-bold uppercase tracking-widest flex-shrink-0" style={{ color: "var(--text-muted)" }}>Sort</span>
            {SORT_OPTS.map((o) => (
              <Pill key={o.value} label={o.label} active={sort === o.value} onClick={() => { setSort(o.value); setPage(1); }} />
            ))}
          </div>

        </div>
      </div>

      {/* Count + clear */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          {filtered.length} Rally racket{filtered.length !== 1 ? "s" : ""}
        </p>
        {hasActiveFilters && (
          <button
            onClick={resetFilters}
            className="text-xs font-semibold transition-colors hover:text-brand-500"
            style={{ color: "var(--text-muted)" }}
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Grid — same column breakpoints as PaddlesPage */}
      {paginated.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
            {paginated.map((r, i) => (
              <RacketCard key={r.id} racket={r} index={i} />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={(p) => { setPage(p); window.scrollTo(0, 0); }} />
        </>
      ) : (
        <div className="py-20 text-center">
          <p className="text-2xl font-bold mb-2" style={{ color: "var(--text-muted)" }}>No rackets match</p>
          <p className="mb-6" style={{ color: "var(--text-muted)" }}>Try adjusting or clearing your filters.</p>
          <button onClick={resetFilters} className="btn-primary text-sm py-2 px-6">Clear Filters</button>
        </div>
      )}

      <div className="mb-20">
        <DiscountBanner variant="large" />
      </div>
    </>
  );
}
