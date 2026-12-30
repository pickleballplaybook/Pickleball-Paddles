"use client";

import Link from "next/link";
import type { Racket } from "@/types/racket";
import { isTempSaleActive } from "@/lib/launchStatus";

const NEW_DAYS = 14;

function daysAgo(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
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

export default function RacketCard({ racket, index = 0 }: { racket: Racket; index?: number }) {
  const age = daysAgo(racket.addedAt);
  const isNew = age <= NEW_DAYS;
  const newLabel = age === 0 ? "Today" : `${age}d ago`;

  const tempSale = isTempSaleActive(racket);
  const effectiveAmountOff = (tempSale && racket.tempSaleAmountOff) ? racket.tempSaleAmountOff : (racket.amountOff || "");

  const discounted = racket.price ? calcDiscountedPrice(racket.price, effectiveAmountOff) : null;

  const savePct = (() => {
    if (!racket.price || !effectiveAmountOff || effectiveAmountOff === "$0" || effectiveAmountOff === "") return null;
    const base = parseFloat(racket.price.replace(/[^0-9.]/g, ""));
    if (isNaN(base) || base <= 0) return null;
    if (effectiveAmountOff.endsWith("%")) {
      const pct = parseFloat(effectiveAmountOff);
      return isNaN(pct) ? null : `${Math.round(pct)}% off`;
    }
    if (effectiveAmountOff.startsWith("$")) return `${effectiveAmountOff} off`;
    const off = parseFloat(effectiveAmountOff.replace(/[^0-9.]/g, ""));
    if (isNaN(off) || off <= 0) return null;
    return `${Math.round((off / base) * 100)}% off`;
  })();

  const hasReview = !!(racket.reviewUrl || (racket.featuredReviewUrls && racket.featuredReviewUrls.length > 0));

  void index; // reserved for future priority/lazy-load logic

  return (
    <Link
      href={`/typti/${racket.slug}`}
      className="group flex-shrink-0 flex flex-col transition-transform duration-200 hover:-translate-y-1"
    >
      {/* Image area — identical aspect + styling to PaddleCard */}
      <div
        className="relative w-full flex items-center justify-center flex-shrink-0 overflow-hidden rounded-2xl"
        style={{
          background: "#ffffff",
          border: "1px solid var(--border)",
          boxShadow: "0 4px 24px rgba(0,0,0,0.18)",
          aspectRatio: "3 / 4",
        }}
      >
        {/* Hover glow */}
        <div
          className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{ background: "radial-gradient(ellipse 70% 60% at 50% 50%, rgba(var(--sk-glow-rgb, 10,100,188), 0.30) 0%, transparent 70%)" }}
        />

        {racket.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={racket.image}
            alt={`${racket.brand} ${racket.name}`}
            className="relative z-10 w-full h-full object-contain"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-[rgba(var(--sk-a-rgb,90,157,249),0.1)]" />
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

        {/* String pattern badge — top right (plays the role shape badge does on PaddleCard) */}
        {racket.stringPattern && (
          <div className="absolute z-20" style={{ top: 10, right: 10 }}>
            <span
              style={{
                display: "block",
                fontFamily: "var(--font-jetbrains-mono)",
                fontSize: "8px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.75)",
                background: "rgba(0,0,0,0.45)",
                backdropFilter: "blur(6px)",
                padding: "3px 7px 3px",
                borderRadius: 6,
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              {racket.stringPattern}
            </span>
          </div>
        )}

        {/* Sale badge */}
        {tempSale && (
          <div className="absolute z-20" style={{ bottom: 10, right: 10 }}>
            <span
              style={{
                display: "block",
                fontFamily: "var(--font-jetbrains-mono)",
                fontSize: "8px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "var(--sk-on, #4ade80)",
                background: "var(--sk-fill, rgba(34,197,94,0.18))",
                backdropFilter: "blur(6px)",
                padding: "3px 7px 3px",
                borderRadius: 6,
                border: "1px solid rgba(34,197,94,0.35)",
              }}
            >
              SALE
            </span>
          </div>
        )}

        {/* Reviewed badge */}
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
                color: "#ffffff",
                textShadow: "0 1px 4px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.6)",
              }}
            >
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
        <div className="flex-1 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--sk-a, #60a5fa)" }}>
              {racket.brand}
            </p>
            <p className="font-bold text-sm leading-snug" style={{ color: "var(--text-primary)" }}>
              {racket.name}
            </p>
          </div>
        </div>

        {/* Price */}
        {racket.price && (
          <div className="flex items-baseline gap-2 mb-1">
            <span
              className="text-base font-bold"
              style={{
                color: discounted ? "var(--text-muted)" : "var(--text-primary)",
                textDecoration: discounted ? "line-through" : "none",
              }}
            >
              {racket.price}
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
        )}

        {/* Code badge */}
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
            PLAYBOOK
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1 text-xs font-semibold opacity-0 group-hover:opacity-100 transition-opacity duration-200" style={{ color: "var(--sk-a, #60a5fa)" }}>
          View Deal <span>→</span>
        </div>
      </div>
    </Link>
  );
}
