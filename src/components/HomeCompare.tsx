"use client";

import { mixColor } from "@/lib/skin";
import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { canonicalMatchup } from "@/app/compare/[matchup]/helpers";

// ── Types ────────────────────────────────────────────────────────────────────

function norm(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export interface PaddleSummary {
  slug: string;
  brand: string;
  name: string;
  image?: string;
  shape: string;
  thickness: string;
  playStyle?: string;
  swingWeight: number;
  twistWeight: number;
  weight: string;
  balancePoint?: number;
  feelX?: number;
  feelY?: number;
  price?: string;
  ratings?: {
    power: number;
    spin: number;
    control: number;
    pop: number;
    handSpeed: number;
  };
}

export interface CatalogStats {
  swingWeight: { min: number; max: number; avg: number };
  twistWeight: { min: number; max: number; avg: number };
  weight: { min: number; max: number; avg: number };
}

interface Props {
  paddles: PaddleSummary[];
  catalogStats: CatalogStats;
  initialA?: PaddleSummary;
  initialB?: PaddleSummary;
}

// ── Paddle search combobox ────────────────────────────────────────────────────

function PaddleSearch({
  paddles,
  selected,
  onSelect,
  onClear,
  placeholder,
  exclude = [],
}: {
  paddles: PaddleSummary[];
  selected: PaddleSummary | null;
  onSelect: (p: PaddleSummary) => void;
  onClear?: () => void;
  placeholder: string;
  exclude?: string[];
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = useMemo(() => {
    const tokens = norm(query.trim()).split(/\s+/).filter(Boolean);
    return paddles
      .filter((p) => !exclude.includes(p.slug))
      .filter((p) => {
        if (!tokens.length) return true;
        const hay = norm(`${p.brand} ${p.name}`);
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 50);
  }, [paddles, query, exclude]);

  function handleSelect(p: PaddleSummary) {
    onSelect(p);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative w-full">
      {selected && !open ? (
        <div
          className="w-full flex items-center rounded-xl overflow-hidden"
          style={{
            background: "var(--lab-surface)",
            border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.4 * var(--sk-k, 1)))",
          }}
        >
          <button
            onClick={() => { setOpen(true); setQuery(""); }}
            className="flex-1 flex items-center gap-3 px-3 py-2.5 text-left transition-colors min-w-0"
          >
            {selected.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selected.image}
                alt={selected.name}
                className="w-8 h-8 object-contain flex-shrink-0"
              />
            )}
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-bold uppercase tracking-wider truncate"
                style={{ color: "var(--lab-text-muted)" }}
              >
                {selected.brand}
              </p>
              <p
                className="text-sm font-bold truncate"
                style={{ color: "var(--lab-text-primary)" }}
              >
                {selected.name}
              </p>
            </div>
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden
              style={{ color: "var(--lab-text-muted)", flexShrink: 0 }}
            >
              <path
                d="M4 6l4 4 4-4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          {onClear && (
            <button
              onClick={(e) => { e.stopPropagation(); onClear(); }}
              aria-label="Remove paddle"
              className="flex items-center justify-center px-2.5 py-2 flex-shrink-0 transition-colors hover:opacity-70"
              style={{
                borderLeft: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.2 * var(--sk-k, 1)))",
                color: "var(--lab-text-muted)",
              }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <input
          type="text"
          autoFocus={open}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
          style={{
            background: "var(--lab-surface)",
            border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.4 * var(--sk-k, 1)))",
            color: "var(--lab-text-primary)",
          }}
        />
      )}

      {open && (
        <div
          className="compare-dropdown-menu absolute left-0 right-0 mt-1 rounded-xl overflow-y-auto z-50"
          style={{
            background: "var(--lab-surface)",
            border: "1px solid var(--lab-border)",
            boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
            maxHeight: 280,
            top: "100%",
          }}
        >
          {filtered.length === 0 ? (
            <p
              className="px-3 py-3 text-sm"
              style={{ color: "var(--lab-text-muted)" }}
            >
              No paddles found
            </p>
          ) : (
            filtered.map((p) => (
              <button
                key={p.slug}
                onClick={() => handleSelect(p)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-white/5 transition-colors"
              >
                {p.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.image}
                    alt={p.name}
                    className="w-7 h-7 object-contain flex-shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--lab-text-muted)" }}
                  >
                    {p.brand}
                  </p>
                  <p
                    className="text-sm font-semibold truncate"
                    style={{ color: "var(--lab-text-primary)" }}
                  >
                    {p.name}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── Shared spec comparison bar ────────────────────────────────────────────────

function CompareBar({
  label,
  valA,
  valB,
  valC,
  min,
  max,
  unit = "",
}: {
  label: string;
  valA: number;
  valB: number;
  valC?: number;
  min: number;
  max: number;
  unit?: string;
}) {
  const range = max - min;
  const pctA = Math.max(2, Math.min(98, ((valA - min) / range) * 100));
  const pctB = Math.max(2, Math.min(98, ((valB - min) / range) * 100));
  const pctC = valC != null ? Math.max(2, Math.min(98, ((valC - min) / range) * 100)) : null;

  return (
    <div className="mb-5">
      <div className="flex items-center justify-between mb-2">
        <span
          className="text-[10px] font-extrabold uppercase tracking-[0.18em]"
          style={{ color: "var(--lab-text-muted)" }}
        >
          {label}
        </span>
        <div className="flex items-center gap-3">
          <span className="text-sm font-extrabold tabular-nums" style={{ color: "var(--sk-a, #5a9df9)" }}>
            {valA > 0 ? `${valA}${unit}` : "—"}
          </span>
          <span style={{ color: "var(--lab-text-muted)", fontSize: 10 }}>vs</span>
          <span className="text-sm font-extrabold tabular-nums" style={{ color: "var(--sk-b, #f97316)" }}>
            {valB > 0 ? `${valB}${unit}` : "—"}
          </span>
          {valC != null && (
            <>
              <span style={{ color: "var(--lab-text-muted)", fontSize: 10 }}>vs</span>
              <span className="text-sm font-extrabold tabular-nums" style={{ color: "var(--sk-c, #a855f7)" }}>
                {valC > 0 ? `${valC}${unit}` : "—"}
              </span>
            </>
          )}
        </div>
      </div>
      <div
        className="relative h-2 rounded-full"
        style={{
          background: "rgba(255,255,255,0.06)",
          borderRadius: "9999px",
          boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3)",
        }}
      >
        {valA > 0 && (
          <div
            className="absolute top-1/2"
            style={{
              left: `${pctA}%`,
              transform: "translate(-50%, -50%)",
              width: 12,
              height: 14,
              borderRadius: 4,
              background: "var(--sk-fill, #5a9df9)",
              boxShadow: "0 0 10px rgba(var(--sk-glow-rgb, 90,157,249), 0.6)",
            }}
          />
        )}
        {valB > 0 && (
          <div
            className="absolute top-1/2"
            style={{
              left: `${pctB}%`,
              transform: "translate(-50%, -50%)",
              width: 12,
              height: 14,
              borderRadius: 4,
              background: "var(--sk-b, #f97316)",
              boxShadow: "0 0 10px rgba(var(--sk-glow-rgb, 249,115,22), 0.6)",
            }}
          />
        )}
        {pctC !== null && valC && valC > 0 && (
          <div
            className="absolute top-1/2"
            style={{
              left: `${pctC}%`,
              transform: "translate(-50%, -50%)",
              width: 12,
              height: 14,
              borderRadius: 4,
              background: "var(--sk-c, #a855f7)",
              boxShadow: "0 0 10px rgba(168,85,247,0.6)",
            }}
          />
        )}
      </div>
      <div
        className="flex justify-between mt-1 text-[9px]"
        style={{ color: "var(--lab-text-muted)", opacity: 0.5 }}
      >
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

// ── Combined feel map (all paddles on one SVG) ────────────────────────────────

function CombinedFeelMap({
  dots,
}: {
  dots: Array<{ feelX: number; feelY: number; color: string; label: string }>;
}) {
  const size = 220;
  const pad = 28;
  const inner = size - pad * 2;
  return (
    <div>
      <div className="flex justify-center">
        <svg viewBox={`0 0 ${size} ${size}`} style={{ width: "100%", maxWidth: size, height: "auto", display: "block" }} aria-label="Feel map comparison">
          <rect x={pad} y={pad} width={inner} height={inner} fill="none" rx={3} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
          <line x1={pad + inner / 2} y1={pad} x2={pad + inner / 2} y2={pad + inner} strokeDasharray="3,3" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
          <line x1={pad} y1={pad + inner / 2} x2={pad + inner} y2={pad + inner / 2} strokeDasharray="3,3" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
          {[
            { x: pad + inner / 2, y: pad - 8, anchor: "middle", text: "CRISP" },
            { x: pad + inner / 2, y: pad + inner + 14, anchor: "middle", text: "BUTTERY" },
            { x: pad + 2, y: pad + inner / 2 + 3, anchor: "start", text: "DENSE" },
            { x: pad + inner - 2, y: pad + inner / 2 + 3, anchor: "end", text: "HOLLOW" },
          ].map(({ x, y, anchor, text }) => (
            <text key={text} x={x} y={y} textAnchor={anchor as "middle" | "start" | "end"} fontSize={7} fontFamily="ui-monospace,monospace" fontWeight="700" letterSpacing="0.1em" fill="rgba(255,255,255,0.3)">{text}</text>
          ))}
          {dots.map((d, i) => {
            const cx = pad + ((d.feelX + 1) / 2) * inner;
            const cy = pad + ((1 - d.feelY) / 2) * inner;
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={14} fill={mixColor(d.color, 7)} />
                <circle cx={cx} cy={cy} r={7} fill={d.color} opacity={0.9} />
                <circle cx={cx} cy={cy} r={11} fill="none" stroke={d.color} strokeWidth={1.2} opacity={0.45} />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
        {dots.map((d, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: d.color }} />
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--lab-text-muted)" }}>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Mini feel map (kept for single-paddle use) ─────────────────────────────────

function MiniFeelMap({
  feelX,
  feelY,
  color,
}: {
  feelX: number;
  feelY: number;
  color: string;
}) {
  const size = 120;
  const pad = 16;
  const inner = size - pad * 2;
  const cx = pad + ((feelX + 1) / 2) * inner;
  const cy = pad + ((1 - feelY) / 2) * inner;

  function xLabel(x: number) {
    if (x < -0.15) return "Dense";
    if (x > 0.15) return "Hollow";
    return "Neutral";
  }
  function yLabel(y: number) {
    if (y > 0.15) return "Crisp";
    if (y < -0.15) return "Buttery";
    return "Balanced";
  }

  return (
    <div>
      <p
        className="text-xs font-bold mb-1 text-center"
        style={{ color: "var(--lab-text-muted)" }}
      >
        {yLabel(feelY)} · {xLabel(feelX)}
      </p>
      <div className="flex justify-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          style={{ width: size, height: size, display: "block" }}
          aria-hidden
        >
          <rect
            x={pad}
            y={pad}
            width={inner}
            height={inner}
            fill="none"
            rx={3}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={1}
          />
          <line x1={pad + inner / 2} y1={pad} x2={pad + inner / 2} y2={pad + inner} strokeDasharray="2,2" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
          <line x1={pad} y1={pad + inner / 2} x2={pad + inner} y2={pad + inner / 2} strokeDasharray="2,2" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
          <text x={pad + inner / 2} y={pad - 4} textAnchor="middle" fontSize={7} fill="rgba(255,255,255,0.3)" fontFamily="ui-monospace,monospace">CRISP</text>
          <text x={pad + inner / 2} y={pad + inner + 10} textAnchor="middle" fontSize={7} fill="rgba(255,255,255,0.3)" fontFamily="ui-monospace,monospace">BUTTERY</text>
          <text x={pad + 2} y={pad + inner / 2 + 3} textAnchor="start" fontSize={6} fill="rgba(255,255,255,0.3)" fontFamily="ui-monospace,monospace">DENSE</text>
          <text x={pad + inner - 2} y={pad + inner / 2 + 3} textAnchor="end" fontSize={6} fill="rgba(255,255,255,0.3)" fontFamily="ui-monospace,monospace">HOLLOW</text>
          <circle cx={cx} cy={cy} r={6} fill="none" stroke={color} strokeWidth={1.5} opacity={0.8} />
          <circle cx={cx} cy={cy} r={3} fill={color} />
        </svg>
      </div>
    </div>
  );
}

// ── Rating bar ────────────────────────────────────────────────────────────────

function RatingRow({
  label,
  valA,
  valB,
  valC,
}: {
  label: string;
  valA: number;
  valB: number;
  valC?: number;
}) {
  if (valC !== undefined) {
    return (
      <div className="mb-3">
        <span
          className="text-[9px] font-extrabold uppercase tracking-wider"
          style={{ color: "var(--lab-text-muted)" }}
        >
          {label}
        </span>
        {[{ val: valA, color: "var(--sk-a, #5a9df9)" }, { val: valB, color: "var(--sk-b, #f97316)" }, { val: valC, color: "var(--sk-c, #a855f7)" }].map(({ val, color }, i) => (
          <div key={i} className="flex items-center gap-2 mt-1">
            <div
              className="flex-1 relative rounded-full overflow-hidden"
              style={{ height: 5, background: "rgba(255,255,255,0.07)" }}
            >
              <div style={{ width: `${(val / 10) * 100}%`, height: "100%", background: color, borderRadius: "inherit", opacity: 0.8 }} />
            </div>
            <span className="text-[10px] font-bold tabular-nums" style={{ color, minWidth: 14, textAlign: "right" }}>{val}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 mb-1.5">
      <div className="flex-1 flex items-center gap-1 justify-end">
        <span className="text-[10px] font-bold tabular-nums" style={{ color: "var(--sk-a, #5a9df9)" }}>
          {valA}
        </span>
        <div
          className="rounded-full"
          style={{
            height: 6,
            width: `${(valA / 10) * 60}px`,
            background: "var(--sk-fill, #5a9df9)",
            opacity: 0.8,
          }}
        />
      </div>
      <span
        className="text-[9px] font-extrabold uppercase tracking-wider flex-shrink-0 w-16 text-center"
        style={{ color: "var(--lab-text-muted)" }}
      >
        {label}
      </span>
      <div className="flex-1 flex items-center gap-1">
        <div
          className="rounded-full"
          style={{
            height: 6,
            width: `${(valB / 10) * 60}px`,
            background: "var(--sk-b, #f97316)",
            opacity: 0.8,
          }}
        />
        <span className="text-[10px] font-bold tabular-nums" style={{ color: "var(--sk-b, #f97316)" }}>
          {valB}
        </span>
      </div>
    </div>
  );
}

// ── Paddle panel (one side) ───────────────────────────────────────────────────

function PaddlePanel({
  paddle,
  color,
  align,
}: {
  paddle: PaddleSummary;
  color: string;
  align: "left" | "center" | "right";
}) {
  const textAlign = align === "left" ? "text-right" : align === "center" ? "text-center" : "text-left";
  const itemsClass = align === "left" ? "items-end" : align === "center" ? "items-center" : "items-start";
  const badgeJustify = align === "left" ? "justify-end" : align === "center" ? "justify-center" : "justify-start";

  return (
    <div className={`flex flex-col ${itemsClass}`}>
      {/* Image */}
      <div
        className="w-full rounded-2xl mb-4 flex items-center justify-center"
        style={{
          background: "rgba(255,255,255,0.03)",
          border: `1.5px solid ${mixColor(color, 25)}`,
          boxShadow: `0 0 40px ${mixColor(color, 6)}`,
          aspectRatio: "1/1",
          maxHeight: 220,
          overflow: "hidden",
        }}
      >
        {paddle.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={paddle.image}
            alt={`${paddle.brand} ${paddle.name}`}
            className="w-full h-full object-contain p-4"
            style={{ filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.5))" }}
          />
        ) : (
          <div
            className="w-16 h-16 rounded-full"
            style={{ background: color, opacity: 0.2 }}
          />
        )}
      </div>

      {/* Name */}
      <p
        className={`text-[10px] font-extrabold uppercase tracking-widest mb-0.5 ${textAlign}`}
        style={{ color }}
      >
        {paddle.brand}
      </p>
      <p
        className={`text-sm font-black leading-tight mb-2 ${textAlign}`}
        style={{ color: "var(--lab-text-primary)" }}
      >
        {paddle.name}
      </p>

      {/* Badges */}
      <div className={`flex flex-wrap gap-1.5 mb-3 ${badgeJustify}`}>
        <span
          className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
          style={{ background: "rgba(255,255,255,0.07)", color: "var(--lab-text-muted)" }}
        >
          {paddle.shape}
        </span>
        <span
          className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
          style={{ background: "rgba(255,255,255,0.07)", color: "var(--lab-text-muted)" }}
        >
          {paddle.thickness}
        </span>
        {paddle.playStyle && (
          <span
            className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
            style={{
              background:
                paddle.playStyle === "power"
                  ? "var(--sk-chip-bg, rgba(251,146,60,0.15))"
                  : paddle.playStyle === "control"
                  ? "var(--sk-chip-bg, rgba(99,102,241,0.15))"
                  : "var(--sk-chip-bg, rgba(34,197,94,0.15))",
              color:
                paddle.playStyle === "power"
                  ? "var(--sk-chip-text, #fb923c)"
                  : paddle.playStyle === "control"
                  ? "var(--sk-chip-text, #818cf8)"
                  : "var(--sk-chip-text, #4ade80)",
            }}
          >
            {paddle.playStyle}
          </span>
        )}
      </div>

      {/* Price */}
      {paddle.price && (
        <p
          className={`text-lg font-extrabold tabular-nums ${textAlign}`}
          style={{ color: "var(--lab-text-primary)" }}
        >
          {paddle.price}
        </p>
      )}
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

function sessionGet(key: string, all: PaddleSummary[]): PaddleSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const slug = sessionStorage.getItem(key);
    return slug ? (all.find((p) => p.slug === slug) ?? null) : null;
  } catch { return null; }
}

export default function HomeCompare({ paddles, catalogStats, initialA, initialB }: Props) {
  const [paddleA, setPaddleA] = useState<PaddleSummary | null>(
    () => sessionGet("hc_a", paddles) ?? initialA ?? null
  );
  const [paddleB, setPaddleB] = useState<PaddleSummary | null>(
    () => sessionGet("hc_b", paddles) ?? initialB ?? null
  );
  const [paddleC, setPaddleC] = useState<PaddleSummary | null>(
    () => sessionGet("hc_c", paddles)
  );

  useEffect(() => {
    try {
      if (paddleA) sessionStorage.setItem("hc_a", paddleA.slug);
      else sessionStorage.removeItem("hc_a");
    } catch {}
  }, [paddleA]);
  useEffect(() => {
    try {
      if (paddleB) sessionStorage.setItem("hc_b", paddleB.slug);
      else sessionStorage.removeItem("hc_b");
    } catch {}
  }, [paddleB]);
  useEffect(() => {
    try {
      if (paddleC) sessionStorage.setItem("hc_c", paddleC.slug);
      else sessionStorage.removeItem("hc_c");
    } catch {}
  }, [paddleC]);

  const bothSelected = paddleA && paddleB;
  const threeSelected = !!(paddleA && paddleB && paddleC);
  const compareUrl = threeSelected
    ? `/compare?a=${paddleA.slug}&b=${paddleB.slug}&c=${paddleC!.slug}`
    : bothSelected
    ? `/compare/${canonicalMatchup(paddleA.slug, paddleB.slug)}`
    : "/compare";

  const hasRatings = bothSelected && paddleA.ratings && paddleB.ratings;
  const ratingC = threeSelected && paddleC?.ratings ? paddleC.ratings : undefined;

  return (
    <section
      className="py-10 md:py-14"
      style={{ background: "var(--lab-bg)" }}
      aria-label="Compare paddles side by side"
    >
      <div className="container-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <p
            className="text-[10px] font-extrabold uppercase tracking-[0.2em] mb-1"
            style={{ color: "var(--lab-green-cta)" }}
          >
            Side-by-Side
          </p>
          <h2
            className="text-2xl md:text-3xl font-black tracking-tight"
            style={{ color: "var(--lab-text-primary)" }}
          >
            Compare Any Paddles
          </h2>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--lab-text-body)" }}
          >
            Search and select two or three paddles to see how they stack up.
          </p>
        </div>
        <Link
          href="/compare"
          className="text-xs font-semibold transition-opacity hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--lab-text-muted)" }}
        >
          Advanced compare →
        </Link>
      </div>

      {/* Paddle selectors — 3 columns */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto_1fr] gap-3 items-center mb-8">
        <PaddleSearch
          paddles={paddles}
          selected={paddleA}
          onSelect={setPaddleA}
          onClear={() => setPaddleA(null)}
          placeholder="Search paddle A…"
          exclude={[paddleB?.slug, paddleC?.slug].filter((s): s is string => !!s)}
        />
        <div
          className="text-sm font-black hidden sm:flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0 self-center"
          style={{
            background: "var(--lab-surface)",
            border: "1px solid var(--lab-border)",
            color: "var(--lab-text-muted)",
          }}
        >
          vs
        </div>
        <PaddleSearch
          paddles={paddles}
          selected={paddleB}
          onSelect={setPaddleB}
          onClear={() => setPaddleB(null)}
          placeholder="Search paddle B…"
          exclude={[paddleA?.slug, paddleC?.slug].filter((s): s is string => !!s)}
        />
        <div
          className="text-sm font-black hidden sm:flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0 self-center"
          style={{
            background: "var(--lab-surface)",
            border: "1px solid var(--lab-border)",
            color: "var(--lab-text-muted)",
          }}
        >
          vs
        </div>
        <PaddleSearch
          paddles={paddles}
          selected={paddleC}
          onSelect={setPaddleC}
          onClear={() => setPaddleC(null)}
          placeholder="Add a 3rd paddle…"
          exclude={[paddleA?.slug, paddleB?.slug].filter((s): s is string => !!s)}
        />
      </div>

      {/* ── Comparison display ── */}
      {bothSelected && (
        <div
          className="rounded-2xl p-5 md:p-8"
          style={{
            background: "var(--lab-surface)",
            border: "1px solid var(--lab-border)",
          }}
        >
          {/* Top: images + names */}
          {threeSelected ? (
            <div className="grid grid-cols-3 gap-3 mb-8">
              <PaddlePanel paddle={paddleA} color="var(--sk-a, #5a9df9)" align="center" />
              <PaddlePanel paddle={paddleB} color="var(--sk-b, #f97316)" align="center" />
              <PaddlePanel paddle={paddleC!} color="var(--sk-c, #a855f7)" align="center" />
            </div>
          ) : (
            <div className="grid grid-cols-[1fr_auto_1fr] gap-4 mb-8">
              <PaddlePanel paddle={paddleA} color="var(--sk-a, #5a9df9)" align="left" />
              <div
                className="flex items-center justify-center text-xs font-black self-stretch"
                style={{
                  color: "var(--lab-text-muted)",
                  borderLeft: "1px solid var(--lab-border)",
                  borderRight: "1px solid var(--lab-border)",
                  padding: "0 12px",
                  minWidth: 32,
                }}
              >
                <span style={{ writingMode: "vertical-rl" }}>vs</span>
              </div>
              <PaddlePanel paddle={paddleB} color="var(--sk-b, #f97316)" align="right" />
            </div>
          )}

          {/* Spec bars */}
          <div
            className="pt-5 mb-6"
            style={{ borderTop: "1px solid var(--lab-border)" }}
          >
            <p
              className="text-[10px] font-extrabold uppercase tracking-[0.2em] mb-4"
              style={{ color: "var(--lab-text-muted)" }}
            >
              Lab Measurements
            </p>
            <CompareBar
              label="Swing Weight"
              valA={paddleA.swingWeight}
              valB={paddleB.swingWeight}
              valC={paddleC?.swingWeight}
              min={catalogStats.swingWeight.min}
              max={catalogStats.swingWeight.max}
            />
            <CompareBar
              label="Twist Weight"
              valA={paddleA.twistWeight}
              valB={paddleB.twistWeight}
              valC={paddleC?.twistWeight}
              min={catalogStats.twistWeight.min}
              max={catalogStats.twistWeight.max}
            />
            {parseFloat(paddleA.weight) > 0 && parseFloat(paddleB.weight) > 0 && (
              <CompareBar
                label="Static Weight"
                valA={parseFloat(paddleA.weight)}
                valB={parseFloat(paddleB.weight)}
                valC={paddleC?.weight ? parseFloat(paddleC.weight) || undefined : undefined}
                min={catalogStats.weight.min}
                max={catalogStats.weight.max}
                unit=" oz"
              />
            )}
            {paddleA.balancePoint && paddleB.balancePoint && (
              <CompareBar
                label="Balance Point"
                valA={paddleA.balancePoint}
                valB={paddleB.balancePoint}
                valC={paddleC?.balancePoint}
                min={22.0}
                max={25.5}
                unit=" cm"
              />
            )}
          </div>

          {/* Ratings comparison */}
          {hasRatings && (
            <div
              className="pt-5 mb-6"
              style={{ borderTop: "1px solid var(--lab-border)" }}
            >
              <p
                className="text-[10px] font-extrabold uppercase tracking-[0.2em] mb-4"
                style={{ color: "var(--lab-text-muted)" }}
              >
                On-Court Ratings
              </p>
              {!paddleC && (
                <div className="grid grid-cols-[1fr_auto_1fr] gap-x-2 items-center mb-2">
                  <span
                    className="text-[9px] font-bold uppercase tracking-wider text-right"
                    style={{ color: "var(--sk-a, #5a9df9)" }}
                  >
                    {paddleA.name.split(" ")[0]}
                  </span>
                  <span />
                  <span
                    className="text-[9px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--sk-b, #f97316)" }}
                  >
                    {paddleB.name.split(" ")[0]}
                  </span>
                </div>
              )}
              <RatingRow label="Power"      valA={paddleA.ratings!.power}     valB={paddleB.ratings!.power}     valC={ratingC?.power} />
              <RatingRow label="Spin"       valA={paddleA.ratings!.spin}      valB={paddleB.ratings!.spin}      valC={ratingC?.spin} />
              <RatingRow label="Control"    valA={paddleA.ratings!.control}   valB={paddleB.ratings!.control}   valC={ratingC?.control} />
              <RatingRow label="Pop"        valA={paddleA.ratings!.pop}       valB={paddleB.ratings!.pop}       valC={ratingC?.pop} />
              <RatingRow label="Hand Speed" valA={paddleA.ratings!.handSpeed} valB={paddleB.ratings!.handSpeed} valC={ratingC?.handSpeed} />
            </div>
          )}

          {/* Feel map — single combined SVG with all paddles */}
          {paddleA.feelX !== undefined && paddleB.feelX !== undefined && (
            <div
              className="pt-5 mb-6"
              style={{ borderTop: "1px solid var(--lab-border)" }}
            >
              <p
                className="text-[10px] font-extrabold uppercase tracking-[0.2em] mb-4"
                style={{ color: "var(--lab-text-muted)" }}
              >
                Feel Map
              </p>
              <CombinedFeelMap dots={[
                { feelX: paddleA.feelX!, feelY: paddleA.feelY!, color: "var(--sk-a, #5a9df9)", label: paddleA.name.split(" ").slice(0, 2).join(" ") },
                { feelX: paddleB.feelX!, feelY: paddleB.feelY!, color: "var(--sk-b, #f97316)", label: paddleB.name.split(" ").slice(0, 2).join(" ") },
                ...(paddleC?.feelX !== undefined && paddleC.feelY !== undefined
                  ? [{ feelX: paddleC.feelX, feelY: paddleC.feelY, color: "var(--sk-c, #a855f7)", label: paddleC.name.split(" ").slice(0, 2).join(" ") }]
                  : []),
              ]} />
            </div>
          )}

          {/* CTA */}
          <div
            className="pt-5 flex flex-col sm:flex-row gap-3 items-center"
            style={{ borderTop: "1px solid var(--lab-border)" }}
          >
            <Link
              href={compareUrl}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 font-bold rounded-xl px-6 py-3 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
              style={{
                background: "var(--lab-green-cta)",
                color: "var(--lab-cta-text)",
                fontSize: "0.9rem",
                boxShadow: "0 0 24px var(--lab-green-glow), 0 4px 12px rgba(0,0,0,0.3)",
              }}
            >
              View Full Side-by-Side Breakdown
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                <path
                  d="M3 8h10M9 4l4 4-4 4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            <p
              className="text-xs text-center sm:text-left"
              style={{ color: "var(--lab-text-muted)" }}
            >
              Full breakdown includes feel maps, balance diagrams, dimensions &amp; more
            </p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!bothSelected && (
        <div
          className="rounded-2xl p-8 flex flex-col items-center text-center"
          style={{
            background: "var(--lab-surface)",
            border: "1px dashed var(--lab-border)",
          }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center mb-3"
            style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.1 * var(--sk-k, 1)))" }}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden
            >
              <path
                d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18"
                stroke="var(--sk-a, #5a9df9)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p
            className="text-sm font-semibold mb-1"
            style={{ color: "var(--lab-text-primary)" }}
          >
            {paddleA ? "Now select a second paddle" : "Select two paddles to compare"}
          </p>
          <p
            className="text-xs"
            style={{ color: "var(--lab-text-muted)" }}
          >
            Swing weight, twist weight, feel map, ratings &amp; more — side by side
          </p>
        </div>
      )}
      </div>
    </section>
  );
}
