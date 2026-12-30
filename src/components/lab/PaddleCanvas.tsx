"use client";

import { mixColor } from "@/lib/skin";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { getTrending } from "@/data/paddles";
import { isTrendingExcluded, takeTopBySeriesDedup } from "@/lib/trending";
import type { Paddle } from "@/types";

// ── Fallback fan (no featured paddle) ────────────────────────────────────────
const FAN = [
  { rotate: -20, translateX: -140, translateY: 30, zIndex: 1, scale: 0.86, floatDuration: 4.2, floatDelay: 0.8 },
  { rotate:  18, translateX:  130, translateY: 30, zIndex: 2, scale: 0.86, floatDuration: 3.8, floatDelay: 1.5 },
  { rotate:  -1, translateX:    0, translateY:  0, zIndex: 3, scale: 1.00, floatDuration: 4.0, floatDelay: 0.0 },
];

function buildTopPaddles(): Paddle[] {
  const candidates = getTrending(50).filter((p) => p.image && !isTrendingExcluded(p.slug));
  return takeTopBySeriesDedup(candidates.map((p) => ({ paddle: p })), 3).map((t) => t.paddle);
}
const TOP_PADDLES = buildTopPaddles();

function FanDisplay() {
  const paddles = TOP_PADDLES;
  if (paddles.length === 0) return null;
  const displayOrder = paddles.length >= 3
    ? [paddles[1], paddles[2], paddles[0]]
    : [paddles[0], paddles[0], paddles[0]];

  return (
    <div className="relative w-full h-full" role="region" aria-label="Top trending paddles">
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 65%, var(--lab-green-dim) 0%, transparent 68%)", pointerEvents: "none" }} aria-hidden />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "relative", width: "72%", aspectRatio: "1 / 1" }}>
          {displayOrder.slice(0, 3).map((paddle, i) => {
            const f = FAN[i];
            return (
              <div key={`${paddle.id}-${i}`} style={{ position: "absolute", inset: 0, transform: `translateX(${f.translateX}px) translateY(${f.translateY}px) rotate(${f.rotate}deg) scale(${f.scale})`, transformOrigin: "50% 85%", zIndex: f.zIndex }}>
                <div style={{ width: "100%", height: "100%", animation: `lab-paddle-float ${f.floatDuration}s ease-in-out infinite`, animationDelay: `${f.floatDelay}s` }}>
                  <Link href={`/paddles/${paddle.slug}`} style={{ display: "block", position: "relative", width: "100%", height: "100%", filter: "drop-shadow(0 20px 44px rgba(0,0,0,0.6))", opacity: 0.82 }} aria-label={`View ${paddle.brand} ${paddle.name} specs`}>
                    <Image src={paddle.image!} alt={`${paddle.brand} ${paddle.name}`} fill style={{ objectFit: "contain" }} sizes="(max-width: 768px) 70vw, 420px" priority />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Shared annotation constants ───────────────────────────────────────────────
const PAD = 8;
const ATOP = PAD, ABOTTOM = 100 - PAD, ALEFT = PAD, ARIGHT = 100 - PAD;
const ASPAN = ABOTTOM - ATOP;
const ABLUE = "var(--sk-a, rgb(90,157,249))";
const ABLUE_FAINT = "rgba(var(--sk-a-rgb, 90,157,249), calc(0.45 * var(--sk-k, 1)))";

// ── Screen 1: Lab specs + dimension annotations ───────────────────────────────

function SpecsScreen({ paddle }: { paddle: Paddle }) {
  let wLeft = ALEFT, wRight = ARIGHT;
  if (paddle.paddleLength && paddle.paddleWidth) {
    const tl = parseFloat(paddle.paddleLength);
    const tw = parseFloat(paddle.paddleWidth);
    if (!isNaN(tl) && !isNaN(tw) && tl > 0) {
      const ws = (tw / tl) * ASPAN;
      wLeft  = 50 - ws / 2;
      wRight = 50 + ws / 2;
    }
  }
  const lenX   = ALEFT - 1;   // very close to paddle's left edge
  const widthY = ATOP  - 7;

  const hasSpecs = paddle.swingWeight > 0 || paddle.twistWeight > 0 || (paddle.weight && parseFloat(paddle.weight) > 0);

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center gap-3 px-2">
      {/* Large paddle */}
      <div
        className="relative flex-shrink-0"
        style={{ width: "clamp(180px, 62%, 280px)", aspectRatio: "1 / 1", filter: "drop-shadow(0 28px 56px rgba(0,0,0,0.75))" }}
      >
        {paddle.image && (
          <Image src={paddle.image} alt={paddle.name} fill style={{ objectFit: "contain" }} sizes="280px" priority />
        )}

        {/* Dimension annotations */}
        {(paddle.paddleLength || paddle.paddleWidth) && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}>
            {paddle.paddleLength && (
              <g>
                <line x1={ALEFT} y1={ATOP}    x2={lenX} y2={ATOP}    stroke={ABLUE_FAINT} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
                <line x1={ALEFT} y1={ABOTTOM} x2={lenX} y2={ABOTTOM} stroke={ABLUE_FAINT} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
                <line x1={lenX}  y1={ATOP}    x2={lenX} y2={ABOTTOM} stroke={ABLUE} strokeWidth={0.9} />
                <line x1={lenX - 1.8} y1={ATOP}    x2={lenX + 1.8} y2={ATOP}    stroke={ABLUE} strokeWidth={0.9} />
                <line x1={lenX - 1.8} y1={ABOTTOM} x2={lenX + 1.8} y2={ABOTTOM} stroke={ABLUE} strokeWidth={0.9} />
                <text x={lenX - 4} y={50} fontSize={5} fontFamily="ui-monospace,monospace" fontWeight="800" fill={ABLUE} paintOrder="stroke fill" stroke="rgba(var(--sk-ink-rgb, 10,16,30), 0.9)" strokeWidth={3} textAnchor="middle" dominantBaseline="middle" transform={`rotate(-90,${lenX - 4},50)`}>{paddle.paddleLength}</text>
              </g>
            )}
            {paddle.paddleWidth && (
              <g>
                <line x1={wLeft}  y1={ATOP} x2={wLeft}  y2={widthY} stroke={ABLUE_FAINT} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
                <line x1={wRight} y1={ATOP} x2={wRight} y2={widthY} stroke={ABLUE_FAINT} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
                <line x1={wLeft}  y1={widthY} x2={wRight} y2={widthY} stroke={ABLUE} strokeWidth={0.9} />
                <line x1={wLeft}  y1={widthY - 1.8} x2={wLeft}  y2={widthY + 1.8} stroke={ABLUE} strokeWidth={0.9} />
                <line x1={wRight} y1={widthY - 1.8} x2={wRight} y2={widthY + 1.8} stroke={ABLUE} strokeWidth={0.9} />
                <text x={(wLeft + wRight) / 2} y={widthY - 5} fontSize={5} fontFamily="ui-monospace,monospace" fontWeight="800" fill={ABLUE} paintOrder="stroke fill" stroke="rgba(var(--sk-ink-rgb, 10,16,30), 0.9)" strokeWidth={3} textAnchor="middle" dominantBaseline="middle">{paddle.paddleWidth}</text>
              </g>
            )}
          </svg>
        )}

        {/* Chips */}
        {hasSpecs && (
          <div style={{ position: "absolute", right: "-52px", top: "50%", transform: "translateY(-50%)", display: "flex", flexDirection: "column", gap: 8 }}>
            {paddle.swingWeight > 0 && (
              <div style={{ background: "rgba(var(--sk-ink-rgb, 10,16,30), 0.92)", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.3 * var(--sk-k, 1)))", borderRadius: 12, padding: "8px 10px", textAlign: "center", backdropFilter: "blur(8px)", minWidth: 44 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#fff", lineHeight: 1 }}>{paddle.swingWeight}</div>
                <div style={{ fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.75)", marginTop: 2, textTransform: "uppercase" }}>SW</div>
              </div>
            )}
            {paddle.twistWeight > 0 && (
              <div style={{ background: "rgba(var(--sk-ink-rgb, 10,16,30), 0.92)", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.3 * var(--sk-k, 1)))", borderRadius: 12, padding: "8px 10px", textAlign: "center", backdropFilter: "blur(8px)", minWidth: 44 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#fff", lineHeight: 1 }}>{paddle.twistWeight}</div>
                <div style={{ fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.75)", marginTop: 2, textTransform: "uppercase" }}>TW</div>
              </div>
            )}
            {paddle.weight && parseFloat(paddle.weight) > 0 && (
              <div style={{ background: "rgba(var(--sk-ink-rgb, 10,16,30), 0.92)", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.3 * var(--sk-k, 1)))", borderRadius: 12, padding: "8px 10px", textAlign: "center", backdropFilter: "blur(8px)", minWidth: 44 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#fff", lineHeight: 1 }}>{paddle.weight.replace(/ oz.*/, "")}</div>
                <div style={{ fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.75)", marginTop: 2, textTransform: "uppercase" }}>oz</div>
              </div>
            )}
          </div>
        )}
      </div>

      <p style={{ fontSize: 17, fontWeight: 600, color: "#fff", textAlign: "center", lineHeight: 1.4, maxWidth: "24ch" }}>
        Every paddle. Lab measured.
      </p>
    </div>
  );
}

