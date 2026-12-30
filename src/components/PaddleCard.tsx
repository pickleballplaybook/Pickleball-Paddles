"use client";

import { mixColor } from "@/lib/skin";
import Link from "next/link";
import { Paddle } from "@/types";
import PaddleCardMeta from "@/components/PaddleCardMeta";

const NEW_DAYS = 14;

// Per-brand accent colors — matches each brand's visual identity.
// Individual paddles can override with paddle.accentColor.
const BRAND_ACCENT: Record<string, string> = {
  "Gherkin":        "#22c55e",  // green
  "Selkirk":        "var(--sk-a, #3b82f6)",  // blue
  "SLK":            "var(--sk-a, #3b82f6)",  // blue (Selkirk sub-brand)
  "JOOLA":          "#ef4444",  // red
  "Engage":         "#f97316",  // orange
  "11SIX24":        "#f59e0b",  // amber/gold (hex grit color)
  "Volair":         "#7c3aed",  // purple
  "Friday":         "#2dd4bf",  // teal
  "Witness":        "#06b6d4",  // cyan
  "Enhance":        "#06b6d4",  // cyan
  "Gearbox":        "#ea580c",  // orange-red
  "Bread & Butter": "#ec4899",  // pink
  "Six Zero":       "#6366f1",  // indigo
  "unMARKed":       "#a3e635",  // lime
  "Paddletek":      "#14b8a6",  // teal
  "Head":           "#f59e0b",  // amber
  "Prokennex":      "#ef4444",  // red
  "Gamma":          "#22d3ee",  // cyan
  "Franklin":       "#84cc16",  // lime
  "Electrum":       "#8b5cf6",  // violet
  "Diadem":         "#f97316",  // orange
  "Vulcan":         "#10b981",  // emerald
  "Crbn":           "#64748b",  // slate
  "Luzz":           "#f43f5e",  // rose
  "Gruvn":          "#0ea5e9",  // sky blue
  "Honolulu":       "#2dd4bf",  // teal
  "Pickle Poppers": "#f97316",  // orange
  "Thrive":         "#a3e635",  // lime
  "Pakle":          "#c084fc",  // purple
  "Warping Point":  "#38bdf8",  // sky
  "RPM":            "#fb923c",  // orange
  "Scoop":          "#34d399",  // emerald
  "Fang":           "#c8fa1f",  // lime (Fang 1 colorway)
};

