"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Flame, ChevronLeft, ChevronRight } from "lucide-react";
import { getTrending, paddles as allPaddles } from "@/data/paddles";
import { getTrendingPaddles, isTrendingExcluded, takeTopBySeriesDedup } from "@/lib/trending";
import { supabase } from "@/lib/supabaseClient";
import type { Paddle } from "@/types";

// ── Catalog distributions ─────────────────────────────────────────────────────
const SW_ALL = allPaddles.map((p) => p.swingWeight).filter((v) => v > 0);
const TW_ALL = allPaddles.map((p) => p.twistWeight).filter((v) => v > 0);
const WT_ALL = allPaddles.map((p) => parseFloat(p.weight)).filter((v) => !isNaN(v) && v > 0);
const BP_ALL = allPaddles.map((p) => p.balancePoint ?? 0).filter((v) => v > 0);

const ANIM_DURATION = 900;

function useAnimatedValue(target: number, duration = ANIM_DURATION): number {
  const [current, setCurrent] = useState(target);
  const prevTarget = useRef(target);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevTarget.current === target) return;
    const from = prevTarget.current;
    prevTarget.current = target;
    const start = performance.now();
    function tick(now: number) {
      const t = Math.min((now - start) / duration, 1);
      // ease-out cubic for smooth deceleration
      const eased = 1 - Math.pow(1 - t, 3);
      setCurrent(from + (target - from) * eased);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else setCurrent(target);
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);

  return current;
}

// Horizontal gauge: animated green fill + glowing dot showing catalog percentile
function GaugeBar({ values, currentValue }: { values: number[]; currentValue: number }) {
  const min = useMemo(() => Math.min(...values), [values]);
  const max = useMemo(() => Math.max(...values), [values]);
  const rawPct = values.length === 0 || currentValue <= 0
    ? 0
    : Math.max(2, Math.min(98, ((currentValue - min) / (max - min || 1)) * 100));
  const animPct = useAnimatedValue(rawPct);
  const pct = `${animPct.toFixed(1)}%`;

  return (
    <div style={{ position: "relative", height: 4, background: "rgba(255,255,255,0.12)", borderRadius: 2, margin: "8px 0 10px" }}>
      {/* Filled track */}
      <div style={{
        position: "absolute", left: 0, top: 0, bottom: 0,
        width: pct, background: "var(--sk-a, #4ade80)", borderRadius: 2,
        
      }} />
      {/* Dot marker */}
      <div style={{
        position: "absolute", top: "50%", left: pct,
        transform: "translate(-50%, -50%)",
        width: 9, height: 9,
        background: "var(--sk-a, #4ade80)", borderRadius: "50%",
        
      }} />
    </div>
  );
}

