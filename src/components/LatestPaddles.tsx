"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Paddle } from "@/types";

const NEW_DAYS = 14;

function daysAgo(iso: string): number {
  // addedAt is a Mountain Time calendar date; a UTC reading turns "today" into "1d ago" by evening.
  return Math.max(0, Math.floor((Date.now() - new Date(`${iso.slice(0, 10)}T00:00:00-07:00`).getTime()) / 86400000));
}

function ArrowBtn({ dir, onClick }: { dir: "left" | "right"; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={dir === "left" ? "Previous" : "Next"}
      className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-150 hover:scale-105 active:scale-95"
      style={{
        background: "var(--bg-alt)",
        border: "1px solid var(--border)",
        color: "var(--text-secondary)",
      }}
    >
      {dir === "left" ? <ChevronLeft className="w-5 h-5" strokeWidth={2} /> : <ChevronRight className="w-5 h-5" strokeWidth={2} />}
    </button>
  );
}

function calcDiscountedPrice(price: string, amountOff: string): string | null {
  if (!amountOff || amountOff === "$0") return null;
  const base = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(base) || base <= 0) return null;
  let discounted: number;
  if (amountOff.endsWith("%")) {
    const pct = parseFloat(amountOff);
    if (isNaN(pct)) return null;
    discounted = base * (1 - pct / 100);
  } else {
    const off = parseFloat(amountOff.replace(/[^0-9.]/g, ""));
    if (isNaN(off)) return null;
    discounted = base - off;
  }
  if (discounted <= 0) return null;
  return `$${discounted.toFixed(2)}`;
}