// ── Screen 2: Feel map ────────────────────────────────────────────────────────

function FeelScreen({ paddle }: { paddle: Paddle }) {
  const W = 300, pad = 40, inner = W - pad * 2;
  const hasCoords = paddle.feelX != null && paddle.feelY != null;
  const cx = hasCoords ? pad + ((paddle.feelX! + 1) / 2) * inner : W / 2;
  const cy = hasCoords ? pad + ((1 - paddle.feelY!) / 2) * inner : W / 2;
  const blue = "rgba(var(--sk-a-rgb, 90,157,249), calc(0.6 * var(--sk-k, 1)))";

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-2">
      <p style={{ fontSize: 17, fontWeight: 600, color: "#fff", textAlign: "center", lineHeight: 1.4, maxWidth: "24ch" }}>
        How it actually feels on contact.
      </p>
      <svg viewBox={`0 0 ${W} ${W}`} style={{ width: "min(100%, 300px)", height: "auto" }} aria-label="Feel map">
        <rect x={pad} y={pad} width={inner} height={inner} fill="none" rx={3} style={{ stroke: blue, strokeWidth: 1.2 }} />
        {[1, 2, 3].map((i) => {
          const v = i * (inner / 4);
          return (
            <g key={i}>
              <line x1={pad + v} y1={pad} x2={pad + v} y2={pad + inner} style={{ stroke: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.12 * var(--sk-k, 1)))", strokeWidth: 1 }} />
              <line x1={pad} y1={pad + v} x2={pad + inner} y2={pad + v} style={{ stroke: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.12 * var(--sk-k, 1)))", strokeWidth: 1 }} />
            </g>
          );
        })}
        <line x1={pad + inner / 2} y1={pad} x2={pad + inner / 2} y2={pad + inner} strokeDasharray="3,2" style={{ stroke: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.28 * var(--sk-k, 1)))", strokeWidth: 0.8 }} />
        <line x1={pad} y1={pad + inner / 2} x2={pad + inner} y2={pad + inner / 2} strokeDasharray="3,2" style={{ stroke: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.28 * var(--sk-k, 1)))", strokeWidth: 0.8 }} />
        {[
          { x: pad + inner / 2, y: pad - 14, anchor: "middle", text: "CRISP" },
          { x: pad + inner / 2, y: pad + inner + 22, anchor: "middle", text: "BUTTERY" },
          { x: pad + 4,         y: pad + inner / 2 + 5, anchor: "start", text: "DENSE" },
          { x: pad + inner - 4, y: pad + inner / 2 + 5, anchor: "end",   text: "HOLLOW" },
        ].map(({ x, y, anchor, text }) => (
          <text key={text} x={x} y={y} textAnchor={anchor as "middle" | "start" | "end"} fontSize={11} fontFamily="ui-monospace,monospace" fontWeight="800" letterSpacing="0.12em" style={{ fill: "rgba(var(--sk-dim-rgb, 90,157,249), 0.6)" }}>{text}</text>
        ))}
        {hasCoords && (
          <>
            <circle cx={cx} cy={cy} r={22} fill="rgba(var(--sk-a-rgb, 90,157,249), calc(0.06 * var(--sk-k, 1)))" />
            <circle cx={cx} cy={cy} r={10} fill="var(--sk-a, rgb(90,157,249))" />
            <circle cx={cx} cy={cy} r={16} fill="none" stroke="rgba(var(--sk-a-rgb, 90,157,249), calc(0.3 * var(--sk-k, 1)))" strokeWidth={1.5} />
          </>
        )}
        {!hasCoords && (
          <text x={W / 2} y={W / 2 + 4} textAnchor="middle" fontSize={12} fontFamily="ui-monospace,monospace" fontWeight="600" style={{ fill: "rgba(255,255,255,0.3)" }}>Mapping in progress</text>
        )}
      </svg>

    </div>
  );
}

