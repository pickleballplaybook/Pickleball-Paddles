"use client";

import { mixColor } from "@/lib/skin";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { X, Search, Plus, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { Paddle } from "@/types";
import { getSimilarPaddles } from "@/lib/trending";
import { siteConfig } from "@/config/site";

const MAX_PADDLES  = 4;
const BROWSE_SIZES = [20, 50];

function norm(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
const COLORS = ["var(--sk-a, #5a9df9)", "var(--sk-b, #f97316)", "var(--sk-c, #a855f7)", "#4ade80"];

function getCode(brand: string, discountLink?: string): string {
  if (brand === "Selkirk" || brand === "SLK") {
    if (discountLink?.includes("lockerroompickleball.com")) return siteConfig.discountCode;
    return "INF-PLAYBOOK";
  }
  return siteConfig.discountCode;
}

// ── Pagination ────────────────────────────────────────────────────────────────

function BrowsePagination({
  page, totalPages, onPage,
}: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2 mt-6">
      <button onClick={() => onPage(page - 1)} disabled={page === 1}
        className="w-8 h-8 flex items-center justify-center rounded-lg disabled:opacity-30 transition-colors"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
        <ChevronLeft className="w-4 h-4" />
      </button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <button key={p} onClick={() => onPage(p)}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-colors"
          style={p === page ? { background: "var(--sk-fill, #0a64bc)", color: "#fff" } : { background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
          {p}
        </button>
      ))}
      <button onClick={() => onPage(page + 1)} disabled={page === totalPages}
        className="w-8 h-8 flex items-center justify-center rounded-lg disabled:opacity-30 transition-colors"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

// ── N-paddle spec bar ─────────────────────────────────────────────────────────

function SpecBar({
  label, values, colors, min, max, unit = "",
}: {
  label: string; values: number[]; colors: string[]; min: number; max: number; unit?: string;
}) {
  const range = max - min;
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.18em]" style={{ color: "var(--text-muted)" }}>
          {label}
        </span>
        <div className="flex items-center gap-3">
          {values.map((v, i) => (
            <span key={i} className="text-sm font-extrabold tabular-nums" style={{ color: colors[i] }}>
              {v > 0 ? `${v}${unit}` : "—"}
            </span>
          ))}
        </div>
      </div>
      <div className="relative h-2 rounded-full" style={{ background: "rgba(255,255,255,0.07)", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3)" }}>
        {values.map((v, i) => {
          if (!v || v <= 0) return null;
          const pct = Math.max(2, Math.min(98, ((v - min) / range) * 100));
          return (
            <div key={i} className="absolute top-1/2" style={{ left: `${pct}%`, transform: "translate(-50%, -50%)", width: 12, height: 14, borderRadius: 4, background: colors[i], boxShadow: `0 0 10px ${colors[i]}80` }} />
          );
        })}
      </div>
      <div className="flex justify-between mt-1 text-[9px]" style={{ color: "var(--text-muted)", opacity: 0.45 }}>
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
}

// ── Text spec row ─────────────────────────────────────────────────────────────

function SpecRow({
  label, values, count,
}: {
  label: string; values: (string | React.ReactNode)[]; count: number;
}) {
  return (
    <div className="py-3" style={{ borderTop: "1px solid var(--border)" }}>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] mb-2" style={{ color: "var(--text-muted)" }}>
        {label}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${count}, 1fr)`, gap: 12 }}>
        {values.map((v, i) => (
          <div key={i} className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {v ?? <span style={{ color: "var(--text-muted)" }}>—</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Combined feel map ─────────────────────────────────────────────────────────

function CombinedFeelMap({ paddles, colors }: { paddles: Paddle[]; colors: string[] }) {
  const W = 400, pad = 48, inner = W - pad * 2;
  const withCoords = paddles.filter((p) => p.feelX != null && p.feelY != null);
  if (withCoords.length === 0) return null;

  return (
    <div className="pt-5 pb-3">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] mb-4" style={{ color: "var(--text-muted)" }}>
        Feel Map
      </p>
      <div className="flex justify-center">
        <div className="relative w-full" style={{ maxWidth: 480 }}>
          <svg viewBox={`0 0 ${W} ${W}`} style={{ width: "100%", height: "auto" }} aria-label="Feel map comparison">
            <rect x={pad} y={pad} width={inner} height={inner} fill="none" rx={4} stroke="rgba(255,255,255,0.12)" strokeWidth={1.2} />
            <line x1={pad + inner / 2} y1={pad} x2={pad + inner / 2} y2={pad + inner} strokeDasharray="3,3" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
            <line x1={pad} y1={pad + inner / 2} x2={pad + inner} y2={pad + inner / 2} strokeDasharray="3,3" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
            {[
              { x: pad + inner / 2, y: pad - 12, anchor: "middle", text: "STIFF" },
              { x: pad + inner / 2, y: pad + inner + 18, anchor: "middle", text: "SOFT" },
              { x: pad + 2, y: pad + inner / 2 + 4, anchor: "start", text: "DENSE" },
              { x: pad + inner - 2, y: pad + inner / 2 + 4, anchor: "end", text: "HOLLOW" },
            ].map(({ x, y, anchor, text }) => (
              <text key={text} x={x} y={y} textAnchor={anchor as "middle" | "start" | "end"} fontSize={9} fontFamily="ui-monospace,monospace" fontWeight="700" letterSpacing="0.1em" fill="rgba(255,255,255,0.3)">{text}</text>
            ))}
            {paddles.map((p, i) => {
              if (p.feelX == null || p.feelY == null) return null;
              const cx = pad + ((p.feelX + 1) / 2) * inner;
              const cy = pad + ((1 - p.feelY) / 2) * inner;
              const color = colors[i];
              return (
                <g key={p.id}>
                  <circle cx={cx} cy={cy} r={18} fill={mixColor(color, 6)} />
                  <circle cx={cx} cy={cy} r={10} fill={color} opacity={0.9} />
                  <circle cx={cx} cy={cy} r={14} fill="none" stroke={color} strokeWidth={1.5} opacity={0.4} />
                  <text x={cx} y={cy + 24} textAnchor="middle" fontSize={8} fontFamily="ui-monospace,monospace" fontWeight="700" fill={color}>{String.fromCharCode(65 + i)}</text>
                </g>
              );
            })}
          </svg>
          {/* Legend */}
          <div className="flex flex-wrap justify-center gap-3 mt-2">
            {paddles.map((p, i) => (
              <div key={p.id} className="flex items-center gap-1.5">
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: colors[i] }} />
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  {String.fromCharCode(65 + i)} · {p.name.split(" ").slice(0, 2).join(" ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Balance point row ─────────────────────────────────────────────────────────

function BalanceRow({ paddles, colors }: { paddles: Paddle[]; colors: string[] }) {
  const withBP = paddles.filter((p) => p.balancePoint != null);
  if (withBP.length === 0) return null;
  const min = 22, max = 26;

  return (
    <div className="pt-5 pb-3" style={{ borderTop: "1px solid var(--border)" }}>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] mb-3" style={{ color: "var(--text-muted)" }}>
        Balance Point (cm from grip)
      </p>
      <div className="flex items-center justify-between mb-2 text-[10px] font-bold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.25)" }}>
        <span>Head-Light</span><span>Head-Heavy</span>
      </div>
      <div className="relative h-3 rounded-full mb-3" style={{ background: "rgba(255,255,255,0.07)" }}>
        <div style={{ position: "absolute", left: "30%", right: "30%", top: 0, bottom: 0, background: "rgba(74,222,128,0.1)", borderRadius: 6 }} />
        {paddles.map((p, i) => {
          if (!p.balancePoint) return null;
          const pct = Math.max(2, Math.min(98, ((p.balancePoint - min) / (max - min)) * 100));
          const color = colors[i];
          return (
            <div key={p.id} style={{ position: "absolute", left: `${pct}%`, top: "50%", transform: "translate(-50%, -50%)", width: 18, height: 18, borderRadius: "50%", background: color, boxShadow: `0 0 10px ${mixColor(color, 50)}`, border: "2px solid rgba(var(--sk-ink-rgb, 10,16,30), 0.9)", zIndex: i + 1 }} />
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${paddles.length}, 1fr)`, gap: 8 }}>
        {paddles.map((p, i) => (
          <div key={p.id} className="text-center">
            <span className="text-lg font-black tabular-nums" style={{ color: colors[i] }}>
              {p.balancePoint ? `${p.balancePoint}` : "—"}
            </span>
            {p.balancePoint && (
              <span className="text-xs ml-1" style={{ color: "var(--text-muted)" }}>
                {p.balancePoint < 23.5 ? "Head-Light" : p.balancePoint < 24.0 ? "Balanced" : "Head-Heavy"}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Rating bars for N paddles ─────────────────────────────────────────────────

function RatingsSection({ paddles, colors }: { paddles: Paddle[]; colors: string[] }) {
  const withRatings = paddles.filter((p) => p.ratings);
  if (withRatings.length === 0) return null;

  const categories: Array<{ label: string; key: keyof NonNullable<Paddle["ratings"]> }> = [
    { label: "Power", key: "power" },
    { label: "Spin", key: "spin" },
    { label: "Control", key: "control" },
    { label: "Pop", key: "pop" },
    { label: "Hand Speed", key: "handSpeed" },
  ];

  return (
    <div className="pt-5" style={{ borderTop: "1px solid var(--border)" }}>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] mb-4" style={{ color: "var(--text-muted)" }}>
        On-Court Ratings
      </p>
      {categories.map(({ label, key }) => (
        <div key={label} className="mb-4">
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>{label}</p>
          {paddles.map((p, i) => {
            const val = p.ratings?.[key] ?? 0;
            return (
              <div key={p.id} className="flex items-center gap-2 mb-1">
                <div className="flex-1 relative h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.07)" }}>
                  <div style={{ width: `${(val / 10) * 100}%`, height: "100%", background: colors[i], borderRadius: "inherit", opacity: 0.85 }} />
                </div>
                <span className="text-[10px] font-bold tabular-nums" style={{ color: colors[i], minWidth: 16, textAlign: "right" }}>{val || "—"}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ComparePage({ paddles, initialSlugs = [] }: { paddles: Paddle[]; initialSlugs?: string[] }) {
  const [selected, setSelected] = useState<Paddle[]>(() => {
    return initialSlugs
      .map((slug) => paddles.find((p) => p.slug === slug))
      .filter(Boolean)
      .slice(0, MAX_PADDLES) as Paddle[];
  });
  const [query,      setQuery]      = useState("");
  const [browseSize, setBrowseSize] = useState(20);
  const [browsePage, setBrowsePage] = useState(1);

  const searchResults = useMemo(() => {
    const tokens = norm(query.trim()).split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    return paddles
      .filter((p) => {
        if (selected.find((s) => s.id === p.id)) return false;
        const hay = norm(`${p.brand} ${p.name} ${p.shape}`);
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 8);
  }, [query, selected, paddles]);

  const browseList = useMemo(() => {
    const tokens = norm(query.trim()).split(/\s+/).filter(Boolean);
    const base = tokens.length
      ? paddles.filter((p) => {
          const hay = norm(`${p.brand} ${p.name} ${p.shape}`);
          return tokens.every((t) => hay.includes(t));
        })
      : paddles;
    return base.filter((p) => !selected.find((s) => s.id === p.id));
  }, [query, selected, paddles]);

  const browseTotalPages = Math.ceil(browseList.length / browseSize);
  const browsePaged      = browseList.slice((browsePage - 1) * browseSize, browsePage * browseSize);

  const similar = useMemo(() => {
    if (selected.length === 0) return [];
    return getSimilarPaddles(selected[0].id, paddles, 4).filter((p) => !selected.find((s) => s.id === p.id));
  }, [selected, paddles]);

  // Keep URL in sync with selected paddles (replaceState — no extra history entries)
  useEffect(() => {
    const params = new URLSearchParams();
    selected.forEach((p, i) => params.set(String.fromCharCode(97 + i), p.slug));
    const url = selected.length > 0 ? `/compare?${params}` : "/compare";
    window.history.replaceState(null, "", url);
  }, [selected]);

  function add(paddle: Paddle) {
    if (selected.length >= MAX_PADDLES) return;
    setSelected((prev) => [...prev, paddle]);
    setQuery("");
  }

  function remove(id: string) {
    setSelected((prev) => prev.filter((p) => p.id !== id));
  }

  function handleBrowsePage(p: number) {
    setBrowsePage(Math.max(1, Math.min(browseTotalPages, p)));
  }

  function handleBrowseSize(s: number) {
    setBrowseSize(s);
    setBrowsePage(1);
  }

  const canAdd = selected.length < MAX_PADDLES;

  return (
    <div className="min-h-screen pt-[168px]" style={{ background: "var(--bg-page)" }}>
      <div className="container-xl">

        {/* Header */}
        <div className="pt-10 pb-12 mb-10" style={{ borderBottom: "1px solid var(--border)" }}>
          <p className="text-xs font-bold uppercase tracking-widest mb-2 text-brand-500">Side-by-Side</p>
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight mb-3" style={{ color: "var(--text-primary)" }}>
            Compare Paddles
          </h1>
          <p className="text-lg max-w-xl" style={{ color: "var(--text-muted)" }}>
            Select up to {MAX_PADDLES} paddles to compare specs, feel map, balance, ratings, and pricing.
          </p>
        </div>

        {/* Search + selected pills */}
        <div className="mb-8">
          <div className="flex flex-wrap gap-3 mb-4">
            {selected.map((p, i) => (
              <div key={p.id} className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl text-sm font-semibold"
                style={{ background: "var(--bg-card)", border: `1px solid ${COLORS[i]}40`, color: "var(--text-primary)" }}>
                <span style={{ color: COLORS[i], fontWeight: 700 }}>{String.fromCharCode(65 + i)}</span>
                {p.brand} {p.name}
                <button onClick={() => remove(p.id)} className="w-5 h-5 rounded-md flex items-center justify-center hover:text-red-400 transition-colors" style={{ color: "var(--text-muted)" }} aria-label={`Remove ${p.name}`}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {selected.length === 0 && (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>No paddles selected yet. Search or pick from the list below.</p>
            )}
          </div>

          {canAdd && (
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: "var(--text-muted)" }} />
              <input
                type="text"
                placeholder="Search by brand or name…"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setBrowsePage(1); }}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500 transition-shadow"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
              />
              {searchResults.length > 0 && (
                <div className="absolute z-20 top-full mt-1 w-full rounded-xl overflow-hidden shadow-xl"
                  style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                  {searchResults.map((p) => (
                    <button key={p.id} onClick={() => add(p)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:text-brand-500 transition-colors"
                      style={{ borderBottom: "1px solid var(--border)", color: "var(--text-primary)" }}>
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wide block" style={{ color: "var(--text-muted)" }}>{p.brand}</span>
                        <span className="text-sm font-bold">{p.name}</span>
                        <span className="ml-2 text-xs" style={{ color: "var(--text-muted)" }}>{p.shape} · {p.thickness}</span>
                      </div>
                      <Plus className="w-4 h-4 flex-shrink-0" style={{ color: "var(--text-muted)" }} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {!canAdd && (
            <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
              Maximum of {MAX_PADDLES} paddles selected. Remove one to add another.
            </p>
          )}
        </div>

        {/* ── Full visual comparison ───────────────────────────────────────── */}
        {selected.length >= 2 && (
          <div className="mb-14">
            <div className="overflow-x-auto">
              <div style={{ minWidth: selected.length === 2 ? 500 : selected.length === 3 ? 680 : 820 }}>

                {/* Large paddle image cards */}
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${selected.length}, 1fr)`, gap: 16, marginBottom: 32 }}>
                  {selected.map((p, i) => {
                    const code = getCode(p.brand, p.discountLink);
                    const hasDiscount = !!p.amountOff && p.amountOff !== "$0" && p.amountOff !== "";
                    return (
                      <div key={p.id} className="flex flex-col rounded-2xl overflow-hidden" style={{ background: "var(--bg-card)", border: `1px solid ${COLORS[i]}33` }}>
                        {/* Large image */}
                        <Link href={`/paddles/${p.slug}`}
                          className="relative block flex-shrink-0"
                          style={{ aspectRatio: "4/5", background: "var(--bg-alt)" }}>
                          {p.image && (
                            <Image
                              src={p.image}
                              alt={`${p.brand} ${p.name}`}
                              fill
                              style={{ objectFit: "contain", padding: "8%", filter: "drop-shadow(0 12px 24px rgba(0,0,0,0.5))" }}
                              sizes="(max-width: 768px) 50vw, 300px"
                            />
                          )}
                          {/* Color top bar */}
                          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: COLORS[i] }} />
                          {/* Letter badge */}
                          <div style={{ position: "absolute", top: 10, left: 10, width: 24, height: 24, borderRadius: "50%", background: COLORS[i], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, color: "#fff" }}>
                            {String.fromCharCode(65 + i)}
                          </div>
                        </Link>

                        {/* Info */}
                        <div className="p-4 flex flex-col flex-1">
                          <p className="text-[10px] font-extrabold uppercase tracking-widest mb-0.5" style={{ color: COLORS[i] }}>{p.brand}</p>
                          <Link href={`/paddles/${p.slug}`}>
                            <p className="text-sm font-black leading-tight mb-2 hover:opacity-80 transition-opacity" style={{ color: "var(--text-primary)" }}>
                              {p.name}
                            </p>
                          </Link>
                          <div className="flex flex-wrap gap-1 mb-3">
                            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.07)", color: "var(--text-muted)" }}>{p.shape}</span>
                            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.07)", color: "var(--text-muted)" }}>{p.thickness}</span>
                            {p.playStyle && (
                              <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                                style={{
                                  background: p.playStyle === "power" ? "var(--sk-chip-bg, rgba(251,146,60,0.15))" : p.playStyle === "control" ? "var(--sk-chip-bg, rgba(99,102,241,0.15))" : "var(--sk-chip-bg, rgba(34,197,94,0.15))",
                                  color: p.playStyle === "power" ? "var(--sk-chip-text, #fb923c)" : p.playStyle === "control" ? "var(--sk-chip-text, #818cf8)" : "var(--sk-chip-text, #4ade80)",
                                }}>
                                {p.playStyle}
                              </span>
                            )}
                          </div>
                          {p.price && (
                            <p className="text-lg font-extrabold tabular-nums mt-auto mb-2" style={{ color: "var(--text-primary)" }}>{p.price}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {p.discountLink && (
                              <a href={p.discountLink} target="_blank" rel="noopener noreferrer sponsored"
                                className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg text-white transition-all hover:scale-105"
                                style={{ background: COLORS[i] }}>
                                {hasDiscount ? `${p.amountOff} off` : "Buy"} <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                            {hasDiscount && (
                              <span className="text-[9px] font-mono font-bold px-1.5 py-1 rounded-md" style={{ background: `${COLORS[i]}20`, color: COLORS[i] }}>
                                {code}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Spec comparison card */}
                <div className="rounded-2xl p-5 md:p-7 mb-6" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>

                  {/* Lab Measurements */}
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] mb-5" style={{ color: "var(--text-muted)" }}>
                    Lab Measurements
                  </p>
                  <SpecBar
                    label="Swing Weight"
                    values={selected.map((p) => p.swingWeight)}
                    colors={COLORS}
                    min={90} max={135}
                  />
                  <SpecBar
                    label="Twist Weight"
                    values={selected.map((p) => p.twistWeight)}
                    colors={COLORS}
                    min={2} max={9}
                  />
                  <SpecBar
                    label="Static Weight"
                    values={selected.map((p) => parseFloat(p.weight) || 0)}
                    colors={COLORS}
                    min={7.0} max={9.5}
                    unit=" oz"
                  />

                  {/* Text specs */}
                  <SpecRow
                    label="Shape"
                    values={selected.map((p) => p.shape)}
                    count={selected.length}
                  />
                  <SpecRow
                    label="Thickness"
                    values={selected.map((p) => p.thickness)}
                    count={selected.length}
                  />
                  <SpecRow
                    label="Play Style"
                    values={selected.map((p) => p.playStyle ?? "—")}
                    count={selected.length}
                  />
                  <SpecRow
                    label="Price"
                    values={selected.map((p) => p.price ?? "—")}
                    count={selected.length}
                  />
                  <SpecRow
                    label="Discount"
                    values={selected.map((p) => {
                      if (!p.amountOff || p.amountOff === "$0" || !p.discountLink) return "—";
                      const code = getCode(p.brand, p.discountLink);
                      return (
                        <span>
                          <a href={p.discountLink} target="_blank" rel="noopener noreferrer sponsored"
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-md hover:opacity-80"
                            style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.3 * var(--sk-k, 1)))", color: "var(--sk-a, #5a9df9)" }}>
                            {p.amountOff} off
                          </a>
                          <span className="ml-1 text-[9px] font-mono" style={{ color: "var(--text-muted)" }}>{code}</span>
                        </span>
                      );
                    })}
                    count={selected.length}
                  />

                  {/* Balance point */}
                  <BalanceRow paddles={selected} colors={COLORS} />

                  {/* View full review links */}
                  <div className="pt-5 mt-2" style={{ borderTop: "1px solid var(--border)" }}>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${selected.length}, 1fr)`, gap: 8 }}>
                      {selected.map((p, i) => (
                        <Link key={p.id} href={`/paddles/${p.slug}`}
                          className="inline-flex items-center justify-center gap-1 text-xs font-bold px-3 py-2 rounded-xl transition-all hover:scale-[1.02]"
                          style={{ background: `${COLORS[i]}18`, color: COLORS[i], border: `1px solid ${COLORS[i]}30` }}>
                          {p.name.split(" ").slice(0, 2).join(" ")} →
                        </Link>
                      ))}
                    </div>
                  </div>

                </div>
              </div>
            </div>

            {/* Full-width feel map — outside scroll container so it's always large */}
            <div className="rounded-2xl p-5 md:p-7 mt-6" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
              <CombinedFeelMap paddles={selected} colors={COLORS} />
            </div>

            {/* On-court ratings */}
            <div className="rounded-2xl p-5 md:p-7 mt-6" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
              <RatingsSection paddles={selected} colors={COLORS} />
            </div>
          </div>
        )}

        {/* Single-paddle prompt */}
        {selected.length === 1 && (
          <div className="rounded-2xl p-6 mb-8 flex items-center gap-4"
            style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.28 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))" }}>
            {selected[0].image && (
              <div className="w-12 h-12 flex-shrink-0 relative">
                <Image src={selected[0].image} alt={selected[0].name} fill className="object-contain" />
              </div>
            )}
            <div className="flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #60a5fa)" }}>{selected[0].brand}</p>
              <p className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>{selected[0].name}</p>
            </div>
            <p className="text-sm font-semibold" style={{ color: "var(--sk-a, #60a5fa)" }}>What would you like to compare it to?</p>
          </div>
        )}

        {/* ── Empty state ──────────────────────────────────────────────────── */}
        {selected.length === 0 && (
          <div className="rounded-2xl p-10 text-center mb-10" style={{ background: "var(--bg-section)", border: "1px solid var(--border)" }}>
            <p className="text-xl font-bold mb-1" style={{ color: "var(--text-muted)" }}>Pick a paddle to get started</p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>Search above or browse the list below.</p>
          </div>
        )}

        {/* ── Browse all paddles ───────────────────────────────────────────── */}
        {canAdd && (
          <div className="mb-16">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-extrabold tracking-tight" style={{ color: "var(--text-primary)" }}>
                {selected.length === 1 ? "What would you like to compare it to?" : "Browse All Paddles"}
              </h2>
              <div className="flex items-center gap-1.5">
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>Per page:</span>
                {BROWSE_SIZES.map((s) => (
                  <button key={s} onClick={() => handleBrowseSize(s)}
                    className="px-3 py-1 rounded-lg text-xs font-semibold transition-colors"
                    style={s === browseSize ? { background: "var(--sk-fill, #0a64bc)", color: "#fff" } : { background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            {browseList.length === 0 ? (
              <p className="text-sm py-8 text-center" style={{ color: "var(--text-muted)" }}>No paddles match your search.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {browsePaged.map((p) => (
                    <button key={p.id} onClick={() => add(p)}
                      className="group text-left rounded-2xl p-4 transition-all hover:shadow-md active:scale-[0.98]"
                      style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                      {p.image && (
                        <div className="relative h-28 mb-3">
                          <Image src={p.image} alt={p.name} fill className="object-contain" />
                        </div>
                      )}
                      <p className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--sk-a, #60a5fa)" }}>{p.brand}</p>
                      <p className="text-sm font-extrabold leading-snug group-hover:text-brand-500 transition-colors" style={{ color: "var(--text-primary)" }}>{p.name}</p>
                      <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{p.shape} · {p.thickness} · {p.price ?? "—"}</p>
                      <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors"
                        style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))", color: "var(--sk-a, #60a5fa)", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))" }}>
                        <Plus className="w-3 h-3" /> Add to compare
                      </div>
                    </button>
                  ))}
                </div>
                <BrowsePagination page={browsePage} totalPages={browseTotalPages} onPage={handleBrowsePage} />
              </>
            )}
          </div>
        )}

        {/* ── Similar paddles ──────────────────────────────────────────────── */}
        {similar.length > 0 && (
          <div className="mb-20">
            <h2 className="text-2xl font-extrabold tracking-tight mb-6" style={{ color: "var(--text-primary)" }}>
              Similar Paddles
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {similar.map((p) => (
                <Link key={p.id} href={`/paddles/${p.slug}`}
                  className="group rounded-2xl p-4 transition-shadow hover:shadow-lg"
                  style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                  {p.image && (
                    <div className="relative h-32 mb-3">
                      <Image src={p.image} alt={p.name} fill className="object-contain" />
                    </div>
                  )}
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>{p.brand}</p>
                  <p className="text-sm font-extrabold group-hover:text-brand-500 transition-colors" style={{ color: "var(--text-primary)" }}>{p.name}</p>
                  <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{p.shape} · {p.thickness} · SW {p.swingWeight}</p>
                  <button onClick={(e) => { e.preventDefault(); add(p); }} disabled={!canAdd}
                    className="mt-3 text-xs font-semibold transition-colors hover:text-brand-500 disabled:opacity-40"
                    style={{ color: "var(--text-muted)" }}>
                    + Add to compare
                  </button>
                </Link>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