function PaddleCard({ paddle, className }: { paddle: Paddle; className?: string }) {
  const age = daysAgo(paddle.addedAt);
  const isNew = age <= NEW_DAYS;
  const newLabel = age === 0 ? "Today" : `${age}d ago`;

  const isSelkirk = paddle.brand === "Selkirk" || paddle.brand === "SLK";
  const code = isSelkirk && !paddle.discountLink?.includes("lockerroompickleball.com") ? "INF-PLAYBOOK" : "PLAYBOOK";

  const hasReview = !!(paddle.reviewUrl || paddle.manualVideoId || (paddle.featuredReviewUrls && paddle.featuredReviewUrls.length > 0));

  const starRating = (() => {
    if (!paddle.ratings) return null;
    const avg = (paddle.ratings.power + paddle.ratings.spin + paddle.ratings.control + paddle.ratings.pop + paddle.ratings.handSpeed) / 5;
    return Math.min(5, Math.max(1, Math.round(avg / 2)));
  })();

  const savePct = (() => {
    if (!paddle.price || !paddle.amountOff || paddle.amountOff === "$0" || paddle.amountOff === "") return null;
    const base = parseFloat(paddle.price.replace(/[^0-9.]/g, ""));
    if (isNaN(base) || base <= 0) return null;
    if (paddle.amountOff.endsWith("%")) {
      const pct = parseFloat(paddle.amountOff);
      return isNaN(pct) ? null : `${Math.round(pct)}% off`;
    }
    if (paddle.amountOff.startsWith("$")) return `${paddle.amountOff} off`;
    const off = parseFloat(paddle.amountOff.replace(/[^0-9.]/g, ""));
    if (isNaN(off) || off <= 0) return null;
    return `${Math.round((off / base) * 100)}% off`;
  })();

  return (
    <Link
      href={`/paddles/${paddle.slug}`}
      className={`group flex-shrink-0 flex flex-col transition-transform duration-200 hover:-translate-y-1 ${className ?? ""}`}
    >
      {/* Image area */}
      <div
        className="relative w-full flex items-center justify-center flex-shrink-0 overflow-hidden rounded-2xl"
        style={{
          background: "var(--bg-alt)",
          border: "1px solid var(--border)",
          boxShadow: "0 4px 24px rgba(0,0,0,0.18)",
          aspectRatio: "3 / 4",
        }}
      >
        {/* subtle teal glow */}
        <div
          className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{ background: "radial-gradient(ellipse 70% 60% at 50% 50%, rgba(var(--sk-glow-rgb, 10,100,188), 0.30) 0%, transparent 70%)" }}
        />
        {paddle.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={paddle.image}
            alt={`${paddle.brand} ${paddle.name}`}
            className="relative z-10 w-full h-full object-contain"
            style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.38))" }}
          />
        ) : (
          <div className="relative z-10 flex flex-col items-center gap-3">
            <svg viewBox="0 0 120 160" fill="none" className="w-14 h-auto opacity-20" aria-hidden="true">
              <rect x="5" y="5" width="110" height="115" rx="55" fill="var(--sk-a, #60a5fa)" />
              <rect x="45" y="116" width="30" height="40" rx="15" fill="var(--sk-a, #60a5fa)" />
            </svg>
            <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Image coming soon</span>
          </div>
        )}
        {/* NEW badge */}
        {isNew && (
          <div
            className="absolute z-20"
            style={{ top: "12px", left: "14px", transform: "rotate(-4deg)", transformOrigin: "top left" }}
          >
            <span
              style={{
                display: "block",
                background: "#ffffff",
                color: "#000000",
                fontSize: "14px",
                fontWeight: 900,
                textTransform: "uppercase" as const,
                letterSpacing: "0.08em",
                padding: "4px 10px 5px",
                border: "2.5px solid #000000",
                fontFamily: "var(--font-jetbrains-mono)",
                lineHeight: 1.3,
              }}
            >
              NEW
            </span>
            <span
              style={{
                display: "block",
                color: "var(--sk-muted, rgba(0,0,0,0.55))",
                fontSize: "9px",
                fontWeight: 700,
                textTransform: "uppercase" as const,
                letterSpacing: "0.12em",
                marginTop: 5,
                paddingLeft: 2,
                fontFamily: "var(--font-jetbrains-mono)",
              }}
            >
              {newLabel}
            </span>
          </div>
        )}

        {/* Reviewed badge — bottom of image */}
        {hasReview && (
          <div className="absolute z-20 bottom-0 inset-x-0 flex justify-center pb-2.5">
            <span
              style={{
                fontFamily: "var(--font-jetbrains-mono)",
                fontSize: "9px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                background: "var(--badge-yellow-bg)",
                color: "var(--badge-yellow-text)",
                border: "1px solid var(--badge-yellow-border)",
                backdropFilter: "blur(6px)",
                padding: "4px 10px 5px",
                borderRadius: 20,
              }}
            >
              {starRating ? `${"★".repeat(starRating)}${"☆".repeat(5 - starRating)}` : "★ Reviewed"}
            </span>
          </div>
        )}

      </div>

      {/* Content */}
      <div className="px-1 pt-3 pb-2 flex flex-col" style={{ minHeight: 148 }}>
        {/* Top section grows to push code row down */}
        <div className="flex-1">
          <p className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--sk-a, #60a5fa)" }}>
            {paddle.brand}
          </p>
          <p className="font-bold text-sm leading-snug" style={{ color: "var(--text-primary)" }}>
            {paddle.name}
          </p>
        </div>

        {/* Price + discount — always at the bottom */}
        <div className="flex flex-col gap-0.5 mt-2">
          {paddle.price && (() => {
            const discounted = calcDiscountedPrice(paddle.price!, paddle.amountOff);
            return (
              <div className="flex items-baseline gap-2">
                <span
                  className="text-base font-bold"
                  style={{ color: discounted ? "var(--text-muted)" : "var(--text-primary)", textDecoration: discounted ? "line-through" : "none" }}
                >
                  {paddle.price}
                </span>
                {discounted && (
                  <span className="text-base font-bold" style={{ color: "var(--discount-text)" }}>
                    {discounted}
                  </span>
                )}
                {savePct && (
                  <span className="text-[11px] font-semibold" style={{ color: "var(--text-muted)" }}>
                    {savePct}
                  </span>
                )}
              </div>
            );
          })()}
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[13px] font-semibold" style={{ color: "var(--text-primary)" }}>Code</span>
            <span
              style={{
                fontFamily: "var(--font-jetbrains-mono)",
                fontSize: "12px",
                fontWeight: 800,
                letterSpacing: "0.06em",
                background: "var(--sk-fill, #fff800)",
                color: "#000000",
                padding: "3px 8px 4px",
                borderRadius: 3,
                lineHeight: 1.4,
              }}
            >
              {code}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs font-semibold opacity-0 group-hover:opacity-100 transition-opacity duration-200" style={{ color: "var(--sk-a, #60a5fa)" }}>
            View Deal <span>→</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function LatestPaddles({ paddles }: { paddles: Paddle[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  function scroll(dir: "left" | "right") {
    const el = scrollRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    if (!firstCard) return;
    const amount = firstCard.offsetWidth + 20;
    el.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  }

  return (
    <section style={{ background: "var(--bg-section)", borderTop: "1px solid var(--border-subtle)" }}>
      <div className="container-xl py-7">

        {/* Header row */}
        <div className="flex items-center justify-between mb-5">
          <h2
            className="font-extrabold tracking-tight leading-none"
            style={{ color: "var(--text-primary)", fontSize: "clamp(1.6rem, 3vw, 2.4rem)" }}
          >
            Latest Paddles
          </h2>
          <Link
            href="/paddles"
            className="text-sm font-semibold transition-opacity hover:opacity-70"
            style={{ color: "var(--sk-a, #60a5fa)" }}
          >
            View All
          </Link>
        </div>

        {/* Carousel with side arrows */}
        <div className="flex items-center gap-3">
          <ArrowBtn dir="left" onClick={() => scroll("left")} />
          <div
            ref={scrollRef}
            className="flex-1 flex gap-5 overflow-x-auto pb-2"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
            } as React.CSSProperties}
          >
            {paddles.map((p) => (
              <PaddleCard
                key={p.id}
                paddle={p}
                className="w-[calc(100%-0px)] sm:w-[calc(25%-15px)]"
              />
            ))}
          </div>
          <ArrowBtn dir="right" onClick={() => scroll("right")} />
        </div>

      </div>
    </section>
  );
}