// ── Screen 3: Balance point ───────────────────────────────────────────────────

function BalanceScreen({ paddle }: { paddle: Paddle }) {
  const bp = paddle.balancePoint;
  const hasBalance = bp != null;

  // Balance point is measured in cm from the grip end (bottom of handle).
  // Convert paddle length to cm to find the correct vertical position in the image.
  const totalLengthInches = paddle.paddleLength ? parseFloat(paddle.paddleLength) : 15.75;
  const totalLengthCm = totalLengthInches * 2.54; // ≈ 40 cm typical

  // Image has 8% padding: paddle tip at 8% from top, grip end at 92% from top (84% span).
  // fracFromBottom = bp / totalLength  → topPct = 8 + (1 - fracFromBottom) * 84
  const topPct = hasBalance
    ? Math.max(10, Math.min(88, 8 + (1 - bp! / totalLengthCm) * 84))
    : 42;

  const min = 22, max = 26;
  const trackPct = hasBalance ? Math.max(0, Math.min(1, (bp! - min) / (max - min))) : 0.5;

  const label   = !hasBalance ? "—" : bp! < 23.5 ? "Head-Light" : bp! < 24.0 ? "Balanced" : "Head-Heavy";
  const accent  = !hasBalance ? "rgba(255,255,255,0.3)" : bp! < 23.5 ? "var(--sk-a, #60a5fa)" : bp! < 24.0 ? "var(--sk-a, #4ade80)" : "var(--sk-a, #fb923c)";
  const explainMap: Record<string, string> = {
    "Head-Light": "Fast swing, easy on the wrist — great for quick hands at the kitchen.",
    "Balanced":   "Even swing, predictable feel — suits all-around play at any level.",
    "Head-Heavy": "More momentum on drives — power players love it, slightly slower swing.",
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-4 px-6">
      <p style={{ fontSize: 17, fontWeight: 600, color: "#fff", textAlign: "center", lineHeight: 1.4, maxWidth: "24ch" }}>
        Where the weight lives in your hand.
      </p>
      {paddle.image && (
        <div className="relative flex-shrink-0" style={{ width: "clamp(130px, 48%, 200px)", aspectRatio: "1 / 1" }}>
          <Image
            src={paddle.image}
            alt={paddle.name}
            fill
            style={{ objectFit: "contain", opacity: 0.3, filter: "grayscale(0.4) brightness(0.5)" }}
            sizes="200px"
          />
          {hasBalance && (
            <>
              {/* Horizontal line at balance point */}
              <div
                style={{
                  position: "absolute",
                  left: "12%",
                  right: "12%",
                  top: `${topPct}%`,
                  height: 1.5,
                  background: `linear-gradient(90deg, transparent, ${mixColor(accent, 60)}, ${accent}, ${mixColor(accent, 60)}, transparent)`,
                  boxShadow: `0 0 6px ${mixColor(accent, 50)}`,
                }}
              />
              {/* Dot at balance point center */}
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: `${topPct}%`,
                  transform: "translate(-50%, -50%)",
                  width: 16, height: 16,
                  borderRadius: "50%",
                  background: accent,
                  boxShadow: `0 0 18px ${accent}, 0 0 6px ${accent}`,
                  border: "2px solid rgba(var(--sk-ink-rgb, 10,16,30), 0.9)",
                }}
              />
            </>
          )}
        </div>
      )}

      <div className="w-full max-w-xs">
        <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "rgba(255,255,255,0.3)" }}>
          <span>Head-Light</span>
          <span>Head-Heavy</span>
        </div>
        <div className="relative h-2 rounded-full" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.1 * var(--sk-k, 1)))" }}>
          <div style={{ position: "absolute", left: "30%", right: "30%", top: 0, bottom: 0, background: "rgba(var(--sk-a-rgb, 74,222,128), calc(0.14 * var(--sk-k, 1)))", borderRadius: 4 }} />
          {hasBalance && (
            <div style={{ position: "absolute", left: `${trackPct * 100}%`, top: "50%", transform: "translate(-50%, -50%)", width: 18, height: 18, borderRadius: "50%", background: accent, boxShadow: `0 0 12px ${accent}`, border: "2px solid rgba(var(--sk-ink-rgb, 10,16,30), 0.9)" }} />
          )}
        </div>
        <div className="mt-3 text-center">
          <span className="text-2xl font-black" style={{ color: accent }}>
            {hasBalance ? `${bp} cm` : "—"}
          </span>
          <span className="text-base font-semibold ml-2.5" style={{ color: "rgba(255,255,255,0.4)" }}>{label}</span>
        </div>
      </div>

    </div>
  );
}