// Naked = no dark card background — renders against the section bg directly
function SpecChipNaked({
  label, value, unit, align = "center", allValues,
}: {
  label: string;
  value: number | string | undefined;
  unit: string;
  align?: "left" | "right" | "center";
  allValues: number[];
}) {
  let numericValue = 0;
  const decimals = typeof value === "number" && value < 10 ? 2 : 1;
  if (typeof value === "number") numericValue = value;
  else if (typeof value === "string") { const n = parseFloat(value); numericValue = !isNaN(n) ? n : 0; }

  const animated = useAnimatedValue(numericValue > 0 ? numericValue : 0);
  const display = numericValue > 0 ? animated.toFixed(decimals) : "—";

  return (
    <div style={{ textAlign: align }}>
      <div style={{ fontFamily: "var(--font-jetbrains-mono)", fontSize: "9px", fontWeight: 600, letterSpacing: "0.18em", textTransform: "uppercase" as const, color: "rgba(255,255,255,0.4)", marginBottom: 1 }}>
        {label}
      </div>
      <GaugeBar values={allValues} currentValue={numericValue} />
      <div style={{ fontFamily: "var(--font-jetbrains-mono)", fontSize: "clamp(16px, 2vw, 22px)", fontWeight: 700, lineHeight: 1, color: numericValue > 0 ? "#ffffff" : "rgba(255,255,255,0.3)", letterSpacing: "-0.02em" }}>
        {display}
      </div>
      <div style={{ fontFamily: "var(--font-jetbrains-mono)", fontSize: "9px", color: "rgba(255,255,255,0.35)", marginTop: 2, letterSpacing: "0.1em" }}>
        {unit}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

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

function getCode(paddle: Paddle): string {
  const isSelkirk = paddle.brand === "Selkirk" || paddle.brand === "SLK";
  return isSelkirk && !paddle.discountLink?.includes("lockerroompickleball.com")
    ? "INF-PLAYBOOK"
    : "PLAYBOOK";
}

function buildStaticList(): Paddle[] {
  const candidates = getTrending(100).filter((p) => p.image && !isTrendingExcluded(p.slug));
  return takeTopBySeriesDedup(candidates.map((p) => ({ paddle: p })), 10).map((t) => t.paddle);
}

export default function HottestPaddle() {
  const [list, setList] = useState<Paddle[]>(buildStaticList);
  const [idx, setIdx] = useState(0);
  const [opacity, setOpacity] = useState(1);
  const timer1 = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timer2 = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useRef(false);

  // Only advance the carousel while the section is on screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => { inView.current = entries[0].isIntersecting; },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    async function loadLive() {
      try {
        const [heartsRes, viewsRes] = await Promise.all([
          supabase.from("paddle_hearts").select("paddle_id, created_at"),
          fetch("/api/views/weighted?days=30", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        ]);
        const heartRecords = (heartsRes.data ?? []).map((row: { paddle_id: string; created_at: string }) => ({
          paddleId: row.paddle_id,
          createdAt: row.created_at,
        }));
        const viewCounts: Record<string, number> = viewsRes ?? {};
        const cutoff = Date.now() - 30 * 86400000;
        const filtered = heartRecords.filter((h: { paddleId: string; createdAt: string }) => new Date(h.createdAt).getTime() >= cutoff);
        const allTrending = getTrendingPaddles(allPaddles, filtered, allPaddles.length);
        const scored = allTrending
          .map((t) => ({ ...t, views: viewCounts[t.paddle.slug] ?? 0 }))
          .sort((a, b) => b.views - a.views || b.weightedScore - a.weightedScore)
          .filter((t) => !isTrendingExcluded(t.paddle.slug))
          .filter((t) => t.paddle.image);
        const top10 = takeTopBySeriesDedup(scored, 10).map((t) => t.paddle);
        if (top10.length >= 5) setList(top10);
      } catch {
        // keep static fallback
      }
    }
    loadLive();
  }, []);

  const goTo = useCallback((next: number) => {
    if (timer1.current) clearTimeout(timer1.current);
    if (timer2.current) clearTimeout(timer2.current);
    setOpacity(0);
    timer1.current = setTimeout(() => setIdx(next), 120);
    timer2.current = setTimeout(() => setOpacity(1), 150);
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      if (inView.current) goTo((idx + 1) % list.length);
    }, 15_000);
    return () => clearInterval(t);
  }, [idx, list.length, goTo]);

  if (list.length === 0) return null;

  const paddle = list[idx];
  const code = getCode(paddle);
  const discounted = paddle.price && paddle.amountOff ? calcDiscountedPrice(paddle.price, paddle.amountOff) : null;
  const shopLink = paddle.discountLink || `/paddles/${paddle.slug}`;
  const weightVal = parseFloat(paddle.weight);

  return (
    <section ref={sectionRef} className="relative w-full overflow-hidden" style={{ minHeight: "92vh" }}>
      <div className="absolute inset-0" style={{ background: "#0b0b0b" }} />
      <div className="absolute top-1/2 right-0 -translate-y-1/2 w-[70%] h-[80%] pointer-events-none" style={{ background: "radial-gradient(ellipse at center, rgba(var(--sk-glow-rgb, 10,100,188), 0.28) 0%, transparent 65%)" }} />

      <div className="relative z-10 container-xl flex items-center h-full py-16 md:py-24" style={{ minHeight: "92vh" }}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center w-full">

          {/* Left — Copy */}
          <div className="max-w-xl" style={{ opacity, transition: "opacity 0.25s ease" }}>
            <div className="flex items-center gap-2 mb-5">
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest"
                style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.45 * var(--sk-k, 1)))", color: "var(--sk-a, #60a5fa)", backdropFilter: "blur(8px)" }}
              >
                <Flame className="w-3 h-3" />
                Currently Trending
              </div>
            </div>

            <h2
              className="volt-display font-extrabold tracking-tight leading-[0.93] mb-4 text-white"
              style={{ fontSize: "clamp(1.8rem, 4vw, 3.5rem)", textShadow: "0 2px 24px rgba(0,0,0,0.5)" }}
            >
              {paddle.brand} {paddle.name}
            </h2>

            {/* Mobile paddle image */}
            <div className="lg:hidden flex flex-col items-center mb-6">
              <Link href={`/paddles/${paddle.slug}`} className="relative">
                {paddle.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={paddle.image}
                    alt={`${paddle.brand} ${paddle.name}`}
                    style={{
                      width: "240px",
                      maxWidth: "72vw",
                      height: "280px",
                      objectFit: "contain",
                      filter: "drop-shadow(0 12px 32px rgba(0,0,0,0.6))",
                    }}
                  />
                )}
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                  <span
                    style={{
                      fontFamily: "var(--font-jetbrains-mono)",
                      fontSize: "10px",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      background: "var(--sk-fill, #fff800)",
                      color: "#000000",
                      padding: "3px 8px 4px",
                      borderRadius: 4,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {code}
                  </span>
                </div>
              </Link>
              {/* Mobile specs row */}
              <div className="grid grid-cols-4 gap-4 w-full max-w-[300px] mt-4">
                <SpecChipNaked label="Swing Wt" value={paddle.swingWeight} unit="SW" align="center" allValues={SW_ALL} />
                <SpecChipNaked label="Twist Wt" value={paddle.twistWeight} unit="TW" align="center" allValues={TW_ALL} />
                <SpecChipNaked label="Weight" value={!isNaN(weightVal) ? weightVal : paddle.weight} unit="oz" align="center" allValues={WT_ALL} />
                <SpecChipNaked label="Balance" value={paddle.balancePoint} unit="cm BP" align="center" allValues={BP_ALL} />
              </div>
            </div>

            <p className="text-lg md:text-xl leading-relaxed mb-6 font-light" style={{ color: "rgba(255,255,255,0.78)", maxWidth: "52ch" }}>
              Ranked by players like you — the paddles getting the most views, searches, and saves right now. We don&apos;t pick these. You do.
            </p>

            {paddle.price && (
              <div className="flex items-baseline gap-3 mb-8">
                {discounted ? (
                  <>
                    <span className="text-xl font-semibold line-through" style={{ color: "rgba(255,255,255,0.45)" }}>{paddle.price}</span>
                    <span className="text-4xl font-extrabold" style={{ color: "var(--sk-a, #60a5fa)" }}>{discounted}</span>
                  </>
                ) : (
                  <span className="text-3xl font-extrabold text-white">{paddle.price}</span>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
              <a
                href={shopLink}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex items-center justify-center gap-2 font-extrabold text-base px-9 py-4 rounded-2xl text-white tracking-wide transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                style={{ background: "var(--sk-fill, #0a64bc)", boxShadow: "0 0 40px rgba(var(--sk-glow-rgb, 10,100,188), 0.45), 0 4px 16px rgba(0,0,0,0.4)", letterSpacing: "0.05em" }}
              >
                BUY WITH DISCOUNT
                <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
              </a>
              <Link
                href={`/paddles/${paddle.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold px-6 py-4 rounded-2xl transition-all duration-200 hover:scale-[1.02]"
                style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", color: "rgba(255,255,255,0.85)", backdropFilter: "blur(8px)" }}
              >
                Full Review <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <p className="text-xs font-medium mb-6" style={{ color: "rgba(255,255,255,0.45)" }}>
              Use code <span className="font-mono font-bold" style={{ color: "rgba(var(--sk-dim-rgb, 100,160,255), 0.9)" }}>{code}</span> at checkout
            </p>

            {/* Arrows only — no dot indicators */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => goTo((idx - 1 + list.length) % list.length)}
                className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                style={{ background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.8)", border: "1px solid rgba(255,255,255,0.2)" }}
                aria-label="Previous paddle"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => goTo((idx + 1) % list.length)}
                className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                style={{ background: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.8)", border: "1px solid rgba(255,255,255,0.2)" }}
                aria-label="Next paddle"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <span className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                {idx + 1} / {list.length}
              </span>
            </div>
          </div>

          {/* Right — Paddle image (no card background) + specs below, desktop only */}
          <div
            className="hidden lg:flex flex-col items-center gap-6"
            style={{ opacity, transition: "opacity 0.25s ease" }}
          >
            {/* Paddle image — no card background */}
            <Link href={`/paddles/${paddle.slug}`} className="group transition-transform duration-300 hover:scale-105 relative">
              {paddle.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={paddle.image}
                  alt={`${paddle.brand} ${paddle.name}`}
                  style={{
                    width: "380px",
                    maxWidth: "90vw",
                    height: "420px",
                    objectFit: "contain",
                    filter: "drop-shadow(0 16px 48px rgba(0,0,0,0.6))",
                  }}
                />
              )}
              {/* Promo code badge on the paddle */}
              <div
                className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5"
              >
                <span
                  style={{
                    fontFamily: "var(--font-jetbrains-mono)",
                    fontSize: "11px",
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    background: "var(--sk-fill, #fff800)",
                    color: "#000000",
                    padding: "4px 10px 5px",
                    borderRadius: 4,
                    whiteSpace: "nowrap",
                  }}
                >
                  {code}
                </span>
              </div>
            </Link>

            {/* Specs row — directly below paddle, no dark card background */}
            <div className="grid grid-cols-4 gap-6 w-full max-w-[380px]">
              <SpecChipNaked label="Swing Wt" value={paddle.swingWeight} unit="SW" align="center" allValues={SW_ALL} />
              <SpecChipNaked label="Twist Wt" value={paddle.twistWeight} unit="TW" align="center" allValues={TW_ALL} />
              <SpecChipNaked label="Weight" value={!isNaN(weightVal) ? weightVal : paddle.weight} unit="oz" align="center" allValues={WT_ALL} />
              <SpecChipNaked label="Balance" value={paddle.balancePoint} unit="cm BP" align="center" allValues={BP_ALL} />
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