function daysAgo(iso: string): number {
  // addedAt is a Mountain Time calendar date; a UTC reading turns "today" into "1d ago" by evening.
  return Math.max(0, Math.floor((Date.now() - new Date(`${iso.slice(0, 10)}T00:00:00-07:00`).getTime()) / 86400000));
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

interface PaddleCardProps {
  paddle: Paddle;
  priority?: boolean;
  index?: number;
  heartCount?: number;
  dislikeCount?: number;
  compact?: boolean;
}

export default function PaddleCard({ paddle, index = 0, heartCount = 0, dislikeCount = 0 }: PaddleCardProps) {
  // On skinned pages every card uses the one site accent; elsewhere the brand color.
  const brandColor = paddle.accentColor || BRAND_ACCENT[paddle.brand] || "#e11d48";
  const accent = `var(--sk-a, ${brandColor})`;
  const glow = `var(--sk-glow, ${brandColor})`;
  const age = daysAgo(paddle.addedAt);
  const isNew = age <= NEW_DAYS;
  const newLabel = age === 0 ? "Today" : `${age}d ago`;

  const isSelkirk = paddle.brand === "Selkirk" || paddle.brand === "SLK";
  const code = isSelkirk && !paddle.discountLink?.includes("lockerroompickleball.com")
    ? "INF-PLAYBOOK"
    : "PLAYBOOK";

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
      className="group flex-shrink-0 flex flex-col paddle-card card-premium"
    >
      {/* Image area */}
      <div
        className="relative w-full flex items-center justify-center flex-shrink-0 overflow-hidden"
        style={{
          background: "#0f0f0f",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          aspectRatio: "1 / 1",
        }}
      >
        {/* accent glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(ellipse at 50% 110%, ${mixColor(glow, 9)} 0%, transparent 70%)` }}
        />
        {/* subtle bottom fade */}
        <div
          className="absolute bottom-0 left-0 right-0 pointer-events-none"
          style={{ height: "30%", background: "linear-gradient(to top, rgba(10,10,10,0.5) 0%, transparent 100%)" }}
        />

        {paddle.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={paddle.image}
            alt={`${paddle.brand} ${paddle.name}`}
            className="relative z-10 w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
            style={{ filter: `drop-shadow(0 8px 24px rgba(0,0,0,0.5)) drop-shadow(0 2px 8px ${mixColor(glow, 13)})` }}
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
                fontSize: "13px",
                fontWeight: 900,
                textTransform: "uppercase" as const,
                letterSpacing: "0.1em",
                padding: "3px 10px 4px",
                border: "2px solid #000000",
                fontFamily: "var(--font-jetbrains-mono)",
                lineHeight: 1.3,
                boxShadow: "2px 2px 0 rgba(0,0,0,0.25)",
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

        {/* Shape badge — top right */}
        {paddle.shape && (
          <div className="absolute z-20" style={{ top: 10, right: 10 }}>
            <span
              style={{
                display: "block",
                fontFamily: "var(--font-jetbrains-mono)",
                fontSize: "8px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#171717",
                background: "rgba(255,255,255,0.90)",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                padding: "3px 8px 3px",
                borderRadius: 5,
                border: "1px solid rgba(23,23,23,0.12)",
              }}
            >
              {paddle.shape}
            </span>
          </div>
        )}

        {/* Reviewed badge — bottom of image */}
        {hasReview && (
          <div className="absolute z-20 bottom-0 inset-x-0 flex justify-center pb-2.5">
            <span
              className="flex items-center gap-1"
              style={{
                fontFamily: "var(--font-jetbrains-mono)",
                fontSize: "9px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#171717",
                background: "rgba(255,255,255,0.88)",
                borderRadius: 4,
                padding: "2px 7px",
                border: "1px solid rgba(23,23,23,0.10)",
              }}
            >
              {/* YouTube logo */}
              <svg width="14" height="10" viewBox="0 0 24 17" fill="none" aria-hidden="true">
                <rect x="0" y="0" width="24" height="17" rx="4" fill="#FF0000" />
                <polygon points="10,4.5 10,12.5 17,8.5" fill="#ffffff" />
              </svg>
              Reviewed
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-1 pt-3 pb-2 flex flex-col" style={{ minHeight: 148 }}>
        {/* Top section grows to keep code row aligned at bottom */}
        <div className="flex-1 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase mb-0.5" style={{ color: accent, letterSpacing: "0.18em" }}>
              {paddle.brand}
            </p>
            <p className="font-bold text-sm leading-tight" style={{ color: "var(--text-primary)", letterSpacing: "-0.01em" }}>
              {paddle.name}
            </p>
          </div>
          <PaddleCardMeta
            slug={paddle.slug}
            paddleId={paddle.id}
            heartCount={heartCount}
            dislikeCount={dislikeCount}
          />
        </div>

        {/* Price — always at bottom */}
        {paddle.price && (() => {
          const discounted = calcDiscountedPrice(paddle.price!, paddle.amountOff);
          return (
            <div className="flex flex-wrap items-baseline gap-x-2 mb-1">
              <span
                className="text-base font-bold"
                style={{
                  color: discounted ? "var(--text-muted)" : "var(--text-primary)",
                  textDecoration: discounted ? "line-through" : "none",
                }}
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

        {/* Code badge — always shown */}
        <div className="flex items-center gap-1.5 mt-0.5">
          <span
            className="text-[9px] font-bold uppercase tracking-widest"
            style={{ color: "rgba(255,255,255,0.3)", fontFamily: "var(--font-jetbrains-mono)" }}
          >Code</span>
          <span
            style={{
              fontFamily: "var(--font-jetbrains-mono)",
              fontSize: "11px",
              fontWeight: 900,
              letterSpacing: "0.1em",
              background: mixColor(accent, 9),
              color: accent,
              padding: "2px 8px 3px",
              borderRadius: 4,
              lineHeight: 1.4,
              border: `1px solid ${mixColor(accent, 20)}`,
            }}
          >
            {code}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1 text-xs font-semibold opacity-40 group-hover:opacity-100 transition-all duration-300 group-hover:translate-x-0.5" style={{ color: accent, letterSpacing: "0.02em" }}>
          View Deal <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
        </div>
      </div>
    </Link>
  );
}