// ── Screen 4: 5 tested categories (animated bars) ────────────────────────────

const STAT_DEFS = [
  { label: "POWER",      color: "var(--sk-a, #fb923c)", desc: "Serves from the baseline." },
  { label: "SPIN",       color: "var(--sk-a, #f472b6)", desc: "Topspin drives and cross-court penetration." },
  { label: "CONTROL",    color: "var(--sk-a, #818cf8)", desc: "Drops, resets, and dinks at the kitchen." },
  { label: "POP",        color: "var(--sk-a, #fff800)", desc: "Countering speed-ups." },
  { label: "HAND SPEED", color: "var(--sk-a, #4ade80)", desc: "Hands battles at the kitchen." },
] as const;

function deriveStats(paddle: Paddle): number[] {
  const style = paddle.playStyle ?? "all-court";
  const sw = paddle.swingWeight || 0;
  const defaults: Record<string, number[]> = {
    // [power, spin, control, pop, speed]
    power:       [88, 62, 48, 82, 55],
    control:     [52, 68, 92, 58, 78],
    "all-court": [68, 70, 70, 65, 72],
    spin:        [60, 94, 68, 62, 68],
  };
  const base = defaults[style] ?? defaults["all-court"];
  if (sw > 0) {
    const powerFromSW = Math.round(Math.min(100, Math.max(10, (sw - 95) / 35 * 100)));
    base[0] = Math.round(base[0] * 0.45 + powerFromSW * 0.55);
  }
  return base;
}

function StatsScreen({ paddle }: { paddle: Paddle }) {
  const [filledCount, setFilledCount] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pcts = deriveStats(paddle);

  useEffect(() => {
    setFilledCount(0);
    const timers = STAT_DEFS.map((_, i) =>
      setTimeout(() => setFilledCount(i + 1), 300 + i * 380)
    );
    return () => timers.forEach(clearTimeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="w-full h-full flex flex-col justify-center px-5 gap-2">
      <div
        className="text-center mb-2"
        style={{ fontFamily: "var(--font-jetbrains-mono, ui-monospace)", fontSize: 10, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.6)" }}
      >
        5 Categories · Tested On Court
      </div>

      {STAT_DEFS.map((stat, i) => {
        const pct = pcts[i];
        const isFilled = i < filledCount;
        const isActive = i === filledCount - 1;
        return (
          <div key={stat.label}>
            <div className="flex justify-between items-center mb-1">
              <span
                style={{
                  fontFamily: "var(--font-jetbrains-mono, ui-monospace)",
                  fontSize: 11, fontWeight: 800, letterSpacing: "0.12em",
                  color: isFilled ? stat.color : "rgba(255,255,255,0.18)",
                  transition: "color 0.3s ease",
                }}
              >
                {stat.label}
              </span>
              <span
                style={{
                  fontSize: 11, fontWeight: 700,
                  color: isFilled ? "rgba(255,255,255,0.55)" : "transparent",
                  transition: "color 0.3s ease",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {pct}
              </span>
            </div>
            <div className="relative rounded-full overflow-hidden" style={{ height: 8, background: "rgba(255,255,255,0.07)" }}>
              <div
                style={{
                  position: "absolute",
                  left: 0, top: 0, bottom: 0,
                  width: isFilled ? `${pct}%` : "0%",
                  borderRadius: "inherit",
                  background: `linear-gradient(90deg, ${mixColor(stat.color, 33)}, ${stat.color})`,
                  transition: isFilled ? "width 0.55s cubic-bezier(0.4,0,0.2,1)" : "none",
                  boxShadow: isActive ? `0 0 10px ${mixColor(stat.color, 50)}` : "none",
                }}
              />
            </div>
          </div>
        );
      })}

      <p className="text-center mt-2" style={{ fontSize: 10, color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.4)", letterSpacing: "0.06em", lineHeight: 1.5 }}>
        Every paddle rated on our on-court test methodology
      </p>
    </div>
  );
}

// ── Screen 5: Tested on court credibility ────────────────────────────────────

const PILLARS_NUMBERED = [
  { num: "01", label: "Power",      desc: "Serves from the baseline." },
  { num: "02", label: "Spin",       desc: "Topspin drives and cross-court penetration." },
  { num: "03", label: "Control",    desc: "Drops, resets, and dinks at the kitchen." },
  { num: "04", label: "Pop",        desc: "Countering speed-ups." },
  { num: "05", label: "Hand Speed", desc: "Hands battles at the kitchen." },
];

function CredScreen() {
  return (
    <div className="w-full h-full flex flex-col justify-center px-5 py-4 gap-4">
      {/* All 5 pillars — same size, 3-column grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px 10px" }}>
        {PILLARS_NUMBERED.map((p) => (
          <div key={p.num}>
            <div style={{ fontFamily: "var(--font-jetbrains-mono, ui-monospace)", fontSize: 28, fontWeight: 900, color: "var(--sk-a, #5a9df9)", lineHeight: 1, marginBottom: 5 }}>
              {p.num}
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#fff", marginBottom: 3 }}>{p.label}</div>
            <div style={{ fontSize: 11, lineHeight: 1.45, color: "rgba(255,255,255,0.45)" }}>{p.desc}</div>
          </div>
        ))}
      </div>

      {/* Bottom label — same style as "Every paddle. Lab measured." */}
      <p style={{ fontSize: 17, fontWeight: 600, color: "#fff", lineHeight: 1.4 }}>
        Tested on court. Not just on paper.
      </p>
    </div>
  );
}

// ── Animated showcase ─────────────────────────────────────────────────────────

const SCREEN_DEFS = [
  { id: "specs",   label: "LAB SPECS" },
  { id: "feel",    label: "FEEL MAP" },
  { id: "balance", label: "BALANCE" },
  { id: "results", label: "5 TESTS" },
  { id: "cred",    label: "HOW WE TEST" },
] as const;

function PaddleShowcase({ paddle }: { paddle: Paddle }) {
  const [screenIdx, setScreenIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  const idxRef = useRef(0);

  const goTo = (next: number) => {
    setVisible(false);
    setTimeout(() => {
      idxRef.current = next;
      setScreenIdx(next);
      setVisible(true);
    }, 280);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      goTo((idxRef.current + 1) % SCREEN_DEFS.length);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  const screen = SCREEN_DEFS[screenIdx];

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Screen content — first on desktop (pushed to top), second on mobile */}
      <div
        className="flex-1 relative order-2 lg:order-first"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(-8px)",
          transition: "opacity 0.28s ease, transform 0.28s ease",
        }}
      >
        {screen.id === "specs"   && <SpecsScreen   paddle={paddle} />}
        {screen.id === "feel"    && <FeelScreen    paddle={paddle} />}
        {screen.id === "balance" && <BalanceScreen paddle={paddle} />}
        {screen.id === "results" && <StatsScreen   paddle={paddle} />}
        {screen.id === "cred"    && <CredScreen />}
      </div>

      {/* Label row — first on mobile (above graphic), below graphic on desktop */}
      <div className="flex items-center justify-between px-1 py-2 flex-shrink-0 order-first lg:order-2">
        <span
          style={{
            fontFamily: "var(--font-jetbrains-mono, ui-monospace)",
            fontSize: 10, fontWeight: 800, letterSpacing: "0.22em", textTransform: "uppercase",
            color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.65)",
          }}
        >
          {screen.label}
        </span>
        <Link
          href={`/paddles/${paddle.slug}`}
          className="flex items-center gap-1 hover:opacity-80 transition-opacity"
          style={{ fontSize: 11, fontWeight: 700, color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.6)" }}
        >
          {paddle.brand} {paddle.name}
          <svg className="w-2.5 h-2.5" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>

      {/* Nav dots */}
      <div className="flex items-center justify-center gap-2.5 pt-1 flex-shrink-0 order-last">
        {SCREEN_DEFS.map((s, i) => (
          <button
            key={s.id}
            onClick={() => goTo(i)}
            aria-label={`Switch to ${s.label}`}
            style={{
              width: i === screenIdx ? 22 : 6,
              height: 6, borderRadius: 3,
              background: i === screenIdx ? "var(--sk-a, rgb(90,157,249))" : "rgba(var(--sk-a-rgb, 90,157,249), calc(0.22 * var(--sk-k, 1)))",
              border: "none", cursor: "pointer",
              transition: "width 0.3s ease, background 0.3s ease",
              padding: 0,
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export default function PaddleCanvas({ featuredPaddle }: { featuredPaddle?: Paddle | null }) {
  if (featuredPaddle?.image) {
    return <PaddleShowcase paddle={featuredPaddle} />;
  }
  return <FanDisplay />;
}
