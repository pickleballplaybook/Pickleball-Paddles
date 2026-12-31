"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { AdminNav } from "../_components/AdminNav";
import { Sparkles, Copy, Check, ChevronLeft, ChevronRight, Download, RefreshCw, Loader2, Pencil, X, Youtube, ExternalLink, Trash2 } from "lucide-react";
import { toBlob } from "html-to-image";
import JSZip from "jszip";
import type { Slide, Carousel } from "@/app/api/admin/carousels/generate/route";
import type { PaddleSlide, PaddleCarousel } from "@/app/api/admin/carousels/generate-paddle/route";
import type { ComparisonSlide, ComparisonCarousel } from "@/app/api/admin/carousels/generate-comparison/route";
import { paddles as paddleData } from "@/data/paddles";
import { ListSlideEditor, ListSlideView, isListSlide, type ListSlide } from "./ListSlides";
import { TOP10_SEED_KEY, buildTop10December2026 } from "./top10-december-2026";

const STORAGE_KEY = "pb_carousels_v7";
// Topics and cover titles of earlier batches, so new batches avoid repeating them.
const HISTORY_KEY = "pb_carousel_history_v1";
const LOGO = "/images/carousel-covers/logo.png";
const PADDLE_STORAGE_KEY = "pb_paddle_carousels_v3";
const COMPARISON_STORAGE_KEY = "pb_paddle_carousels_comparison_v1";
const PB_RED = "#5B8BFF";   // Maginite blue accent
const PB_NAVY = "#1A52E8";  // Maginite blue background
const PB_PADDLE_LOGO = "/images/Logo.png";

// ── Paddle color extraction ───────────────────────────────────────────────────

function hexToRgb(hex: string) {
  const v = parseInt(hex.replace("#", ""), 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

function accentTextColor(hex: string): string {
  try {
    const { r, g, b } = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? "#111111" : "#FFFFFF";
  } catch { return "#FFFFFF"; }
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s * 100, l * 100];
}

// Ordered by visual distinctiveness — used as fallback when two accent colors are too similar
const CONTRAST_PALETTE = ["#f97316", "#a855f7", "#4ade80", "#ef4444", "#facc15", "#06b6d4", "#ec4899"];

function colorDistance(hexA: string, hexB: string): number {
  try {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
  } catch { return 999; }
}

// If B is too similar to A, try a much lighter or darker shade of the same hue first.
// Only fall back to CONTRAST_PALETTE if same-hue variants are still too similar.
function resolveContrastAccent(hexA: string, hexB: string): string {
  if (colorDistance(hexA, hexB) >= 80) return hexB;
  try {
    const { r, g, b } = hexToRgb(hexA);
    const [h, s] = rgbToHsl(r, g, b);
    const dark  = hslToHex(h, Math.min(s + 15, 90), 22);
    const light = hslToHex(h, Math.max(s - 15, 50), 78);
    const darkDist  = colorDistance(hexA, dark);
    const lightDist = colorDistance(hexA, light);
    const best = darkDist >= lightDist ? dark : light;
    if (colorDistance(hexA, best) >= 60) return best;
  } catch { /* fall through */ }
  let best = CONTRAST_PALETTE[0], bestDist = 0;
  for (const c of CONTRAST_PALETTE) {
    const d = colorDistance(hexA, c);
    if (d > bestDist) { bestDist = d; best = c; }
  }
  return best;
}

// Returns the distinctive part of `name` relative to `otherName`.
// E.g. "J2CR M105 Crystal Blue Long Handle" vs "J2CR M105 Crystal Blue" → "Long Handle".
// If `name` has no suffix beyond the common prefix, returns "Standard".
function distinguishName(name: string, otherName: string): string {
  if (name === otherName) return name;
  let i = 0;
  const shorter = Math.min(name.length, otherName.length);
  while (i < shorter && name[i] === otherName[i]) i++;
  const suffix = name.slice(i).trim();
  return suffix || "Standard";
}

async function extractPaddleColors(imageUrl: string): Promise<{ bg: string; accent: string } | null> {
  try {
    const img = document.createElement("img");
    img.crossOrigin = "anonymous";
    const proxyUrl = `/api/admin/image-proxy?url=${encodeURIComponent(imageUrl)}`;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
      img.src = proxyUrl;
    });
    const SIZE = 80;
    const canvas = document.createElement("canvas");
    canvas.width = SIZE; canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, SIZE, SIZE);
    const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
    // 36 buckets × 10° each
    const hueBuckets = new Array(36).fill(0);
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 128) continue;
      if (r > 240 && g > 240 && b > 240) continue; // skip white bg
      const [h, s, l] = rgbToHsl(r, g, b);
      if (s < 20) continue;      // skip grays/blacks
      if (l < 8 || l > 92) continue; // skip near-black / near-white
      hueBuckets[Math.floor(h / 10)]++;
    }
    const maxCount = Math.max(...hueBuckets);
    if (maxCount < 12) return null; // not enough colored pixels
    const hue = hueBuckets.indexOf(maxCount) * 10 + 5;
    return {
      bg:     hslToHex(hue, 55, 11),  // very dark, saturated
      accent: hslToHex(hue, 88, 68),  // vivid, lighter
    };
  } catch {
    return null;
  }
}

// ── Theme from palette ────────────────────────────────────────────────────────

function getPaddleTheme(palette?: { bg: string; accent: string }) {
  if (!palette) {
    return {
      bg:            PB_NAVY,
      text:          "#FFFFFF",
      textSub:       "#f0ede5",
      textMuted:     "rgba(255,255,255,0.3)",
      axisLabel:     "rgba(255,255,255,0.88)",
      accent:        PB_RED,
      divider:       "rgba(255,255,255,0.07)",
      coverGrad:     "linear-gradient(to bottom, rgba(10,30,130,0.3) 0%, rgba(10,30,130,0.03) 30%, rgba(10,30,130,0.75) 65%, rgba(8,22,110,0.98) 100%)",
      perfGrad:      "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 48%, rgba(10,30,130,0.80) 68%, rgba(8,22,110,0.97) 100%)",
      gridBorder:    "rgba(255,255,255,0.12)",
      gridLine:      "rgba(255,255,255,0.1)",
      chipBg:        "rgba(255,255,255,0.12)",
      chipBorder:    "rgba(255,255,255,0.4)",
      chipText:      "#FFFFFF",
      urlText:       "rgba(255,255,255,0.5)",
      swipeText:     "rgba(255,255,255,0.35)",
      ytBadgeBg:     PB_RED,
      accentText:    accentTextColor(PB_RED),
      codeBoxBg:     "rgba(91,139,255,0.12)",
      codeBoxBorder: PB_RED,
    };
  }
  const { bg, accent } = palette;
  const { r, g, b } = hexToRgb(bg);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const d = lum < 0.5; // is dark background
  const rgb = `${r},${g},${b}`;
  return {
    bg,
    text:          d ? "#FFFFFF" : "#111111",
    textSub:       d ? "rgba(255,255,255,0.78)" : "rgba(0,0,0,0.65)",
    textMuted:     d ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.3)",
    axisLabel:     d ? "rgba(255,255,255,0.88)" : "rgba(0,0,0,0.65)",
    accent,
    divider:       d ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)",
    coverGrad:     d
      ? `linear-gradient(to bottom, rgba(${rgb},0.3) 0%, rgba(${rgb},0.03) 30%, rgba(${rgb},0.75) 65%, rgba(${rgb},0.98) 100%)`
      : `linear-gradient(to bottom, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 25%, rgba(255,255,255,0.82) 65%, rgba(255,255,255,0.97) 100%)`,
    perfGrad:      d
      ? `linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 48%, rgba(${rgb},0.80) 68%, rgba(${rgb},0.97) 100%)`
      : `linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 48%, rgba(255,255,255,0.82) 68%, rgba(255,255,255,0.97) 100%)`,
    gridBorder:    d ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)",
    gridLine:      d ? "rgba(255,255,255,0.1)"  : "rgba(0,0,0,0.07)",
    chipBg:        d ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.06)",
    chipBorder:    d ? "rgba(255,255,255,0.4)"  : "rgba(0,0,0,0.18)",
    chipText:      d ? "#FFFFFF" : "#111111",
    urlText:       d ? "rgba(255,255,255,0.5)"  : "rgba(0,0,0,0.45)",
    swipeText:     d ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.3)",
    ytBadgeBg:     accent,
    accentText:    accentTextColor(accent),
    codeBoxBg:     d ? `rgba(${rgb},0.5)` : "rgba(0,0,0,0.05)",
    codeBoxBorder: accent,
  };
}
type PaddleTheme = ReturnType<typeof getPaddleTheme>;

// White-background variant — keeps the paddle's accent for branding
function getWhiteTheme(accent: string): PaddleTheme {
  return {
    bg:            "#FFFFFF",
    text:          "#111111",
    textSub:       "rgba(0,0,0,0.6)",
    textMuted:     "rgba(0,0,0,0.3)",
    axisLabel:     "rgba(0,0,0,0.65)",
    accent,
    divider:       "rgba(0,0,0,0.08)",
    coverGrad:     "",
    perfGrad:      "",
    gridBorder:    "rgba(0,0,0,0.1)",
    gridLine:      "rgba(0,0,0,0.07)",
    chipBg:        "rgba(0,0,0,0.05)",
    chipBorder:    "rgba(0,0,0,0.18)",
    chipText:      "#111111",
    urlText:       "rgba(0,0,0,0.45)",
    swipeText:     "rgba(0,0,0,0.3)",
    ytBadgeBg:     accent,
    accentText:    accentTextColor(accent),
    codeBoxBg:     "rgba(0,0,0,0.04)",
    codeBoxBorder: accent,
  };
}

function AppleIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
    </svg>
  );
}

// ── Sub-components for each slide type ────────────────────────────────────────

function LogoFooter() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "10px", paddingTop: "8px", borderTop: "1px solid rgba(255,255,255,0.07)", flexShrink: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO} alt="" crossOrigin="anonymous" style={{ width: "13px", height: "13px", borderRadius: "3px" }} />
      <span style={{ color: "rgba(255,255,255,0.28)", fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>
        @pickleballdrillsapp
      </span>
    </div>
  );
}

function HookSlide({ slide, coverPhoto, titlePosition }: {
  slide: Extract<Slide, { type: "hook" }>;
  coverPhoto: string;
  titlePosition: "top" | "center" | "bottom";
}) {
  const isSolid = coverPhoto.startsWith("color:");
  const solidColor = isSolid ? coverPhoto.slice(6) : null;
  const isLight = solidColor === "#defa32" || solidColor === "#ffffff";
  const textColor = isLight ? "#000" : "#fff";
  const accentColor = isLight ? "#111111" : "#defa32";
  const subtitleColor = isLight ? "rgba(0,0,0,0.65)" : "#defa32";
  const swipeAccent = isLight ? accentColor : "#defa32";

  if (isSolid) {
    return (
      <div style={{ position: "relative", width: "100%", height: "100%", background: solidColor ?? "#000", overflow: "hidden" }}>
        {/* Logo — top right */}
        <div style={{ position: "absolute", top: "12px", right: "12px", background: isLight ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.15)", borderRadius: "8px", padding: "5px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} alt="PD" crossOrigin="anonymous" style={{ width: "18px", height: "18px", borderRadius: "4px" }} />
        </div>
        {/* Content — bottom */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "0 18px 18px" }}>
          <div style={{ width: "28px", height: "3px", background: accentColor, borderRadius: "2px", marginBottom: "12px" }} />
          <p style={{ color: textColor, fontWeight: 900, fontSize: "26px", lineHeight: 1.1, marginBottom: "10px", textTransform: "uppercase", letterSpacing: "-0.01em" }}>
            {slide.title}
          </p>
          <p style={{ color: subtitleColor, fontWeight: 700, fontSize: "17px", marginBottom: "12px" }}>
            {slide.subtitle}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <span style={{ color: isLight ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)", fontSize: "8px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em" }}>SWIPE</span>
            <span style={{ color: swipeAccent, fontSize: "10px", fontWeight: 900 }}>›› ›</span>
          </div>
        </div>
      </div>
    );
  }

  // Photo cover: the title block sits at the bottom, top or middle of the picture, so a batch
  // of carousels does not all look the same.
  const pos = titlePosition === "top" || titlePosition === "center" ? titlePosition : "bottom";
  const gradient =
    pos === "top"
      ? "linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.78) 35%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.25) 100%)"
      : pos === "center"
        ? "linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.72) 40%, rgba(0,0,0,0.72) 60%, rgba(0,0,0,0.45) 100%)"
        : "linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.78) 65%, rgba(0,0,0,0.98) 100%)";
  const block: React.CSSProperties =
    pos === "top"
      ? { position: "absolute", top: 0, left: 0, right: 0, padding: "18px 18px 0" }
      : pos === "center"
        ? { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, padding: "0 22px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }
        : { position: "absolute", bottom: 0, left: 0, right: 0, padding: "0 18px 16px" };
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={coverPhoto} alt="" crossOrigin="anonymous" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <div style={{ position: "absolute", inset: 0, background: gradient }} />
      {/* Logo */}
      <div style={{ position: "absolute", ...(pos === "top" ? { bottom: "12px" } : { top: "12px" }), right: "12px", background: "rgba(0,0,0,0.5)", backdropFilter: "blur(6px)", borderRadius: "8px", padding: "5px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO} alt="PD" crossOrigin="anonymous" style={{ width: "18px", height: "18px", borderRadius: "4px" }} />
      </div>
      {/* Title block */}
      <div style={block}>
        <div style={{ width: "28px", height: "3px", background: "#defa32", borderRadius: "2px", marginBottom: "12px", ...(pos === "center" ? { marginLeft: "auto", marginRight: "auto" } : {}) }} />
        <p style={{ color: "#fff", fontWeight: 900, fontSize: pos === "center" ? "30px" : "26px", lineHeight: 1.1, marginBottom: "10px", textTransform: "uppercase", letterSpacing: "-0.01em" }}>
          {slide.title}
        </p>
        <p style={{ color: "#defa32", fontWeight: 700, fontSize: "14px", marginBottom: "12px" }}>
          {slide.subtitle}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "8px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em" }}>SWIPE</span>
          <span style={{ color: "#defa32", fontSize: "10px", fontWeight: 900 }}>›› ›</span>
        </div>
      </div>
    </div>
  );
}

function TipSlide({ slide }: { slide: Extract<Slide, { type: "tip" }> }) {
  const hasStat = !!slide.stat;
  const hasImage = !!slide.imageUrl;

  if (hasImage) {
    // AI image top (50%) + text bottom (50%) — 50/50 ensures body text always fits
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#000" }}>
        {/* Image section — capped at 50% so text section always has room */}
        <div style={{ position: "relative", height: "50%", flexShrink: 0, overflow: "hidden" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.imageUrl} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, transparent 55%, rgba(0,0,0,0.75) 100%)" }} />
          {/* Number badge */}
          <div style={{
            position: "absolute", top: "9px", left: "10px",
            width: "22px", height: "22px", background: "#defa32",
            borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <span style={{ color: "#000", fontWeight: 900, fontSize: "8px" }}>
              {String(slide.number).padStart(2, "0")}
            </span>
          </div>
        </div>
        {/* Text section — flex: 1 gives it the remaining 50%; never clipped */}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "10px 15px 10px" }}>
          {hasStat && (
            <span style={{ color: "#defa32", fontWeight: 900, fontSize: "22px", lineHeight: 1, marginBottom: "2px", display: "block", flexShrink: 0 }}>
              {slide.stat}
            </span>
          )}
          <div style={{ width: "20px", height: "2px", background: "#defa32", borderRadius: "1px", marginBottom: "5px", flexShrink: 0 }} />
          <p style={{ color: "#fff", fontWeight: 900, fontSize: "14px", textTransform: "uppercase", lineHeight: 1.2, marginBottom: "5px", flexShrink: 0 }}>
            {slide.title}
          </p>
          {/* No overflow:hidden — the card itself clips at 338px; text is always fully visible */}
          <p style={{ color: "#ffffff", fontSize: "14.5px", lineHeight: 1.5, flex: 1 }}>
            {slide.body}
          </p>
          <LogoFooter />
        </div>
      </div>
    );
  }

  // ── Fallback graphic layouts (no image) ───────────────────────────────────
  const layout = slide.number % 3;

  if (hasStat) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "16px 18px", background: "#000" }}>
        <div style={{ width: "26px", height: "26px", background: "#defa32", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px", flexShrink: 0 }}>
          <span style={{ color: "#000", fontWeight: 900, fontSize: "9px" }}>{String(slide.number).padStart(2, "0")}</span>
        </div>
        <span style={{ color: "#defa32", fontWeight: 900, fontSize: "44px", lineHeight: 1, marginBottom: "6px", display: "block" }}>
          {slide.stat}
        </span>
        <div style={{ width: "24px", height: "2px", background: "#defa32", borderRadius: "1px", marginBottom: "10px", flexShrink: 0 }} />
        <p style={{ color: "#fff", fontWeight: 900, fontSize: "18px", textTransform: "uppercase", lineHeight: 1.2, marginBottom: "8px" }}>
          {slide.title}
        </p>
        <p style={{ color: "#ffffff", fontSize: "15.5px", lineHeight: 1.55, flex: 1 }}>
          {slide.body}
        </p>
        <LogoFooter />
      </div>
    );
  }

  if (layout === 1) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "16px 18px", background: "#000" }}>
        <span style={{ color: "#defa32", fontWeight: 900, fontSize: "72px", lineHeight: 0.9, display: "block", flexShrink: 0 }}>
          {String(slide.number).padStart(2, "0")}
        </span>
        <div style={{ width: "40px", height: "3px", background: "#defa32", borderRadius: "2px", marginTop: "12px", marginBottom: "14px", flexShrink: 0 }} />
        <p style={{ color: "#fff", fontWeight: 900, fontSize: "19px", textTransform: "uppercase", lineHeight: 1.2, marginBottom: "10px" }}>
          {slide.title}
        </p>
        <p style={{ color: "#ffffff", fontSize: "15.5px", lineHeight: 1.55, flex: 1 }}>
          {slide.body}
        </p>
        <LogoFooter />
      </div>
    );
  }

  if (layout === 2) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "18px 18px 16px", background: "#000" }}>
        <div style={{ width: "54px", height: "54px", background: "#defa32", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "14px", flexShrink: 0 }}>
          <span style={{ color: "#000", fontWeight: 900, fontSize: "18px" }}>{slide.number}</span>
        </div>
        <p style={{ color: "#fff", fontWeight: 900, fontSize: "20px", textTransform: "uppercase", lineHeight: 1.2, marginBottom: "10px" }}>
          {slide.title}
        </p>
        <div style={{ width: "24px", height: "2px", background: "#defa32", borderRadius: "1px", marginBottom: "12px", flexShrink: 0 }} />
        <p style={{ color: "#ffffff", fontSize: "15.5px", lineHeight: 1.55, flex: 1 }}>
          {slide.body}
        </p>
        <LogoFooter />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100%", background: "#000" }}>
      <div style={{ width: "4px", background: "#defa32", flexShrink: 0 }} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 16px 16px" }}>
        <span style={{ color: "#defa32", fontWeight: 900, fontSize: "52px", lineHeight: 1, marginBottom: "10px", display: "block", flexShrink: 0 }}>
          {slide.number}
        </span>
        <p style={{ color: "#fff", fontWeight: 900, fontSize: "19px", textTransform: "uppercase", lineHeight: 1.2, marginBottom: "8px" }}>
          {slide.title}
        </p>
        <div style={{ width: "20px", height: "2px", background: "#defa32", borderRadius: "1px", marginBottom: "10px", flexShrink: 0 }} />
        <p style={{ color: "#ffffff", fontSize: "15.5px", lineHeight: 1.55, flex: 1 }}>
          {slide.body}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "10px" }}>
          <div style={{ width: "5px", height: "5px", background: "#defa32", borderRadius: "50%" }} />
          <span style={{ color: "rgba(255,255,255,0.28)", fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>
            @pickleballdrillsapp
          </span>
        </div>
      </div>
    </div>
  );
}

function CtaSlide({ slide: _ }: { slide: Extract<Slide, { type: "cta" }> }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", height: "100%",
      background: "#000", alignItems: "center", justifyContent: "center",
      padding: "20px 18px", overflow: "hidden",
    }}>
      {/* Main CTA block — centered */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <p style={{
          color: "#fff", fontWeight: 700, fontSize: "18px",
          textTransform: "uppercase", letterSpacing: "0.18em",
          marginBottom: "0px", textAlign: "center",
        }}>
          COMMENT
        </p>
        <p style={{
          color: "#defa32", fontWeight: 900, fontSize: "88px",
          textTransform: "uppercase", letterSpacing: "-0.03em",
          lineHeight: 0.9, textAlign: "center", marginBottom: "16px",
        }}>
          APP
        </p>
        <p style={{
          color: "#ffffff", fontWeight: 500, fontSize: "15.5px",
          lineHeight: 1.45, textAlign: "center", maxWidth: "220px",
        }}>
          to get a free personalized drill plan for the next 7 days
        </p>
      </div>

      {/* Logo footer */}
      <div style={{ display: "flex", alignItems: "center", gap: "5px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.07)", width: "100%", justifyContent: "center", flexShrink: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO} alt="" crossOrigin="anonymous" style={{ width: "13px", height: "13px", borderRadius: "3px" }} />
        <span style={{ color: "rgba(255,255,255,0.28)", fontSize: "7px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>
          @pickleballdrillsapp
        </span>
      </div>
    </div>
  );
}

// ── Paddle helpers ────────────────────────────────────────────────────────────
function getYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1).split("?")[0];
    return u.searchParams.get("v");
  } catch { return null; }
}

// ── Comparison slide components ────────────────────────────────────────────────

function CompCoverSlide({ slide, paletteA, paletteB, paletteC }: { slide: Extract<ComparisonSlide, { type: "comp-cover" }>; paletteA?: { bg: string; accent: string }; paletteB?: { bg: string; accent: string }; paletteC?: { bg: string; accent: string } }) {
  const bgA = paletteA?.bg ?? PB_NAVY;
  const bgB = paletteB?.bg ?? "#1a1a2e";
  const accentA = paletteA?.accent ?? PB_RED;
  const accentB = resolveContrastAccent(accentA, paletteB?.accent ?? "#FF6B35");
  const accentC = paletteC?.accent ?? "#818cf8";
  const overlayBg = bgA;
  const isThree = !!slide.paddleNameC;

  if (isThree) {
    return (
      <div style={{ position: "relative", width: "100%", height: "100%", background: `linear-gradient(to right, ${bgA} 0%, ${bgB} 50%, ${paletteC?.bg ?? "#1a1a2e"} 100%)`, overflow: "hidden" }}>
        {/* Three paddle images */}
        <div style={{ position: "absolute", left: 0, top: 0, width: "33%", height: "80%", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {slide.imageUrlA && <img src={slide.imageUrlA} alt="" crossOrigin="anonymous" style={{ width: "120px", height: "240px", objectFit: "contain", maxWidth: "unset" }} />}
        </div>
        <div style={{ position: "absolute", left: "33%", top: 0, width: "34%", height: "80%", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {slide.imageUrlB && <img src={slide.imageUrlB} alt="" crossOrigin="anonymous" style={{ width: "120px", height: "240px", objectFit: "contain", maxWidth: "unset" }} />}
        </div>
        <div style={{ position: "absolute", right: 0, top: 0, width: "33%", height: "80%", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {slide.imageUrlC && <img src={slide.imageUrlC} alt="" crossOrigin="anonymous" style={{ width: "120px", height: "240px", objectFit: "contain", maxWidth: "unset" }} />}
        </div>
        {/* VS badges */}
        <div style={{ position: "absolute", left: "33%", top: "38%", transform: "translate(-50%,-50%)", zIndex: 10, width: "28px", height: "28px", borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 12px rgba(0,0,0,0.6)" }}>
          <span style={{ color: "#111", fontWeight: 900, fontSize: "9px" }}>VS</span>
        </div>
        <div style={{ position: "absolute", left: "67%", top: "38%", transform: "translate(-50%,-50%)", zIndex: 10, width: "28px", height: "28px", borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 12px rgba(0,0,0,0.6)" }}>
          <span style={{ color: "#111", fontWeight: 900, fontSize: "9px" }}>VS</span>
        </div>
        {/* Top brands */}
        <div style={{ position: "absolute", top: "10px", left: 0, right: 0, display: "flex", justifyContent: "space-between", padding: "0 10px", zIndex: 5 }}>
          <span style={{ color: accentA, fontSize: "6px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>{slide.brandA}</span>
          {PB_LOGO_IMG}
          <span style={{ color: accentC, fontSize: "6px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>{slide.brandC}</span>
        </div>
        {/* Bottom overlay */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: `linear-gradient(to top, ${overlayBg}f5 0%, ${overlayBg}bb 55%, transparent 100%)`, padding: "0 8px 12px", zIndex: 5 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "3px" }}>
            <span style={{ color: accentA, fontSize: "6.5px", fontWeight: 900, textTransform: "uppercase", maxWidth: "80px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{slide.paddleNameA}</span>
            <span style={{ color: accentB, fontSize: "6.5px", fontWeight: 900, textTransform: "uppercase", maxWidth: "80px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "center" }}>{slide.paddleNameB}</span>
            <span style={{ color: accentC, fontSize: "6.5px", fontWeight: 900, textTransform: "uppercase", maxWidth: "80px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "right" }}>{slide.paddleNameC}</span>
          </div>
          <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "9px", fontWeight: 700, textAlign: "center", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: "7px", letterSpacing: "0.04em" }}>{slide.tagline}</p>
          {pbUrlBadge(getPaddleTheme(paletteA))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: `linear-gradient(to right, ${bgA} 0%, ${bgB} 100%)`, overflow: "hidden" }}>
      {/* Subtle center divider line */}
      <div style={{ position: "absolute", left: "50%", top: "10%", bottom: "28%", width: "1px", background: "rgba(255,255,255,0.12)", transform: "translateX(-50%)", zIndex: 1 }} />
      {/* Left paddle image — large */}
      <div style={{ position: "absolute", left: 0, top: 0, width: "145px", height: "80%", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {slide.imageUrlA && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={slide.imageUrlA} alt="" crossOrigin="anonymous"
            style={{ width: "185px", height: "330px", objectFit: "contain", maxWidth: "unset" }} />
        )}
      </div>
      {/* Right paddle image — large */}
      <div style={{ position: "absolute", right: 0, top: 0, width: "145px", height: "80%", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {slide.imageUrlB && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={slide.imageUrlB} alt="" crossOrigin="anonymous"
            style={{ width: "185px", height: "330px", objectFit: "contain", maxWidth: "unset" }} />
        )}
      </div>
      {/* VS badge */}
      <div style={{ position: "absolute", left: "50%", top: "42%", transform: "translate(-50%, -50%)", zIndex: 10, width: "38px", height: "38px", borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 16px rgba(0,0,0,0.6)" }}>
        <span style={{ color: "#111", fontWeight: 900, fontSize: "12px", letterSpacing: "-0.02em" }}>VS</span>
      </div>
      {/* Top brand names */}
      <div style={{ position: "absolute", top: "12px", left: 0, right: 0, display: "flex", justifyContent: "space-between", padding: "0 14px", zIndex: 5 }}>
        <span style={{ color: accentA, fontSize: "7px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", whiteSpace: "nowrap" }}>{slide.brandA}</span>
        {PB_LOGO_IMG}
        <span style={{ color: accentB, fontSize: "7px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", whiteSpace: "nowrap" }}>{slide.brandB}</span>
      </div>
      {/* Bottom overlay */}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: `linear-gradient(to top, ${overlayBg}f5 0%, ${overlayBg}bb 55%, transparent 100%)`, padding: "0 10px 14px", zIndex: 5 }}>
        {/* Paddle names */}
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
          <span style={{ color: accentA, fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "-0.01em", maxWidth: "115px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{slide.paddleNameA}</span>
          <span style={{ color: accentB, fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "-0.01em", maxWidth: "115px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "right" }}>{slide.paddleNameB}</span>
        </div>
        {/* Tagline */}
        <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "10px", fontWeight: 700, textAlign: "center", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: "8px", letterSpacing: "0.04em" }}>
          {slide.tagline}
        </p>
        {pbUrlBadge(getPaddleTheme(paletteA))}
      </div>
    </div>
  );
}

function CompSpecsSlide({ slide, paletteA, paletteB, paletteC }: { slide: Extract<ComparisonSlide, { type: "comp-specs" }>; paletteA?: { bg: string; accent: string }; paletteB?: { bg: string; accent: string }; paletteC?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(paletteA?.accent ?? PB_RED);
  const accentB = resolveContrastAccent(paletteA?.accent ?? PB_RED, paletteB?.accent ?? "#FF6B35");
  const accentC = paletteC?.accent ?? "#818cf8";
  const isThree = !!slide.paddleNameC;

  const bpA = slide.balancePtA;
  const bpB = slide.balancePtB;
  const bpC = slide.balancePtC;
  const getLengthCm = (l?: string) => { const m = l?.match(/[\d.]+/); return m ? parseFloat(m[0]) * 2.54 : 41.9; };
  const pctA = bpA != null ? (bpA / getLengthCm(slide.paddleLengthA)) * 100 : null;
  const pctB = bpB != null ? (bpB / getLengthCm(slide.paddleLengthB)) * 100 : null;
  const pctC = bpC != null ? (bpC / getLengthCm(slide.paddleLengthC)) * 100 : null;
  const showBpBar = pctA != null || pctB != null || pctC != null;

  const fontSize = isThree ? "13px" : "16px";
  const labelWidth = isThree ? "44px" : "56px";

  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Faded background paddle images */}
      {slide.imageUrlA && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrlA} alt="" crossOrigin="anonymous" aria-hidden
          style={{ position: "absolute", left: "2%", top: "12%", width: isThree ? "28%" : "42%", height: "72%", objectFit: "contain", opacity: 0.07, pointerEvents: "none", zIndex: 0 }} />
      )}
      {slide.imageUrlB && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrlB} alt="" crossOrigin="anonymous" aria-hidden
          style={{ position: "absolute", right: isThree ? "auto" : "2%", left: isThree ? "36%" : "auto", top: "12%", width: isThree ? "28%" : "42%", height: "72%", objectFit: "contain", opacity: 0.07, pointerEvents: "none", zIndex: 0 }} />
      )}
      {isThree && slide.imageUrlC && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrlC} alt="" crossOrigin="anonymous" aria-hidden
          style={{ position: "absolute", right: "2%", top: "12%", width: "28%", height: "72%", objectFit: "contain", opacity: 0.07, pointerEvents: "none", zIndex: 0 }} />
      )}

      {/* Content */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Header */}
        <div style={{ padding: "10px 14px 5px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          {pbLabelChip("SPECS COMPARISON", t)}
          {PB_LOGO_IMG}
        </div>
        {/* Column headers */}
        <div style={{ display: "flex", padding: "0 10px 3px", flexShrink: 0 }}>
          <div style={{ flex: 1, textAlign: "center" }}>
            <span style={{ color: t.accent, fontSize: "6px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", lineHeight: 1.2, display: "block" }}>{slide.paddleNameA}</span>
          </div>
          <div style={{ width: labelWidth, flexShrink: 0 }} />
          <div style={{ flex: 1, textAlign: "center" }}>
            <span style={{ color: accentB, fontSize: "6px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", lineHeight: 1.2, display: "block" }}>{slide.paddleNameB}</span>
          </div>
          {isThree && (
            <div style={{ flex: 1, textAlign: "center" }}>
              <span style={{ color: accentC, fontSize: "6px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", lineHeight: 1.2, display: "block" }}>{slide.paddleNameC}</span>
            </div>
          )}
        </div>
        {/* Divider */}
        <div style={{ height: "1px", background: t.divider, margin: "0 10px 0", flexShrink: 0 }} />
        {/* Specs rows */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "2px 10px" }}>
          {slide.specs.map((spec, i) => {
            const differs = spec.valueA !== "—" && spec.valueB !== "—" && spec.valueA !== spec.valueB;
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", padding: "5px 0", borderBottom: i < slide.specs.length - 1 ? `1px solid ${t.divider}` : "none" }}>
                <div style={{ flex: 1, textAlign: "center" }}>
                  <span style={{ color: differs ? t.accent : t.text, fontSize, fontWeight: 900, letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>{spec.valueA}</span>
                </div>
                <div style={{ width: labelWidth, flexShrink: 0, textAlign: "center" }}>
                  <span style={{ color: t.textMuted, fontSize: "6px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em" }}>{spec.label}</span>
                </div>
                <div style={{ flex: 1, textAlign: "center" }}>
                  <span style={{ color: differs ? accentB : t.text, fontSize, fontWeight: 900, letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>{spec.valueB}</span>
                </div>
                {isThree && (
                  <div style={{ flex: 1, textAlign: "center" }}>
                    <span style={{ color: accentC, fontSize, fontWeight: 900, letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>{spec.valueC ?? "—"}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* Balance point bar */}
        {showBpBar && (
          <div style={{ padding: "4px 10px 3px", flexShrink: 0 }}>
            <p style={{ color: t.textMuted, fontSize: "5.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "4px" }}>BALANCE POINT</p>
            <div style={{ position: "relative", height: "6px", background: t.chipBg, borderRadius: "3px" }}>
              {pctA != null && <div style={{ position: "absolute", left: `${Math.min(pctA, 95)}%`, top: "50%", transform: "translate(-50%,-50%)", width: "10px", height: "10px", borderRadius: "50%", background: t.accent, border: "2px solid #fff", zIndex: 2 }} />}
              {pctB != null && <div style={{ position: "absolute", left: `${Math.min(pctB, 95)}%`, top: "50%", transform: "translate(-50%,-50%)", width: "10px", height: "10px", borderRadius: "50%", background: accentB, border: "2px solid #fff", zIndex: 2 }} />}
              {pctC != null && <div style={{ position: "absolute", left: `${Math.min(pctC, 95)}%`, top: "50%", transform: "translate(-50%,-50%)", width: "10px", height: "10px", borderRadius: "50%", background: accentC, border: "2px solid #fff", zIndex: 2 }} />}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "3px" }}>
              {bpA != null && <span style={{ color: t.accent, fontSize: "6.5px", fontWeight: 700, whiteSpace: "nowrap" }}>{bpA} cm</span>}
              {bpB != null && <span style={{ color: accentB, fontSize: "6.5px", fontWeight: 700, whiteSpace: "nowrap" }}>{bpB} cm</span>}
              {bpC != null && <span style={{ color: accentC, fontSize: "6.5px", fontWeight: 700, whiteSpace: "nowrap" }}>{bpC} cm</span>}
            </div>
          </div>
        )}
        {/* Footer */}
        <div style={{ padding: "4px 14px 9px", borderTop: `1px solid ${t.divider}`, flexShrink: 0 }}>
          {pbUrlBadge(t)}
        </div>
      </div>
    </div>
  );
}

function CompFeelSlide({ slide, paletteA, paletteB, paletteC }: { slide: Extract<ComparisonSlide, { type: "comp-feel" }>; paletteA?: { bg: string; accent: string }; paletteB?: { bg: string; accent: string }; paletteC?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(paletteA?.accent ?? PB_RED);
  const accentB = resolveContrastAccent(paletteA?.accent ?? PB_RED, paletteB?.accent ?? "#FF6B35");
  const accentC = paletteC?.accent ?? "#818cf8";

  const dotLeftA = `${10 + ((slide.feelXA + 1) / 2) * 80}%`;
  const dotTopA  = `${10 + ((1 - slide.feelYA) / 2) * 80}%`;
  const dotLeftB = `${10 + ((slide.feelXB + 1) / 2) * 80}%`;
  const dotTopB  = `${10 + ((1 - slide.feelYB) / 2) * 80}%`;
  const dotLeftC = slide.feelXC != null ? `${10 + ((slide.feelXC + 1) / 2) * 80}%` : null;
  const dotTopC  = slide.feelYC != null ? `${10 + ((1 - slide.feelYC) / 2) * 80}%` : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "12px 16px 8px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        {pbLabelChip("FEEL MAP", t)}
        {PB_LOGO_IMG}
      </div>
      {/* Grid */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 20px 4px" }}>
        <div style={{ position: "relative", width: "100%", height: "152px" }}>
          {/* Outer border */}
          <div style={{ position: "absolute", inset: 0, border: `1px solid ${t.gridBorder}`, borderRadius: "8px" }} />
          {/* Center cross */}
          <div style={{ position: "absolute", top: "50%", left: "10%", right: "10%", height: "1px", background: t.gridLine }} />
          <div style={{ position: "absolute", left: "50%", top: "10%", bottom: "10%", width: "1px", background: t.gridLine }} />
          {/* Axis labels */}
          <span style={{ position: "absolute", left: "6px", top: "50%", transform: "translateY(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>DENSE</span>
          <span style={{ position: "absolute", right: "6px", top: "50%", transform: "translateY(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>HOLLOW</span>
          <span style={{ position: "absolute", top: "4px", left: "50%", transform: "translateX(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>CRISP</span>
          <span style={{ position: "absolute", bottom: "4px", left: "50%", transform: "translateX(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>SOFT</span>
          {/* Dot A */}
          <div style={{ position: "absolute", left: dotLeftA, top: dotTopA, transform: "translate(-50%,-50%)", width: "14px", height: "14px", borderRadius: "50%", background: t.accent, border: "2px solid #fff", boxShadow: `0 0 10px ${t.accent}, 0 0 20px ${t.accent}60`, zIndex: 2 }} />
          {/* Dot B */}
          <div style={{ position: "absolute", left: dotLeftB, top: dotTopB, transform: "translate(-50%,-50%)", width: "14px", height: "14px", borderRadius: "50%", background: accentB, border: "2px solid #fff", boxShadow: `0 0 10px ${accentB}, 0 0 20px ${accentB}60`, zIndex: 2 }} />
          {/* Dot C */}
          {dotLeftC && dotTopC && (
            <div style={{ position: "absolute", left: dotLeftC, top: dotTopC, transform: "translate(-50%,-50%)", width: "14px", height: "14px", borderRadius: "50%", background: accentC, border: "2px solid #fff", boxShadow: `0 0 10px ${accentC}, 0 0 20px ${accentC}60`, zIndex: 2 }} />
          )}
        </div>
        {/* Legend */}
        <div style={{ marginTop: "10px", display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
          {[
            { name: distinguishName(slide.paddleNameA, slide.paddleNameB), label: slide.feelLabelA, color: t.accent },
            { name: distinguishName(slide.paddleNameB, slide.paddleNameA), label: slide.feelLabelB, color: accentB },
            ...(slide.paddleNameC ? [{ name: distinguishName(slide.paddleNameC, slide.paddleNameA), label: slide.feelLabelC ?? "", color: accentC }] : []),
          ].map(({ name, label, color }) => (
            <div key={name} style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: color, flexShrink: 0 }} />
              <div>
                <div style={{ color: t.textSub, fontSize: "8px", fontWeight: 700, whiteSpace: "nowrap", maxWidth: "80px", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
                {label && <div style={{ color: t.textSub, fontSize: "6.5px", opacity: 0.65, whiteSpace: "nowrap", maxWidth: "80px", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Footer */}
      <div style={{ padding: "7px 16px 10px", borderTop: `1px solid ${t.divider}` }}>
        {pbUrlBadge(t)}
      </div>
    </div>
  );
}

function CompDifferenceSlide({ slide, paletteA, paletteB, paletteC }: { slide: Extract<ComparisonSlide, { type: "comp-difference" }>; paletteA?: { bg: string; accent: string }; paletteB?: { bg: string; accent: string }; paletteC?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(paletteA?.accent ?? PB_RED);
  const accentB = resolveContrastAccent(paletteA?.accent ?? PB_RED, paletteB?.accent ?? "#FF6B35");
  const accentC = paletteC?.accent ?? "#818cf8";
  const winnerName = slide.winner === "A" ? slide.paddleNameA : slide.winner === "B" ? slide.paddleNameB : slide.winner === "C" ? (slide.paddleNameC ?? null) : null;
  const winnerAccent = slide.winner === "A" ? t.accent : slide.winner === "B" ? accentB : slide.winner === "C" ? accentC : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "10px 14px 6px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        {pbLabelChip(slide.category, t)}
        {PB_LOGO_IMG}
      </div>
      {/* Main content — text left, image right */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Text */}
        <div style={{ flex: "0 0 46%", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 8px 0 14px", overflow: "hidden" }}>
          <p style={{ color: t.text, fontWeight: 900, fontSize: "17px", lineHeight: 1.05, marginBottom: "8px", letterSpacing: "-0.02em", textTransform: "uppercase" }}>
            {slide.headline}
          </p>
          {slide.subtext && (
            <p style={{ color: t.textSub, fontSize: "12.5px", lineHeight: 1.5, marginBottom: "14px" }}>
              {slide.subtext}
            </p>
          )}
        </div>
        {/* Paddle image */}
        <div style={{ flex: "0 0 54%", display: "flex", alignItems: "center", justifyContent: "center", padding: "6px 8px 6px 0" }}>
          {slide.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={slide.imageUrl} alt="" crossOrigin="anonymous"
              style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          )}
        </div>
      </div>
      {/* Footer */}
      <div style={{ padding: "6px 16px 10px", borderTop: `1px solid ${t.divider}`, flexShrink: 0 }}>
        {pbUrlBadge(t)}
      </div>
    </div>
  );
}

function CompVerdictSlide({ slide, paletteA, paletteB, paletteC }: { slide: Extract<ComparisonSlide, { type: "comp-verdict" }>; paletteA?: { bg: string; accent: string }; paletteB?: { bg: string; accent: string }; paletteC?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(paletteA?.accent ?? PB_RED);
  const accentB = resolveContrastAccent(paletteA?.accent ?? PB_RED, paletteB?.accent ?? "#FF6B35");
  const accentC = paletteC?.accent ?? "#818cf8";
  const isThree = !!slide.cForWho;
  const imgHeight = isThree ? "100px" : "140px";
  const nameFontSize = isThree ? "6px" : "7px";
  const textFontSize = isThree ? "9.5px" : "10.5px";
  const colPad = isThree ? "5px" : "10px";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "12px 14px 8px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        {pbLabelChip("VERDICT", t)}
        {PB_LOGO_IMG}
      </div>
      {/* Columns */}
      <div style={{ flex: 1, display: "flex", padding: `4px ${isThree ? "8px" : "14px"} 0`, minHeight: 0 }}>
        {/* Column A */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", paddingRight: colPad, overflow: "hidden" }}>
          {slide.imageUrlA && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={slide.imageUrlA} alt="" crossOrigin="anonymous"
              style={{ width: "100%", height: imgHeight, objectFit: "contain", flexShrink: 0, marginBottom: "4px" }} />
          )}
          <span style={{ color: t.accent, fontSize: nameFontSize, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: "2px", display: "block" }}>GET {slide.paddleNameA}</span>
          <p style={{ color: t.textMuted, fontSize: "5.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: "2px" }}>BUY IF:</p>
          <p style={{ color: t.text, fontSize: textFontSize, lineHeight: 1.4, fontWeight: 500 }}>{slide.aForWho}</p>
        </div>
        {/* Divider A-B */}
        <div style={{ width: "1px", background: t.divider, flexShrink: 0, margin: "0 2px" }} />
        {/* Column B */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", paddingLeft: colPad, paddingRight: isThree ? colPad : 0, overflow: "hidden" }}>
          {slide.imageUrlB && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={slide.imageUrlB} alt="" crossOrigin="anonymous"
              style={{ width: "100%", height: imgHeight, objectFit: "contain", flexShrink: 0, marginBottom: "4px" }} />
          )}
          <span style={{ color: accentB, fontSize: nameFontSize, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: "2px", display: "block" }}>GET {slide.paddleNameB}</span>
          <p style={{ color: t.textMuted, fontSize: "5.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: "2px" }}>BUY IF:</p>
          <p style={{ color: t.text, fontSize: textFontSize, lineHeight: 1.4, fontWeight: 500 }}>{slide.bForWho}</p>
        </div>
        {/* Column C */}
        {isThree && (
          <>
            <div style={{ width: "1px", background: t.divider, flexShrink: 0, margin: "0 2px" }} />
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", paddingLeft: colPad, overflow: "hidden" }}>
              {slide.imageUrlC && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={slide.imageUrlC} alt="" crossOrigin="anonymous"
                  style={{ width: "100%", height: imgHeight, objectFit: "contain", flexShrink: 0, marginBottom: "4px" }} />
              )}
              <span style={{ color: accentC, fontSize: nameFontSize, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: "2px", display: "block" }}>GET {slide.paddleNameC}</span>
              <p style={{ color: t.textMuted, fontSize: "5.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: "2px" }}>BUY IF:</p>
              <p style={{ color: t.text, fontSize: textFontSize, lineHeight: 1.4, fontWeight: 500 }}>{slide.cForWho}</p>
            </div>
          </>
        )}
      </div>
      {/* Footer */}
      <div style={{ padding: "7px 16px 10px", borderTop: `1px solid ${t.divider}` }}>
        {pbUrlBadge(t)}
      </div>
    </div>
  );
}

function CompDiscountSlide({ slide, paletteA, paletteB, paletteC }: { slide: Extract<ComparisonSlide, { type: "comp-discount" }>; paletteA?: { bg: string; accent: string }; paletteB?: { bg: string; accent: string }; paletteC?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(paletteA?.accent ?? PB_RED);
  const accentB = resolveContrastAccent(paletteA?.accent ?? PB_RED, paletteB?.accent ?? "#FF6B35");
  const accentC = paletteC?.accent ?? "#818cf8";
  const hasC = !!slide.paddleNameC;
  const allSame = slide.discountA && slide.discountA === slide.discountB && (!hasC || slide.discountA === slide.discountC);
  const sameDiscount = !hasC && slide.discountA && slide.discountA === slide.discountB;

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: t.bg, overflow: "hidden", position: "relative" }}>
      {slide.imageUrlA && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrlA} alt="" crossOrigin="anonymous" aria-hidden
          style={{ position: "absolute", left: 0, top: 0, width: hasC ? "33%" : "50%", height: "100%", objectFit: "contain", opacity: 0.07, pointerEvents: "none" }} />
      )}
      {slide.imageUrlB && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrlB} alt="" crossOrigin="anonymous" aria-hidden
          style={{ position: "absolute", right: hasC ? "auto" : 0, left: hasC ? "33%" : "auto", top: 0, width: hasC ? "33%" : "50%", height: "100%", objectFit: "contain", opacity: 0.07, pointerEvents: "none" }} />
      )}
      {hasC && slide.imageUrlC && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrlC} alt="" crossOrigin="anonymous" aria-hidden
          style={{ position: "absolute", right: 0, top: 0, width: "33%", height: "100%", objectFit: "contain", opacity: 0.07, pointerEvents: "none" }} />
      )}
      <div style={{ position: "relative", padding: "12px 14px 0", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <div style={{ display: "inline-flex", alignItems: "center", background: t.ytBadgeBg, borderRadius: "5px", padding: "3px 9px" }}>
          <span style={{ color: t.accentText, fontSize: "7px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>EXCLUSIVE DEAL</span>
        </div>
        {PB_LOGO_IMG}
      </div>
      <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 20px" }}>
        <p style={{ color: t.textMuted, fontSize: "8px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.22em", marginBottom: "10px" }}>
          USE CODE AT CHECKOUT
        </p>
        <div style={{ border: `2px solid ${t.codeBoxBorder}`, borderRadius: "10px", padding: "9px 24px", marginBottom: "12px", background: t.codeBoxBg }}>
          <span style={{ color: t.text, fontSize: "28px", fontWeight: 900, letterSpacing: "0.1em" }}>PLAYBOOK</span>
        </div>
        {(sameDiscount || allSame) ? (
          <p style={{ color: t.accent, fontSize: "38px", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>{slide.discountA}</p>
        ) : (slide.discountA || slide.discountB || slide.discountC) ? (
          <div style={{ display: "flex", gap: "14px", alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
            {slide.discountA && (
              <div style={{ textAlign: "center" }}>
                <p style={{ color: t.accent, fontSize: hasC ? "22px" : "26px", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>{slide.discountA}</p>
                <p style={{ color: t.textMuted, fontSize: "6px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "3px" }}>{slide.brandA}</p>
              </div>
            )}
            {slide.discountA && slide.discountB && <span style={{ color: t.textMuted, fontSize: "20px", fontWeight: 300 }}>·</span>}
            {slide.discountB && (
              <div style={{ textAlign: "center" }}>
                <p style={{ color: accentB, fontSize: hasC ? "22px" : "26px", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>{slide.discountB}</p>
                <p style={{ color: t.textMuted, fontSize: "6px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "3px" }}>{slide.brandB}</p>
              </div>
            )}
            {hasC && slide.discountC && <span style={{ color: t.textMuted, fontSize: "20px", fontWeight: 300 }}>·</span>}
            {hasC && slide.discountC && (
              <div style={{ textAlign: "center" }}>
                <p style={{ color: accentC, fontSize: "22px", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>{slide.discountC}</p>
                <p style={{ color: t.textMuted, fontSize: "6px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "3px" }}>{slide.brandC}</p>
              </div>
            )}
          </div>
        ) : (
          <p style={{ color: t.textMuted, fontSize: "9px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.14em" }}>Save at checkout</p>
        )}
      </div>
      <div style={{ position: "relative", padding: "0 14px 14px", display: "flex", flexDirection: "column", alignItems: "center", gap: "5px" }}>
        <p style={{ color: t.textSub, fontSize: "10px", fontWeight: 700 }}>Get discount here 👇</p>
        {pbUrlBadge(t)}
      </div>
    </div>
  );
}

function CompYouTubeSlide({ slide, paletteA }: { slide: Extract<ComparisonSlide, { type: "comp-youtube" }>; paletteA?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(paletteA?.accent ?? PB_RED);
  const videoId = getYouTubeId(slide.youtubeUrl);
  const thumbUrl = videoId
    ? `/api/admin/image-proxy?url=${encodeURIComponent(`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`)}`
    : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Top badge */}
      <div style={{ padding: "12px 14px 8px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: t.ytBadgeBg, borderRadius: "5px", padding: "3px 8px" }}>
          <svg width="8" height="8" viewBox="0 0 24 24" fill={t.accentText}><path d="M8 5v14l11-7z"/></svg>
          <span style={{ color: t.accentText, fontSize: "7px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>FULL COMPARISON</span>
        </div>
        {PB_LOGO_IMG}
      </div>
      {/* Thumbnail */}
      <div style={{ flex: 1, padding: "0 14px", minHeight: 0, display: "flex", alignItems: "center" }}>
        {thumbUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbUrl} alt="YouTube comparison thumbnail" crossOrigin="anonymous"
            style={{ width: "100%", borderRadius: "10px", objectFit: "cover", aspectRatio: "16/9", display: "block" }} />
        ) : (
          <div style={{ width: "100%", aspectRatio: "16/9", borderRadius: "10px", background: t.chipBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill={t.textMuted}><path d="M8 5v14l11-7z"/></svg>
          </div>
        )}
      </div>
      {/* CTA */}
      <div style={{ padding: "10px 16px 14px", textAlign: "center", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", marginBottom: "8px" }}>
          <span style={{ color: t.text, fontSize: "15px", fontWeight: 900 }}>{slide.headline}</span>
          <span style={{ color: t.accent, fontSize: "16px", fontWeight: 900 }}>→</span>
        </div>
        <div style={{ display: "inline-block", border: `1px solid ${t.chipBorder}`, borderRadius: "10px", padding: "6px 14px", background: t.chipBg, textAlign: "center" }}>
          <p style={{ color: t.textSub, fontSize: "10.5px", lineHeight: 1.4, fontWeight: 500 }}>{slide.subtext}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", marginTop: "8px" }}>
          {pbUrlBadge(t)}
        </div>
      </div>
    </div>
  );
}

function ComparisonSlidePreview({ slide, paletteA, paletteB, paletteC }: { slide: ComparisonSlide; paletteA?: { bg: string; accent: string }; paletteB?: { bg: string; accent: string }; paletteC?: { bg: string; accent: string } }) {
  if (slide.type === "comp-cover")      return <CompCoverSlide slide={slide} paletteA={paletteA} paletteB={paletteB} paletteC={paletteC} />;
  if (slide.type === "comp-specs")      return <CompSpecsSlide slide={slide} paletteA={paletteA} paletteB={paletteB} paletteC={paletteC} />;
  if (slide.type === "comp-feel")       return <CompFeelSlide slide={slide} paletteA={paletteA} paletteB={paletteB} paletteC={paletteC} />;
  if (slide.type === "comp-difference") return <CompDifferenceSlide slide={slide} paletteA={paletteA} paletteB={paletteB} paletteC={paletteC} />;
  if (slide.type === "comp-verdict")    return <CompVerdictSlide slide={slide} paletteA={paletteA} paletteB={paletteB} paletteC={paletteC} />;
  if (slide.type === "comp-discount")   return <CompDiscountSlide slide={slide} paletteA={paletteA} paletteB={paletteB} paletteC={paletteC} />;
  if (slide.type === "comp-youtube")    return <CompYouTubeSlide slide={slide} paletteA={paletteA} />;
  return null;
}

// ── Paddle slide components ────────────────────────────────────────────────────

function PaddleCoverSlide({ slide, coverLabel, palette }: { slide: Extract<PaddleSlide, { type: "paddle-cover" }>; coverLabel?: string; palette?: { bg: string; accent: string } }) {
  const t = getPaddleTheme(palette);
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: t.bg, overflow: "hidden" }}>
      {slide.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrl} alt="" crossOrigin="anonymous"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: t.coverGrad }} />
      {/* Top bar — brand left, logo right */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 14px" }}>
        <div style={{ display: "inline-block", background: t.accent, borderRadius: "3px", padding: "2px 6px" }}>
          <span style={{ color: t.accentText, fontSize: "6.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>
            {slide.brand}
          </span>
        </div>
        {PB_LOGO_IMG}
      </div>
      {/* Bottom content */}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "0 16px 16px" }}>
        {coverLabel && (
          <p style={{ color: t.accent, fontWeight: 800, fontSize: "8px", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: "5px" }}>
            {coverLabel}
          </p>
        )}
        <p style={{ color: t.text, fontWeight: 900, fontSize: "24px", lineHeight: 1.1, marginBottom: "5px", letterSpacing: "-0.02em", textTransform: "uppercase" }}>
          {slide.paddleName}
        </p>
        <p style={{ color: t.textSub, fontSize: "13px", lineHeight: 1.4, marginBottom: "12px", opacity: 0.85 }}>
          {slide.tagline}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <span style={{ color: t.swipeText, fontSize: "7.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>SWIPE</span>
          <span style={{ color: t.accent, fontSize: "10px", fontWeight: 900 }}>›› ›</span>
        </div>
      </div>
    </div>
  );
}

function pbUrlBadge(t: PaddleTheme) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
      <div style={{ width: "7px", height: "7px", borderRadius: "50%", background: t.accent, flexShrink: 0 }} />
      <span style={{ color: t.urlText, fontSize: "11px", fontWeight: 700, letterSpacing: "0.06em" }}>playbookpaddles.com</span>
    </div>
  );
}

const PB_LOGO_IMG = (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={PB_PADDLE_LOGO} alt="" crossOrigin="anonymous" style={{ width: "24px", height: "24px", borderRadius: "6px", flexShrink: 0 }} />
);

function pbLabelChip(label: string, t: PaddleTheme) {
  return (
    <div style={{ display: "inline-block", background: t.chipBg, border: `1px solid ${t.chipBorder}`, borderRadius: "4px", padding: "2px 7px", alignSelf: "flex-start" }}>
      <span style={{ color: t.chipText, fontSize: "7px", fontWeight: 800, textTransform: "uppercase" as const, letterSpacing: "0.12em" }}>{label}</span>
    </div>
  );
}

function PaddleSpecsSlide({ slide, palette }: { slide: Extract<PaddleSlide, { type: "paddle-specs" }>; palette?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(palette?.accent ?? PB_RED);
  const { specs, imageUrl, paddleWidth, paddleLength, handleLength, balancePt } = slide;
  const lengthCm = paddleLength
    ? (() => { const m = paddleLength.match(/[\d.]+/); return m ? parseFloat(m[0]) * 2.54 : 41.9; })()
    : 41.9;
  const bpPct = balancePt != null ? (balancePt / lengthCm) * 100 : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "8px 14px 4px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        {pbLabelChip("TECH SPECS", t)}
        {PB_LOGO_IMG}
      </div>
      {/* Paddle + balance point visualization */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden", minHeight: 0 }}>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" crossOrigin="anonymous"
            style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        )}
        {/* Balance point line + dot + badge — always white bg for readability over photo */}
        {bpPct != null && (<>
          <div style={{ position: "absolute", bottom: `${bpPct}%`, left: 0, right: 0, height: "2px", background: t.accent }} />
          <div style={{ position: "absolute", bottom: `${bpPct}%`, left: "50%", transform: "translate(-50%, 50%)", width: "10px", height: "10px", borderRadius: "50%", background: t.accent, border: "2px solid rgba(255,255,255,0.85)" }} />
          <div style={{ position: "absolute", bottom: `${bpPct}%`, right: "8px", transform: "translateY(50%)", background: "rgba(255,255,255,0.96)", border: "1px solid rgba(0,0,0,0.1)", borderRadius: "5px", padding: "2px 7px", whiteSpace: "nowrap" }}>
            <span style={{ color: "#111", fontSize: "9px", fontWeight: 700, whiteSpace: "nowrap" }}>{balancePt} cm</span>
          </div>
        </>)}
        {/* Center line + badge — always white bg for readability over photo */}
        <div style={{ position: "absolute", bottom: "50%", left: 0, right: 0, height: "1px", backgroundImage: "repeating-linear-gradient(to right, rgba(255,255,255,0.28) 0, rgba(255,255,255,0.28) 4px, transparent 4px, transparent 9px)" }} />
        <div style={{ position: "absolute", bottom: "50%", left: "8px", transform: "translateY(50%)", background: "rgba(255,255,255,0.92)", border: "1px solid rgba(0,0,0,0.08)", borderRadius: "4px", padding: "2px 6px" }}>
          <span style={{ color: "rgba(0,0,0,0.5)", fontSize: "6.5px", fontWeight: 800, letterSpacing: "0.14em" }}>CENTER</span>
        </div>
      </div>
      {/* Dimension text row */}
      {(paddleWidth || paddleLength || handleLength) && (
        <div style={{ padding: "4px 12px 2px", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", flexShrink: 0 }}>
          {paddleLength && <span style={{ color: t.textMuted, fontSize: "6.5px", fontWeight: 700 }}>{paddleLength} length</span>}
          {paddleWidth && <span style={{ color: t.textMuted, fontSize: "6px" }}>·</span>}
          {paddleWidth && <span style={{ color: t.textMuted, fontSize: "6.5px", fontWeight: 700 }}>{paddleWidth} width</span>}
          {handleLength && <span style={{ color: t.textMuted, fontSize: "6px" }}>·</span>}
          {handleLength && <span style={{ color: t.textMuted, fontSize: "6.5px", fontWeight: 700 }}>{handleLength} handle</span>}
        </div>
      )}
      {/* Written specs row */}
      {specs.length > 0 && (
        <div style={{ display: "flex", borderTop: `1px solid ${t.divider}`, padding: "5px 10px 10px", flexShrink: 0 }}>
          {specs.map((spec, i) => (
            <div key={i} style={{ flex: 1, textAlign: "center", padding: "0 2px", borderRight: i < specs.length - 1 ? `1px solid ${t.divider}` : "none" }}>
              <p style={{ color: t.textMuted, fontSize: "5.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "2px" }}>{spec.label}</p>
              <p style={{ color: t.text, fontSize: "14px", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>{spec.value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PaddleFeelSlide({ slide, palette }: { slide: Extract<PaddleSlide, { type: "paddle-feel" }>; palette?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(palette?.accent ?? PB_RED);
  const { feelX, feelY, feelLabel, feelDetail } = slide;
  const dotLeft = `${10 + ((feelX + 1) / 2) * 80}%`;
  const dotTop  = `${10 + ((1 - feelY) / 2) * 80}%`;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "12px 16px 8px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        {pbLabelChip("FEEL MAP", t)}
        {PB_LOGO_IMG}
      </div>
      {/* Grid */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 20px 4px" }}>
        <div style={{ position: "relative", width: "100%", height: "152px" }}>
          {/* Outer border */}
          <div style={{ position: "absolute", inset: 0, border: `1px solid ${t.gridBorder}`, borderRadius: "8px" }} />
          {/* Center cross */}
          <div style={{ position: "absolute", top: "50%", left: "10%", right: "10%", height: "1px", background: t.gridLine }} />
          <div style={{ position: "absolute", left: "50%", top: "10%", bottom: "10%", width: "1px", background: t.gridLine }} />
          {/* Axis labels */}
          <span style={{ position: "absolute", left: "6px", top: "50%", transform: "translateY(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>DENSE</span>
          <span style={{ position: "absolute", right: "6px", top: "50%", transform: "translateY(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>HOLLOW</span>
          <span style={{ position: "absolute", top: "4px", left: "50%", transform: "translateX(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>CRISP</span>
          <span style={{ position: "absolute", bottom: "4px", left: "50%", transform: "translateX(-50%)", color: t.axisLabel, fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>SOFT</span>
          {/* Paddle dot */}
          <div style={{ position: "absolute", left: dotLeft, top: dotTop, transform: "translate(-50%,-50%)", width: "14px", height: "14px", borderRadius: "50%", background: t.accent, border: "2px solid #fff", boxShadow: `0 0 10px ${t.accent}, 0 0 20px ${t.accent}60`, zIndex: 1 }} />
        </div>
        {/* Feel description */}
        <div style={{ marginTop: "12px", textAlign: "center", padding: "0 4px" }}>
          <p style={{ color: t.text, fontWeight: 900, fontSize: "15px", letterSpacing: "-0.01em", marginBottom: "4px", textTransform: "uppercase" }}>{feelLabel}</p>
          <p style={{ color: t.textSub, fontSize: "11.5px", lineHeight: 1.5, opacity: 0.72 }}>{feelDetail}</p>
        </div>
      </div>
      {/* Footer */}
      <div style={{ padding: "7px 16px 10px", borderTop: `1px solid ${t.divider}` }}>
        {pbUrlBadge(t)}
      </div>
    </div>
  );
}

// Zoom into different parts of the same paddle image per category
const PERF_OBJ_POS: Record<string, string> = {
  "POWER & SPIN":    "center 15%",  // paddle face / surface texture
  "CONTROL":         "center 40%",  // mid-paddle
  "POP & HAND SPEED": "center 72%", // lower paddle / handle transition
  "PLAY TEST":       "center 50%",  // standard
};

function PaddlePerformanceSlide({ slide, palette }: { slide: Extract<PaddleSlide, { type: "paddle-performance" }>; palette?: { bg: string; accent: string } }) {
  const t = getPaddleTheme(palette);
  const objPos = PERF_OBJ_POS[slide.category] ?? "center 50%";

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: t.bg, overflow: "hidden" }}>
      {slide.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrl} alt="" crossOrigin="anonymous"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: objPos }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: t.perfGrad }} />
      {/* Logo — top right */}
      <div style={{ position: "absolute", top: "10px", right: "12px" }}>
        {PB_LOGO_IMG}
      </div>
      {/* Headline + brief subtitle */}
      <div style={{ position: "absolute", bottom: "14px", left: "16px", right: "16px" }}>
        <p style={{ color: t.text, fontWeight: 900, fontSize: "26px", lineHeight: 1.05, marginBottom: "7px", letterSpacing: "-0.02em", textTransform: "uppercase" }}>{slide.headline}</p>
        {slide.subtext && (
          <p style={{ color: t.textSub, fontSize: "14.5px", lineHeight: 1.45, marginBottom: "10px" }}>{slide.subtext}</p>
        )}
        {!slide.subtext && <div style={{ marginBottom: "10px" }} />}
        {pbUrlBadge(t)}
      </div>
    </div>
  );
}


function PaddleYouTubeSlide({ slide, palette, fallbackImage }: { slide: Extract<PaddleSlide, { type: "paddle-youtube" }>; palette?: { bg: string; accent: string }; fallbackImage?: string }) {
  const t = getWhiteTheme(palette?.accent ?? PB_RED);
  const videoId = getYouTubeId(slide.youtubeUrl);
  const thumbUrl = videoId
    ? `/api/admin/image-proxy?url=${encodeURIComponent(`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`)}`
    : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: t.bg, overflow: "hidden" }}>
      {/* Top badge */}
      <div style={{ padding: "12px 14px 8px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: t.ytBadgeBg, borderRadius: "5px", padding: "3px 8px" }}>
          <svg width="8" height="8" viewBox="0 0 24 24" fill={t.accentText}><path d="M8 5v14l11-7z"/></svg>
          <span style={{ color: t.accentText, fontSize: "7px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>FULL REVIEW</span>
        </div>
        {PB_LOGO_IMG}
      </div>

      {/* Thumbnail — contained card, not background */}
      <div style={{ flex: 1, padding: "0 14px", minHeight: 0, display: "flex", alignItems: "center" }}>
        {thumbUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbUrl} alt="YouTube review thumbnail" crossOrigin="anonymous"
            style={{ width: "100%", borderRadius: "10px", objectFit: "cover", aspectRatio: "16/9", display: "block" }} />
        ) : fallbackImage ? (
          <div style={{ width: "100%", aspectRatio: "16/9", borderRadius: "10px", background: t.chipBg, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fallbackImage} alt="" crossOrigin="anonymous"
              style={{ height: "100%", objectFit: "contain", display: "block" }} />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ width: "100%", aspectRatio: "16/9", borderRadius: "10px", background: t.chipBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill={t.textMuted}><path d="M8 5v14l11-7z"/></svg>
          </div>
        )}
      </div>

      {/* CTA */}
      <div style={{ padding: "10px 16px 14px", textAlign: "center", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", marginBottom: "8px" }}>
          <span style={{ color: t.text, fontSize: "15px", fontWeight: 900 }}>Watch on YouTube</span>
          <span style={{ color: t.accent, fontSize: "16px", fontWeight: 900 }}>→</span>
        </div>

        <div style={{ display: "inline-block", border: `1px solid ${t.chipBorder}`, borderRadius: "10px", padding: "6px 14px", background: t.chipBg, textAlign: "center" }}>
          <p style={{ color: t.textSub, fontSize: "10.5px", lineHeight: 1.4, fontWeight: 500 }}>
            comment <span style={{ color: t.text, fontWeight: 900, letterSpacing: "0.04em" }}>YOUTUBE</span>
          </p>
          <p style={{ color: t.textMuted, fontSize: "8px", lineHeight: 1.3 }}>and we&apos;ll send you the link</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", marginTop: "8px" }}>
          {pbUrlBadge(t)}
        </div>
      </div>
    </div>
  );
}

function PaddleDrillsCTASlide() {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#0a0a0f", overflow: "hidden", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "20px 16px" }}>
      {/* Logo */}
      <div style={{ position: "absolute", top: "12px", right: "14px" }}>{PB_LOGO_IMG}</div>
      {/* CTA text */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
        <span style={{ color: "rgba(255,255,255,0.75)", fontSize: "16px", fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>COMMENT</span>
        <span style={{ color: "#ffffff", fontSize: "80px", fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 0.9, textTransform: "uppercase" }}>&lsquo;APP&rsquo;</span>
        <span style={{ color: "rgba(255,255,255,0.55)", fontSize: "11px", fontWeight: 500, marginTop: "14px", lineHeight: 1.5, maxWidth: "200px" }}>to get a free personalized drill plan for the next 7 days</span>
      </div>
      {/* Footer */}
      <div style={{ position: "absolute", bottom: "10px" }}>{pbUrlBadge({ ...getWhiteTheme(PB_RED), text: "#fff", textSub: "rgba(255,255,255,0.4)" })}</div>
    </div>
  );
}

function PaddleDiscountSlide({ slide, palette }: { slide: Extract<PaddleSlide, { type: "paddle-discount" }>; palette?: { bg: string; accent: string } }) {
  const t = getWhiteTheme(palette?.accent ?? PB_RED);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: t.bg, overflow: "hidden", position: "relative" }}>
      {/* Faint paddle background */}
      {slide.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.imageUrl} alt="" crossOrigin="anonymous"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.07 }} />
      )}
      {/* Top bar */}
      <div style={{ position: "relative", padding: "12px 14px 0", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <div style={{ display: "inline-flex", alignItems: "center", background: t.ytBadgeBg, borderRadius: "5px", padding: "3px 9px" }}>
          <span style={{ color: t.accentText, fontSize: "7px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>EXCLUSIVE DEAL</span>
        </div>
        {PB_LOGO_IMG}
      </div>
      {/* Code block — centred */}
      <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 20px" }}>
        <p style={{ color: t.textMuted, fontSize: "8px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.22em", marginBottom: "10px" }}>
          USE CODE AT CHECKOUT
        </p>
        <div style={{ border: `2px solid ${t.codeBoxBorder}`, borderRadius: "10px", padding: "9px 24px", marginBottom: "12px", background: t.codeBoxBg }}>
          <span style={{ color: t.text, fontSize: "28px", fontWeight: 900, letterSpacing: "0.1em" }}>PLAYBOOK</span>
        </div>
        {slide.discount ? (
          <p style={{ color: t.accent, fontSize: "38px", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>{slide.discount}</p>
        ) : (
          <p style={{ color: t.textMuted, fontSize: "9px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.14em" }}>
            Save at checkout
          </p>
        )}
      </div>
      {/* Footer */}
      <div style={{ position: "relative", padding: "0 14px 14px", display: "flex", flexDirection: "column", alignItems: "center", gap: "5px" }}>
        <p style={{ color: t.textSub, fontSize: "10px", fontWeight: 700 }}>Get discount here 👇</p>
        {pbUrlBadge(t)}
      </div>
    </div>
  );
}

function PaddleSlidePreview({ slide, coverLabel, palette, paddleImage }: { slide: PaddleSlide; coverLabel?: string; palette?: { bg: string; accent: string }; paddleImage?: string }) {
  return (
    <div className="rounded-2xl overflow-hidden select-none flex-shrink-0" style={{ width: "270px", height: "337.5px", background: "#000" }}>
      {slide.type === "paddle-cover"       && <PaddleCoverSlide slide={slide} coverLabel={coverLabel} palette={palette} />}
      {slide.type === "paddle-specs"       && <PaddleSpecsSlide slide={slide} palette={palette} />}
      {slide.type === "paddle-feel"        && <PaddleFeelSlide slide={slide} palette={palette} />}
      {slide.type === "paddle-performance" && <PaddlePerformanceSlide slide={slide} palette={palette} />}
      {slide.type === "paddle-discount"    && <PaddleDiscountSlide slide={slide} palette={palette} />}
      {slide.type === "paddle-youtube"     && <PaddleYouTubeSlide slide={slide} palette={palette} fallbackImage={paddleImage} />}
      {slide.type === "paddle-drills-cta" && <PaddleDrillsCTASlide />}
      {isListSlide(slide) && <ListSlideView slide={slide} label={coverLabel} />}
    </div>
  );
}

function PaddleCarouselCard({ carousel, onUpdate, onDelete }: {
  carousel: PaddleCarousel;
  onUpdate: (updated: PaddleCarousel) => void;
  onDelete: () => void;
}) {
  const [page, setPage] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [coverLabel, setCoverLabel] = useState(carousel.coverLabel ?? "NEW REVIEW OUT");
  const [editing, setEditing] = useState(false);
  const [editHeadline, setEditHeadline] = useState("");
  const [editSubtext, setEditSubtext] = useState("");
  const [editTagline, setEditTagline] = useState("");
  const [editFeelLabel, setEditFeelLabel] = useState("");
  const [editFeelDetail, setEditFeelDetail] = useState("");
  const [editFeelX, setEditFeelX] = useState(0);
  const [editFeelY, setEditFeelY] = useState(0);
  const [editList, setEditList] = useState<ListSlide | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const feelGridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCoverLabel(carousel.coverLabel ?? "NEW REVIEW OUT");
  }, [carousel.coverLabel]);

  useEffect(() => {
    setEditing(false);
    const s = carousel.slides[page];
    if (!s) return;
    if (s.type === "paddle-performance") { setEditHeadline(s.headline); setEditSubtext(s.subtext ?? ""); }
    else if (s.type === "paddle-cover") { setEditTagline(s.tagline); }
    else if (s.type === "paddle-feel") { setEditFeelLabel(s.feelLabel); setEditFeelDetail(s.feelDetail); setEditFeelX(s.feelX); setEditFeelY(s.feelY); }
    setEditList(isListSlide(s) ? s : null);
  }, [page, carousel]);

  function saveEdit() {
    const s = carousel.slides[page];
    if (!s) return;
    let updated: PaddleSlide = s;
    if (s.type === "paddle-performance") updated = { ...s, headline: editHeadline.toUpperCase(), subtext: editSubtext || undefined };
    else if (s.type === "paddle-cover") updated = { ...s, tagline: editTagline };
    else if (s.type === "paddle-feel") updated = { ...s, feelLabel: editFeelLabel, feelDetail: editFeelDetail, feelX: editFeelX, feelY: editFeelY };
    else if (isListSlide(s) && editList) updated = editList;
    onUpdate({ ...carousel, slides: carousel.slides.map((sl, i) => i === page ? updated : sl) });
    setEditing(false);
  }

  const totalSlides = carousel.slides.length;
  const currentSlide = carousel.slides[page];
  const isPhotoSlide = currentSlide?.type !== "paddle-youtube" && currentSlide?.type !== "paddle-drills-cta" && !isListSlide(currentSlide);
  const canSwapImage = isPhotoSlide && (carousel.allImages?.length ?? 0) > 1;
  const canEdit = currentSlide?.type === "paddle-performance" || currentSlide?.type === "paddle-cover" || currentSlide?.type === "paddle-feel" || isListSlide(currentSlide);

  function updateFeelFromPointer(clientX: number, clientY: number) {
    const el = feelGridRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const newX = Math.max(-1, Math.min(1, ((relX - 0.1) / 0.8) * 2 - 1));
    const newY = Math.max(-1, Math.min(1, 1 - ((relY - 0.1) / 0.8) * 2));
    setEditFeelX(newX);
    setEditFeelY(newY);
    setEditFeelLabel(`${newY >= 0 ? "Crisp" : "Soft"} and ${newX >= 0 ? "Hollow" : "Dense"}`);
  }

  function swapImage() {
    if (!carousel.allImages?.length) return;
    const s = carousel.slides[page];
    if (s.type === "paddle-youtube" || s.type === "paddle-drills-cta" || isListSlide(s)) return;
    const currentUrl = (s as Extract<PaddleSlide, { type: "paddle-cover" | "paddle-specs" | "paddle-feel" | "paddle-performance" }>).imageUrl;
    const pool = carousel.allImages;
    const currentIdx = pool.indexOf(currentUrl);
    const nextIdx = (currentIdx + 1) % pool.length;
    const nextUrl = pool[nextIdx];
    const newSlides = carousel.slides.map((slide, i) => {
      if (i !== page || slide.type === "paddle-youtube" || slide.type === "paddle-drills-cta" || isListSlide(slide)) return slide;
      return { ...slide, imageUrl: nextUrl };
    });
    onUpdate({ ...carousel, slides: newSlides });
  }

  function saveCoverLabel(label: string) {
    setCoverLabel(label);
    onUpdate({ ...carousel, coverLabel: label });
  }

  async function downloadPaddleImages() {
    if (downloading) return;
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < carousel.slides.length; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;
        await Promise.all(
          Array.from(el.querySelectorAll("img")).map((img) =>
            img.complete ? Promise.resolve() : new Promise<void>((res) => {
              img.addEventListener("load", () => res(), { once: true });
              img.addEventListener("error", () => res(), { once: true });
            })
          )
        );
        const blob = await toBlob(el, { width: 270, height: 337.5, pixelRatio: 4, cacheBust: true });
        if (!blob) continue;
        const s = carousel.slides[i];
        const pad = String(i + 1).padStart(2, "0");
        const name = s.type === "paddle-cover" ? "01-cover"
          : s.type === "paddle-youtube" ? `${pad}-youtube`
          : s.type === "paddle-drills-cta" ? `${pad}-drills-cta`
          : s.type === "paddle-specs" ? `${pad}-specs`
          : s.type === "paddle-feel" ? `${pad}-feel`
          : s.type === "paddle-performance" ? `${pad}-${s.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
          : s.type === "paddle-rank" ? `${pad}-rank-${s.rank}`
          : s.type === "paddle-list-cover" ? `${pad}-cover`
          : `${pad}-slide`;
        zip.file(`${name}.png`, blob);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${carousel.paddleName.toLowerCase().replace(/\s+/g, "-")}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Paddle image export failed:", err);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      {/* Off-screen capture targets */}
      <div aria-hidden style={{ position: "fixed", left: "-9999px", top: 0, pointerEvents: "none" }}>
        {carousel.slides.map((slide, i) => (
          <div key={`pcap-${i}`} ref={(el) => { slideRefs.current[i] = el; }}
            style={{ width: "270px", height: "337.5px", overflow: "hidden" }}>
            {slide.type === "paddle-cover"       && <PaddleCoverSlide slide={slide} coverLabel={coverLabel} palette={carousel.palette} />}
            {slide.type === "paddle-specs"       && <PaddleSpecsSlide slide={slide} palette={carousel.palette} />}
            {slide.type === "paddle-feel"        && <PaddleFeelSlide slide={slide} palette={carousel.palette} />}
            {slide.type === "paddle-performance" && <PaddlePerformanceSlide slide={slide} palette={carousel.palette} />}
            {slide.type === "paddle-discount"    && <PaddleDiscountSlide slide={slide} palette={carousel.palette} />}
            {slide.type === "paddle-youtube"     && <PaddleYouTubeSlide slide={slide} palette={carousel.palette} fallbackImage={carousel.allImages?.[0]} />}
            {slide.type === "paddle-drills-cta" && <PaddleDrillsCTASlide />}
            {isListSlide(slide) && <ListSlideView slide={slide} label={coverLabel} />}
          </div>
        ))}
      </div>

      <div className="rounded-2xl overflow-hidden border flex flex-col" style={{ background: "#0a0a0a", borderColor: "rgba(255,255,255,0.08)" }}>
        {/* Header */}
        <div className="px-5 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <div>
                <p className="font-bold text-white text-sm">{carousel.paddleName}</p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{carousel.brand}</p>
              </div>
              {carousel.youtubeUrl && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1" style={{ background: "rgba(91,139,255,0.18)", color: PB_RED }}>
                  <Youtube className="w-2.5 h-2.5" /> YT Review
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {carousel.youtubeUrl && (
                <a href={carousel.youtubeUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg"
                  style={{ background: "rgba(91,139,255,0.15)", color: PB_RED }}
                  title="Open YouTube review">
                  <Youtube className="w-3.5 h-3.5" />
                </a>
              )}
              <button onClick={downloadPaddleImages} disabled={downloading}
                className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
                style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.65)" }}>
                {downloading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                {downloading ? "Exporting…" : "Download"}
              </button>
              <button onClick={onDelete}
                className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg"
                style={{ background: "rgba(239,68,68,0.1)", color: "rgba(239,68,68,0.6)" }}
                title="Delete carousel">
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
          {/* Cover label — always editable */}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[9px] font-bold uppercase tracking-widest flex-shrink-0" style={{ color: PB_RED }}>Cover label</span>
            <input
              value={coverLabel}
              onChange={(e) => saveCoverLabel(e.target.value.toUpperCase())}
              className="flex-1 text-[11px] font-bold bg-transparent outline-none rounded px-2 py-0.5"
              style={{ border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.7)", letterSpacing: "0.06em" }}
            />
          </div>
          <p className="text-xs text-gray-600 mt-1">{totalSlides} slides{carousel.youtubeUrl ? " · incl. YouTube invite" : ""}</p>
        </div>

        {/* Slide viewer */}
        <div className="flex flex-col items-center px-5 py-6 gap-4">
          {currentSlide && <PaddleSlidePreview
            slide={editing && currentSlide.type === "paddle-feel"
              ? { ...currentSlide, feelX: editFeelX, feelY: editFeelY, feelLabel: editFeelLabel, feelDetail: editFeelDetail }
              : editing && editList ? editList
              : currentSlide}
            coverLabel={coverLabel} palette={carousel.palette} paddleImage={carousel.allImages?.[0]} />}

          <div className="flex items-center gap-3">
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}
              className="p-1.5 rounded-lg disabled:opacity-20" style={{ background: "rgba(255,255,255,0.07)" }}>
              <ChevronLeft className="w-4 h-4 text-white" />
            </button>
            <div className="flex gap-1.5">
              {carousel.slides.map((_, i) => (
                <button key={i} onClick={() => setPage(i)} className="rounded-full transition-all"
                  style={{ width: i === page ? "16px" : "6px", height: "6px", background: i === page ? PB_RED : "rgba(255,255,255,0.18)" }} />
              ))}
            </div>
            <button onClick={() => setPage((p) => Math.min(totalSlides - 1, p + 1))} disabled={page === totalSlides - 1}
              className="p-1.5 rounded-lg disabled:opacity-20" style={{ background: "rgba(255,255,255,0.07)" }}>
              <ChevronRight className="w-4 h-4 text-white" />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-[11px] text-gray-700">{page + 1} / {totalSlides}</p>
            {isPhotoSlide && (
              <button onClick={canSwapImage ? swapImage : undefined} disabled={!canSwapImage}
                className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                style={{ background: `${PB_RED}22`, color: PB_RED, border: `1px solid ${PB_RED}55` }}>
                <RefreshCw className="w-3 h-3" /> Swap photo
              </button>
            )}
            {canEdit && (
              <button onClick={() => setEditing(e => !e)}
                className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                style={{
                  background: editing ? "rgba(91,139,255,0.15)" : "rgba(255,255,255,0.07)",
                  color: editing ? PB_RED : "rgba(255,255,255,0.5)",
                  border: editing ? `1px solid ${PB_RED}40` : "1px solid transparent",
                }}>
                {editing ? <X className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
                {editing ? "Cancel" : "Edit"}
              </button>
            )}
          </div>
        </div>

        {/* Edit panel */}
        {editing && currentSlide && (
          <div className="border-t px-5 py-4 flex flex-col gap-3" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
            {currentSlide.type === "paddle-performance" && (<>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Headline (ALL CAPS)</label>
                <input value={editHeadline} onChange={e => setEditHeadline(e.target.value.toUpperCase())}
                  className="w-full text-sm font-bold rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Subtitle</label>
                <input value={editSubtext} onChange={e => setEditSubtext(e.target.value)}
                  className="w-full text-sm rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }} />
              </div>
            </>)}
            {editList && <ListSlideEditor slide={editList} onChange={setEditList} />}
            {currentSlide.type === "paddle-cover" && (
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Tagline</label>
                <input value={editTagline} onChange={e => setEditTagline(e.target.value)}
                  className="w-full text-sm rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }} />
              </div>
            )}
            {currentSlide.type === "paddle-feel" && (<>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Drag dot to adjust position</label>
                <div
                  ref={feelGridRef}
                  style={{ position: "relative", height: "150px", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", cursor: "crosshair", userSelect: "none", background: "rgba(255,255,255,0.03)" }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    updateFeelFromPointer(e.clientX, e.clientY);
                    const handleMove = (ev: MouseEvent) => updateFeelFromPointer(ev.clientX, ev.clientY);
                    const handleUp = () => {
                      document.removeEventListener("mousemove", handleMove);
                      document.removeEventListener("mouseup", handleUp);
                    };
                    document.addEventListener("mousemove", handleMove);
                    document.addEventListener("mouseup", handleUp);
                  }}
                >
                  {/* Center cross */}
                  <div style={{ position: "absolute", top: "50%", left: "10%", right: "10%", height: "1px", background: "rgba(255,255,255,0.1)" }} />
                  <div style={{ position: "absolute", left: "50%", top: "10%", bottom: "10%", width: "1px", background: "rgba(255,255,255,0.1)" }} />
                  {/* Axis labels */}
                  <span style={{ position: "absolute", left: "5px", top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800, letterSpacing: "0.08em" }}>DENSE</span>
                  <span style={{ position: "absolute", right: "5px", top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800, letterSpacing: "0.08em" }}>HOLLOW</span>
                  <span style={{ position: "absolute", top: "5px", left: "50%", transform: "translateX(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800, letterSpacing: "0.08em" }}>CRISP</span>
                  <span style={{ position: "absolute", bottom: "5px", left: "50%", transform: "translateX(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800, letterSpacing: "0.08em" }}>SOFT</span>
                  {/* Dot */}
                  <div style={{
                    position: "absolute",
                    left: `${10 + ((editFeelX + 1) / 2) * 80}%`,
                    top: `${10 + ((1 - editFeelY) / 2) * 80}%`,
                    transform: "translate(-50%, -50%)",
                    width: "16px", height: "16px", borderRadius: "50%",
                    background: carousel.palette?.accent ?? PB_RED,
                    border: "2px solid #fff",
                    boxShadow: `0 0 10px ${carousel.palette?.accent ?? PB_RED}80`,
                    pointerEvents: "none",
                  }} />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Feel Label</label>
                <input value={editFeelLabel} onChange={e => setEditFeelLabel(e.target.value)}
                  className="w-full text-sm font-bold rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Feel Detail</label>
                <input value={editFeelDetail} onChange={e => setEditFeelDetail(e.target.value)}
                  className="w-full text-sm rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }} />
              </div>
            </>)}
            <button onClick={saveEdit}
              className="w-full text-sm font-bold py-2 rounded-lg"
              style={{ background: PB_RED, color: "#fff" }}>
              Save changes
            </button>
          </div>
        )}
      </div>
    </>
  );
}

// ── Comparison Carousel Card ───────────────────────────────────────────────────
function ComparisonCarouselCard({ carousel, onUpdate, onDelete }: {
  carousel: ComparisonCarousel;
  onUpdate: (c: ComparisonCarousel) => void;
  onDelete: () => void;
}) {
  const [page, setPage] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCategory, setEditCategory] = useState("");
  const [editHeadline, setEditHeadline] = useState("");
  const [editSubtext, setEditSubtext] = useState("");
  const [editWinner, setEditWinner] = useState<"A" | "B" | "C" | "tie">("tie");
  const [editTagline, setEditTagline] = useState("");
  const [editAForWho, setEditAForWho] = useState("");
  const [editBForWho, setEditBForWho] = useState("");
  const [editCForWho, setEditCForWho] = useState("");
  const [editYtHeadline, setEditYtHeadline] = useState("");
  const [editYtSubtext, setEditYtSubtext] = useState("");
  const [editFeelXA, setEditFeelXA] = useState(0);
  const [editFeelYA, setEditFeelYA] = useState(0);
  const [editFeelXB, setEditFeelXB] = useState(0);
  const [editFeelYB, setEditFeelYB] = useState(0);
  const [editFeelXC, setEditFeelXC] = useState(0);
  const [editFeelYC, setEditFeelYC] = useState(0);
  const [editFeelLabelA, setEditFeelLabelA] = useState("");
  const [editFeelLabelB, setEditFeelLabelB] = useState("");
  const [editFeelLabelC, setEditFeelLabelC] = useState("");
  const [editAccentA, setEditAccentA] = useState(PB_RED);
  const [editAccentB, setEditAccentB] = useState("#FF6B35");
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const compFeelGridRef = useRef<HTMLDivElement>(null);
  const activeFeel = useRef<"A" | "B" | "C">("A");

  const totalSlides = carousel.slides.length;
  const currentSlide = carousel.slides[page];
  const canEdit = currentSlide?.type === "comp-difference" || currentSlide?.type === "comp-verdict"
    || currentSlide?.type === "comp-cover" || currentSlide?.type === "comp-youtube" || currentSlide?.type === "comp-feel";

  const isCompPhotoSlide = currentSlide?.type === "comp-difference";
  const canSwapCompImage = isCompPhotoSlide && carousel.allImagesA.length > 0 && carousel.allImagesB.length > 0;

  function updateCompFeelFromPointer(clientX: number, clientY: number) {
    const el = compFeelGridRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const newX = Math.max(-1, Math.min(1, ((relX - 0.1) / 0.8) * 2 - 1));
    const newY = Math.max(-1, Math.min(1, 1 - ((relY - 0.1) / 0.8) * 2));
    if (activeFeel.current === "A") { setEditFeelXA(newX); setEditFeelYA(newY); }
    else if (activeFeel.current === "B") { setEditFeelXB(newX); setEditFeelYB(newY); }
    else { setEditFeelXC(newX); setEditFeelYC(newY); }
  }

  function swapCompImage() {
    if (currentSlide?.type !== "comp-difference") return;
    const inA = carousel.allImagesA.includes(currentSlide.imageUrl);
    const nextUrl = inA
      ? (carousel.allImagesB[0] ?? "")
      : (carousel.allImagesA[0] ?? "");
    onUpdate({ ...carousel, slides: carousel.slides.map((s, i) =>
      i === page && s.type === "comp-difference" ? { ...s, imageUrl: nextUrl } : s
    )});
  }

  function startEdit() {
    if (currentSlide?.type === "comp-difference") {
      setEditCategory(currentSlide.category);
      setEditHeadline(currentSlide.headline);
      setEditSubtext(currentSlide.subtext ?? "");
      setEditWinner(currentSlide.winner);
    } else if (currentSlide?.type === "comp-verdict") {
      setEditAForWho(currentSlide.aForWho);
      setEditBForWho(currentSlide.bForWho);
      setEditCForWho(currentSlide.cForWho ?? "");
    } else if (currentSlide?.type === "comp-cover") {
      setEditTagline(currentSlide.tagline);
    } else if (currentSlide?.type === "comp-youtube") {
      setEditYtHeadline(currentSlide.headline);
      setEditYtSubtext(currentSlide.subtext);
    } else if (currentSlide?.type === "comp-feel") {
      setEditFeelXA(currentSlide.feelXA);
      setEditFeelYA(currentSlide.feelYA);
      setEditFeelXB(currentSlide.feelXB);
      setEditFeelYB(currentSlide.feelYB);
      setEditFeelXC(currentSlide.feelXC ?? 0);
      setEditFeelYC(currentSlide.feelYC ?? 0);
      setEditFeelLabelA(currentSlide.feelLabelA);
      setEditFeelLabelB(currentSlide.feelLabelB);
      setEditFeelLabelC(currentSlide.feelLabelC ?? "");
      const rawA = carousel.paletteA?.accent ?? PB_RED;
      const rawB = carousel.paletteB?.accent ?? "#FF6B35";
      setEditAccentA(rawA);
      setEditAccentB(resolveContrastAccent(rawA, rawB));
    }
    setEditing(true);
  }

  function saveEdit() {
    const slides = carousel.slides.map((s, i) => {
      if (i !== page) return s;
      if (s.type === "comp-difference") return { ...s, category: editCategory.toUpperCase(), headline: editHeadline.toUpperCase(), subtext: editSubtext, winner: editWinner };
      if (s.type === "comp-verdict") return { ...s, aForWho: editAForWho, bForWho: editBForWho, ...(editCForWho ? { cForWho: editCForWho } : {}) };
      if (s.type === "comp-cover") return { ...s, tagline: editTagline };
      if (s.type === "comp-youtube") return { ...s, headline: editYtHeadline, subtext: editYtSubtext };
      if (s.type === "comp-feel") return { ...s, feelXA: editFeelXA, feelYA: editFeelYA, feelXB: editFeelXB, feelYB: editFeelYB, ...(s.feelXC != null ? { feelXC: editFeelXC, feelYC: editFeelYC } : {}), feelLabelA: editFeelLabelA, feelLabelB: editFeelLabelB, ...(s.feelLabelC != null ? { feelLabelC: editFeelLabelC } : {}) };
      return s;
    });
    const isFeelEdit = currentSlide?.type === "comp-feel";
    onUpdate({
      ...carousel,
      slides,
      ...(isFeelEdit ? {
        paletteA: { ...(carousel.paletteA ?? { bg: "#1A52E8" }), accent: editAccentA },
        paletteB: { ...(carousel.paletteB ?? { bg: "#1a1a2e" }), accent: editAccentB },
      } : {}),
    });
    setEditing(false);
  }

  async function downloadComparisonImages() {
    if (downloading) return;
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < carousel.slides.length; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;
        await Promise.all(
          Array.from(el.querySelectorAll("img")).map((img) =>
            img.complete ? Promise.resolve() : new Promise<void>((res) => {
              img.addEventListener("load", () => res(), { once: true });
              img.addEventListener("error", () => res(), { once: true });
            })
          )
        );
        const blob = await toBlob(el, { width: 270, height: 337.5, pixelRatio: 4, cacheBust: true });
        if (!blob) continue;
        const s = carousel.slides[i];
        const pad = String(i + 1).padStart(2, "0");
        const name = s.type === "comp-cover" ? "01-cover"
          : s.type === "comp-youtube" ? `${pad}-youtube`
          : s.type === "comp-specs" ? `${pad}-specs`
          : s.type === "comp-feel" ? `${pad}-feel`
          : s.type === "comp-verdict" ? `${pad}-verdict`
          : s.type === "comp-difference" ? `${pad}-${s.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
          : `${pad}-slide`;
        zip.file(`${name}.png`, blob);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      const fileName = `${carousel.paddleNameA}-vs-${carousel.paddleNameB}${carousel.paddleNameC ? `-vs-${carousel.paddleNameC}` : ""}`.toLowerCase().replace(/\s+/g, "-");
      a.download = `${fileName}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Comparison image export failed:", err);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      {/* Off-screen capture targets */}
      <div aria-hidden style={{ position: "fixed", left: "-9999px", top: 0, pointerEvents: "none" }}>
        {carousel.slides.map((slide, i) => (
          <div key={`ccap-${i}`} ref={(el) => { slideRefs.current[i] = el; }}
            style={{ width: "270px", height: "337.5px", overflow: "hidden" }}>
            <ComparisonSlidePreview slide={slide} paletteA={carousel.paletteA} paletteB={carousel.paletteB} paletteC={carousel.paletteC} />
          </div>
        ))}
      </div>

      <div className="rounded-2xl overflow-hidden border flex flex-col" style={{ background: "#0a0a0a", borderColor: "rgba(255,255,255,0.08)" }}>
        {/* Header */}
        <div className="px-5 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <div>
                <p className="font-bold text-white text-sm">{carousel.paddleNameA} <span style={{ color: "rgba(255,255,255,0.4)" }}>vs</span> {carousel.paddleNameB}{carousel.paddleNameC ? <> <span style={{ color: "rgba(255,255,255,0.4)" }}>vs</span> {carousel.paddleNameC}</> : ""}</p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{carousel.brandA} × {carousel.brandB}{carousel.brandC ? ` × ${carousel.brandC}` : ""}</p>
              </div>
              {carousel.youtubeUrl && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1" style={{ background: "rgba(91,139,255,0.18)", color: PB_RED }}>
                  <Youtube className="w-2.5 h-2.5" /> YT Review
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {carousel.youtubeUrl && (
                <a href={carousel.youtubeUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg"
                  style={{ background: "rgba(91,139,255,0.15)", color: PB_RED }}
                  title="Open YouTube review">
                  <Youtube className="w-3.5 h-3.5" />
                </a>
              )}
              <button onClick={downloadComparisonImages} disabled={downloading}
                className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
                style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.65)" }}>
                {downloading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                {downloading ? "Exporting…" : "Download"}
              </button>
              <button onClick={onDelete}
                className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg"
                style={{ background: "rgba(239,68,68,0.1)", color: "rgba(239,68,68,0.6)" }}
                title="Delete carousel">
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-600 mt-1">{totalSlides} slides · comparison</p>
        </div>

        {/* Slide viewer */}
        <div className="flex flex-col items-center px-5 py-6 gap-4">
          {currentSlide && (
            <div className="rounded-2xl overflow-hidden select-none flex-shrink-0" style={{ width: "270px", height: "337.5px", background: "#000" }}>
              <ComparisonSlidePreview
                slide={editing && currentSlide.type === "comp-feel"
                  ? { ...currentSlide, feelXA: editFeelXA, feelYA: editFeelYA, feelXB: editFeelXB, feelYB: editFeelYB, ...(currentSlide.feelXC != null ? { feelXC: editFeelXC, feelYC: editFeelYC } : {}), feelLabelA: editFeelLabelA, feelLabelB: editFeelLabelB, ...(currentSlide.feelLabelC != null ? { feelLabelC: editFeelLabelC } : {}) }
                  : currentSlide}
                paletteA={carousel.paletteA} paletteB={carousel.paletteB} paletteC={carousel.paletteC} />
            </div>
          )}

          <div className="flex items-center gap-3">
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}
              className="p-1.5 rounded-lg disabled:opacity-20" style={{ background: "rgba(255,255,255,0.07)" }}>
              <ChevronLeft className="w-4 h-4 text-white" />
            </button>
            <div className="flex gap-1.5">
              {carousel.slides.map((_, i) => (
                <button key={i} onClick={() => setPage(i)} className="rounded-full transition-all"
                  style={{ width: i === page ? "16px" : "6px", height: "6px", background: i === page ? PB_RED : "rgba(255,255,255,0.18)" }} />
              ))}
            </div>
            <button onClick={() => setPage((p) => Math.min(totalSlides - 1, p + 1))} disabled={page === totalSlides - 1}
              className="p-1.5 rounded-lg disabled:opacity-20" style={{ background: "rgba(255,255,255,0.07)" }}>
              <ChevronRight className="w-4 h-4 text-white" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-[11px] text-gray-700">{page + 1} / {totalSlides}</p>
            {isCompPhotoSlide && (
              <button onClick={canSwapCompImage ? swapCompImage : undefined} disabled={!canSwapCompImage}
                className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg ${!canSwapCompImage ? "opacity-30 cursor-not-allowed" : ""}`}
                style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.5)" }}>
                <RefreshCw className="w-3 h-3" /> Swap photo
              </button>
            )}
            {canEdit && (
              <button onClick={editing ? () => setEditing(false) : startEdit}
                className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                style={{
                  background: editing ? "rgba(91,139,255,0.15)" : "rgba(255,255,255,0.07)",
                  color: editing ? PB_RED : "rgba(255,255,255,0.5)",
                  border: editing ? `1px solid ${PB_RED}40` : "1px solid transparent",
                }}>
                {editing ? <X className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
                {editing ? "Cancel" : "Edit"}
              </button>
            )}
          </div>

          {/* Edit panel */}
          {editing && currentSlide?.type === "comp-cover" && (
            <div className="w-full flex flex-col gap-2 px-1">
              <input value={editTagline} onChange={e => setEditTagline(e.target.value)}
                placeholder="Tagline" className="w-full rounded-lg px-3 py-2 text-xs font-bold bg-transparent outline-none"
                style={{ border: "1px solid rgba(255,255,255,0.15)", color: "#fff" }} />
              <button onClick={saveEdit} className="text-xs font-bold py-2 rounded-lg" style={{ background: PB_RED, color: "#fff" }}>Save</button>
            </div>
          )}
          {editing && currentSlide?.type === "comp-difference" && (
            <div className="w-full flex flex-col gap-2 px-1">
              <input value={editCategory} onChange={e => setEditCategory(e.target.value.toUpperCase())}
                placeholder="CATEGORY" className="w-full rounded-lg px-3 py-2 text-xs font-bold bg-transparent outline-none uppercase"
                style={{ border: "1px solid rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.5)", letterSpacing: "0.1em" }} />
              <input value={editHeadline} onChange={e => setEditHeadline(e.target.value.toUpperCase())}
                placeholder="HEADLINE" className="w-full rounded-lg px-3 py-2 text-xs font-bold bg-transparent outline-none uppercase"
                style={{ border: "1px solid rgba(255,255,255,0.15)", color: "#fff", letterSpacing: "0.06em" }} />
              <textarea value={editSubtext} onChange={e => setEditSubtext(e.target.value)} rows={2}
                placeholder="Subtext (optional)" className="w-full rounded-lg px-3 py-2 text-xs bg-transparent outline-none resize-none"
                style={{ border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.7)" }} />
              <div>
                <p className="text-[9px] font-bold uppercase mb-1.5" style={{ color: "rgba(255,255,255,0.4)" }}>Winner</p>
                <div className="flex gap-1.5">
                  {([["A", carousel.paddleNameA, PB_RED], ["B", carousel.paddleNameB, "#FF6B35"], ...(carousel.paddleNameC ? [["C", carousel.paddleNameC, "#818cf8"]] : []), ["tie", "No winner", "rgba(255,255,255,0.25)"]] as [typeof editWinner, string, string][]).map(([val, label, color]) => (
                    <button key={val} onClick={() => setEditWinner(val)}
                      className="flex-1 text-[10px] font-bold py-1.5 rounded-lg transition-all"
                      style={{ background: editWinner === val ? `${color}22` : "rgba(255,255,255,0.05)", color: editWinner === val ? color : "rgba(255,255,255,0.4)", border: `1px solid ${editWinner === val ? color : "rgba(255,255,255,0.1)"}` }}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={saveEdit} className="text-xs font-bold py-2 rounded-lg" style={{ background: PB_RED, color: "#fff" }}>Save</button>
            </div>
          )}
          {editing && currentSlide?.type === "comp-verdict" && (
            <div className="w-full flex flex-col gap-2 px-1">
              <div>
                <p className="text-[9px] font-bold uppercase mb-1" style={{ color: PB_RED }}>Buy {carousel.paddleNameA} if…</p>
                <textarea value={editAForWho} onChange={e => setEditAForWho(e.target.value)} rows={2}
                  className="w-full rounded-lg px-3 py-2 text-xs bg-transparent outline-none resize-none"
                  style={{ border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.7)" }} />
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase mb-1" style={{ color: "#FF6B35" }}>Buy {carousel.paddleNameB} if…</p>
                <textarea value={editBForWho} onChange={e => setEditBForWho(e.target.value)} rows={2}
                  className="w-full rounded-lg px-3 py-2 text-xs bg-transparent outline-none resize-none"
                  style={{ border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.7)" }} />
              </div>
              {carousel.paddleNameC && (
                <div>
                  <p className="text-[9px] font-bold uppercase mb-1" style={{ color: "#818cf8" }}>Buy {carousel.paddleNameC} if…</p>
                  <textarea value={editCForWho} onChange={e => setEditCForWho(e.target.value)} rows={2}
                    className="w-full rounded-lg px-3 py-2 text-xs bg-transparent outline-none resize-none"
                    style={{ border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.7)" }} />
                </div>
              )}
              <button onClick={saveEdit} className="text-xs font-bold py-2 rounded-lg" style={{ background: PB_RED, color: "#fff" }}>Save</button>
            </div>
          )}
          {editing && currentSlide?.type === "comp-feel" && (() => {
            const hasC = currentSlide.feelXC != null;
            const accentA = editAccentA;
            const accentB = editAccentB;
            const accentC = carousel.paletteC?.accent ?? "#818cf8";
            return (
              <div className="w-full flex flex-col gap-2 px-1">
                {/* Dot color pickers */}
                <div className="flex gap-3 items-center">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>A Color</label>
                    <input type="color" value={editAccentA} onChange={e => setEditAccentA(e.target.value)}
                      style={{ width: 28, height: 22, padding: 1, borderRadius: 4, border: "1px solid rgba(255,255,255,0.2)", background: "transparent", cursor: "pointer" }} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>B Color</label>
                    <input type="color" value={editAccentB} onChange={e => setEditAccentB(e.target.value)}
                      style={{ width: 28, height: 22, padding: 1, borderRadius: 4, border: "1px solid rgba(255,255,255,0.2)", background: "transparent", cursor: "pointer" }} />
                  </div>
                </div>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
                  Click the dot you want to move, then drag it
                </p>
                <div
                  ref={compFeelGridRef}
                  style={{ position: "relative", height: "150px", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", cursor: "crosshair", userSelect: "none", background: "rgba(255,255,255,0.03)" }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const el = compFeelGridRef.current;
                    if (!el) return;
                    const rect = el.getBoundingClientRect();
                    const relX = (e.clientX - rect.left) / rect.width;
                    const relY = (e.clientY - rect.top) / rect.height;
                    const posA = { x: 0.1 + ((editFeelXA + 1) / 2) * 0.8, y: 0.1 + ((1 - editFeelYA) / 2) * 0.8 };
                    const posB = { x: 0.1 + ((editFeelXB + 1) / 2) * 0.8, y: 0.1 + ((1 - editFeelYB) / 2) * 0.8 };
                    const posC = hasC ? { x: 0.1 + ((editFeelXC + 1) / 2) * 0.8, y: 0.1 + ((1 - editFeelYC) / 2) * 0.8 } : null;
                    const dA = Math.hypot(relX - posA.x, relY - posA.y);
                    const dB = Math.hypot(relX - posB.x, relY - posB.y);
                    const dC = posC ? Math.hypot(relX - posC.x, relY - posC.y) : Infinity;
                    activeFeel.current = dA <= dB && dA <= dC ? "A" : dB <= dC ? "B" : "C";
                    updateCompFeelFromPointer(e.clientX, e.clientY);
                    const handleMove = (ev: MouseEvent) => updateCompFeelFromPointer(ev.clientX, ev.clientY);
                    const handleUp = () => { document.removeEventListener("mousemove", handleMove); document.removeEventListener("mouseup", handleUp); };
                    document.addEventListener("mousemove", handleMove);
                    document.addEventListener("mouseup", handleUp);
                  }}
                >
                  <div style={{ position: "absolute", top: "50%", left: "10%", right: "10%", height: "1px", background: "rgba(255,255,255,0.1)" }} />
                  <div style={{ position: "absolute", left: "50%", top: "10%", bottom: "10%", width: "1px", background: "rgba(255,255,255,0.1)" }} />
                  <span style={{ position: "absolute", left: "5px", top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800 }}>DENSE</span>
                  <span style={{ position: "absolute", right: "5px", top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800 }}>HOLLOW</span>
                  <span style={{ position: "absolute", top: "5px", left: "50%", transform: "translateX(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800 }}>CRISP</span>
                  <span style={{ position: "absolute", bottom: "5px", left: "50%", transform: "translateX(-50%)", color: "rgba(255,255,255,0.35)", fontSize: "7px", fontWeight: 800 }}>SOFT</span>
                  {/* Dot A */}
                  <div style={{ position: "absolute", left: `${10 + ((editFeelXA + 1) / 2) * 80}%`, top: `${10 + ((1 - editFeelYA) / 2) * 80}%`, transform: "translate(-50%,-50%)", width: "16px", height: "16px", borderRadius: "50%", background: accentA, border: "2px solid #fff", boxShadow: `0 0 10px ${accentA}80`, pointerEvents: "none" }} />
                  {/* Dot B */}
                  <div style={{ position: "absolute", left: `${10 + ((editFeelXB + 1) / 2) * 80}%`, top: `${10 + ((1 - editFeelYB) / 2) * 80}%`, transform: "translate(-50%,-50%)", width: "16px", height: "16px", borderRadius: "50%", background: accentB, border: "2px solid #fff", boxShadow: `0 0 10px ${accentB}80`, pointerEvents: "none" }} />
                  {/* Dot C */}
                  {hasC && <div style={{ position: "absolute", left: `${10 + ((editFeelXC + 1) / 2) * 80}%`, top: `${10 + ((1 - editFeelYC) / 2) * 80}%`, transform: "translate(-50%,-50%)", width: "16px", height: "16px", borderRadius: "50%", background: accentC, border: "2px solid #fff", boxShadow: `0 0 10px ${accentC}80`, pointerEvents: "none" }} />}
                </div>
                {/* Legend */}
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  {[{ label: distinguishName(carousel.paddleNameA ?? "", carousel.paddleNameB ?? ""), color: accentA }, { label: distinguishName(carousel.paddleNameB ?? "", carousel.paddleNameA ?? ""), color: accentB }, ...(hasC ? [{ label: distinguishName(carousel.paddleNameC ?? "C", carousel.paddleNameA ?? ""), color: accentC }] : [])].map(({ label, color }) => (
                    <div key={label} style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                      <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: color, flexShrink: 0 }} />
                      <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "9px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "80px" }}>{label}</span>
                    </div>
                  ))}
                </div>
                {/* Feel label text inputs */}
                <div className="flex flex-col gap-2">
                  {[
                    { label: `Label A (${carousel.paddleNameA})`, value: editFeelLabelA, set: setEditFeelLabelA },
                    { label: `Label B (${carousel.paddleNameB})`, value: editFeelLabelB, set: setEditFeelLabelB },
                    ...(hasC ? [{ label: `Label C (${carousel.paddleNameC ?? "C"})`, value: editFeelLabelC, set: setEditFeelLabelC }] : []),
                  ].map(({ label, value, set }) => (
                    <div key={label}>
                      <label className="text-[9px] font-bold uppercase tracking-widest block mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>{label}</label>
                      <input value={value} onChange={e => set(e.target.value)}
                        className="w-full rounded-lg px-3 py-2 text-xs bg-transparent outline-none"
                        style={{ border: "1px solid rgba(255,255,255,0.15)", color: "#fff" }} />
                    </div>
                  ))}
                </div>
                <button onClick={saveEdit} className="text-xs font-bold py-2 rounded-lg" style={{ background: PB_RED, color: "#fff" }}>Save</button>
              </div>
            );
          })()}
          {editing && currentSlide?.type === "comp-youtube" && (
            <div className="w-full flex flex-col gap-2 px-1">
              <input value={editYtHeadline} onChange={e => setEditYtHeadline(e.target.value)}
                placeholder="Headline" className="w-full rounded-lg px-3 py-2 text-xs font-bold bg-transparent outline-none"
                style={{ border: "1px solid rgba(255,255,255,0.15)", color: "#fff" }} />
              <textarea value={editYtSubtext} onChange={e => setEditYtSubtext(e.target.value)} rows={2}
                placeholder="Subtext" className="w-full rounded-lg px-3 py-2 text-xs bg-transparent outline-none resize-none"
                style={{ border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.7)" }} />
              <button onClick={saveEdit} className="text-xs font-bold py-2 rounded-lg" style={{ background: PB_RED, color: "#fff" }}>Save</button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ── Main slide preview wrapper ─────────────────────────────────────────────────
function SlidePreview({ slide, coverPhoto, titlePosition }: {
  slide: Slide;
  coverPhoto: string;
  titlePosition: "top" | "center" | "bottom";
}) {
  const [copied, setCopied] = useState(false);

  function copySlide() {
    let text = "";
    if (slide.type === "hook") {
      text = `${slide.title}\n\n${slide.subtitle}`;
    } else if (slide.type === "tip") {
      text = `${slide.number}. ${slide.title}\n\n${slide.body}${slide.stat ? `\n\nStat: ${slide.stat}` : ""}`;
    } else {
      text = `${slide.headline}\n\n${slide.subtext}\n\n${slide.badge}`;
    }
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="relative group flex-shrink-0">
      <div className="rounded-2xl overflow-hidden select-none" style={{ width: "270px", height: "337.5px", background: "#000" }}>
        {slide.type === "hook" && (
          <HookSlide slide={slide} coverPhoto={coverPhoto} titlePosition={titlePosition} />
        )}
        {slide.type === "tip" && <TipSlide slide={slide} />}
        {slide.type === "cta" && <CtaSlide slide={slide} />}
      </div>

      <button
        onClick={copySlide}
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg"
        style={{ background: "rgba(0,0,0,0.75)", border: "1px solid rgba(255,255,255,0.15)" }}
        title="Copy slide text"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-white" />}
      </button>

      <div className="mt-2 text-center">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-600">
          {slide.type === "hook"
            ? "Cover"
            : slide.type === "cta"
            ? "CTA"
            : `Tip ${(slide as Extract<Slide, { type: "tip" }>).number}`}
        </span>
      </div>
    </div>
  );
}

// ── Carousel card ──────────────────────────────────────────────────────────────
function CarouselCard({ carousel, index, loading, error, onUpdate, onDelete }: {
  carousel: Carousel | null;
  index: number;
  loading: boolean;
  error: string | null;
  onUpdate: (updated: Carousel) => void;
  onDelete: () => void;
}) {
  const [page, setPage] = useState(0);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editStat, setEditStat] = useState("");
  const [editInstruction, setEditInstruction] = useState("");
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);

  // Sync edit fields whenever the visible slide changes
  useEffect(() => {
    const s = carousel?.slides[page];
    if (!s) return;
    setEditing(false);
    setEditInstruction("");
    setRegenError(null);
    if (s.type === "hook") { setEditTitle(s.title); setEditSubtitle(s.subtitle); setEditBody(""); setEditStat(""); }
    else if (s.type === "tip") { setEditTitle(s.title); setEditBody(s.body); setEditStat(s.stat ?? ""); setEditSubtitle(""); }
  }, [page, carousel]);

  if (loading) {
    return (
      <div className="rounded-2xl border flex flex-col items-center justify-center gap-3 h-[520px]"
        style={{ background: "#0a0a0a", borderColor: "rgba(255,255,255,0.08)" }}>
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: "#defa32" }} />
        <p className="text-sm text-gray-500">Generating carousel {index + 1}…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border flex flex-col items-center justify-center gap-2 h-[520px] p-6 text-center"
        style={{ background: "#0a0a0a", borderColor: "rgba(239,68,68,0.3)" }}>
        <p className="text-sm font-semibold text-red-400">Failed to generate</p>
        <p className="text-xs text-gray-500">{error}</p>
      </div>
    );
  }

  if (!carousel) {
    return (
      <div className="rounded-2xl border border-dashed h-[520px] flex flex-col items-center justify-center gap-2 p-6 text-center"
        style={{ background: "#0a0a0a", borderColor: "rgba(255,255,255,0.12)" }}>
        <p className="text-sm font-semibold text-white/70">Carousel {index + 1}</p>
        <p className="text-xs text-gray-500">Nothing generated yet. Press Generate at the top to fill all five.</p>
      </div>
    );
  }

  const titlePosition = carousel.titlePosition ?? "bottom";
  const totalSlides = carousel.slides.length;

  function copyAll() {
    const lines = carousel!.slides.map((s, i) => {
      if (s.type === "hook") return `SLIDE 1 — COVER\n${s.title}\n${s.subtitle}`;
      if (s.type === "tip") return `SLIDE ${i + 1} — TIP ${s.number}\n${s.title}\n${s.body}${s.stat ? `\nStat: ${s.stat}` : ""}`;
      return `SLIDE ${i + 1} — CTA\n${s.headline}\n${s.subtext}\n${s.badge}`;
    });
    navigator.clipboard.writeText(lines.join("\n\n---\n\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function downloadImages() {
    if (!carousel || downloading) return;
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < carousel.slides.length; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;
        await Promise.all(
          Array.from(el.querySelectorAll("img")).map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((res) => {
                  img.addEventListener("load", () => res(), { once: true });
                  img.addEventListener("error", () => res(), { once: true });
                })
          )
        );
        const blob = await toBlob(el, { width: 270, height: 337.5, pixelRatio: 4, cacheBust: true });
        if (!blob) continue;
        const s = carousel.slides[i];
        const name =
          s.type === "hook"
            ? "01-cover"
            : s.type === "tip"
            ? `${String(i + 1).padStart(2, "0")}-tip-${s.number}`
            : `${String(i + 1).padStart(2, "0")}-cta`;
        zip.file(`${name}.png`, blob);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${carousel.topic.toLowerCase().replace(/\s+/g, "-")}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Image export failed:", err);
    } finally {
      setDownloading(false);
    }
  }

  function saveEdit() {
    if (!carousel) return;
    const slides = carousel.slides.map((s, i) => {
      if (i !== page) return s;
      if (s.type === "hook") return { ...s, title: editTitle, subtitle: editSubtitle };
      if (s.type === "tip") return { ...s, title: editTitle, body: editBody, stat: editStat || undefined };
      return s;
    });
    onUpdate({ ...carousel, slides });
    setEditing(false);
  }

  async function regenerateSlide() {
    if (!carousel || regenerating) return;
    setRegenerating(true);
    setRegenError(null);
    try {
      const res = await fetch("/api/admin/carousels/regenerate-slide", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topic: carousel.topic,
          currentSlide: carousel.slides[page],
          instruction: editInstruction,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      const slides = carousel.slides.map((s, i) => (i === page ? data.slide : s));
      onUpdate({ ...carousel, slides });
      setEditing(false);
    } catch (err) {
      setRegenError((err as Error).message);
    } finally {
      setRegenerating(false);
    }
  }

  const currentSlide = carousel.slides[page];
  if (!currentSlide) return null;

  return (
    <>
    {/* Off-screen slides — capture targets for PNG export */}
    <div aria-hidden style={{ position: "fixed", left: "-9999px", top: 0, pointerEvents: "none" }}>
      {carousel.slides.map((slide, i) => (
        <div
          key={`cap-${i}`}
          ref={(el) => { slideRefs.current[i] = el; }}
          style={{ width: "270px", height: "337.5px", overflow: "hidden" }}
        >
          {slide.type === "hook" && (
            <HookSlide slide={slide} coverPhoto={carousel.coverPhoto} titlePosition={titlePosition} />
          )}
          {slide.type === "tip" && <TipSlide slide={slide} />}
          {slide.type === "cta" && <CtaSlide slide={slide} />}
        </div>
      ))}
    </div>
    <div className="rounded-2xl overflow-hidden border flex flex-col" style={{ background: "#0a0a0a", borderColor: "rgba(255,255,255,0.08)" }}>
      {/* Header */}
      <div className="px-5 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{ background: "rgba(222,250,50,0.12)", color: "#defa32" }}>
              #{index + 1}
            </span>
            <h3 className="font-bold text-white text-sm">{carousel.topic}</h3>
            {carousel.isAIGenerated ? (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(165,180,252,0.15)", color: "#a5b4fc" }}>
                AI Photo
              </span>
            ) : carousel.aiAttempted ? (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" title={carousel.aiError} style={{ background: "rgba(251,146,60,0.15)", color: "#fb923c" }}>
                AI Failed → Real
              </span>
            ) : (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.35)" }}>
                Real Photo
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={downloadImages}
              disabled={downloading}
              className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
              style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.65)" }}
              title="Download slide images as ZIP"
            >
              {downloading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
              {downloading ? "Exporting…" : "Download"}
            </button>
            <button
              onClick={copyAll}
              className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
              style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.65)" }}
            >
              {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
              {copied ? "Copied!" : "Copy all"}
            </button>
            <button
              onClick={onDelete}
              className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg"
              style={{ background: "rgba(239,68,68,0.1)", color: "rgba(239,68,68,0.6)" }}
              title="Delete carousel"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
        <p className="text-xs text-gray-600">{totalSlides} slides · cover + {carousel.slides.filter(s => s.type === "tip").length} tips</p>
      </div>

      {/* Slide viewer */}
      <div className="flex flex-col items-center px-5 py-6 gap-4">
        <SlidePreview slide={currentSlide} coverPhoto={carousel.coverPhoto} titlePosition={titlePosition} />

        {/* Navigation */}
        <div className="flex items-center gap-3">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}
            className="p-1.5 rounded-lg disabled:opacity-20" style={{ background: "rgba(255,255,255,0.07)" }}>
            <ChevronLeft className="w-4 h-4 text-white" />
          </button>

          <div className="flex gap-1.5">
            {carousel.slides.map((_, i) => (
              <button key={i} onClick={() => setPage(i)} className="rounded-full transition-all"
                style={{ width: i === page ? "16px" : "6px", height: "6px", background: i === page ? "#defa32" : "rgba(255,255,255,0.18)" }} />
            ))}
          </div>

          <button onClick={() => setPage((p) => Math.min(totalSlides - 1, p + 1))} disabled={page === totalSlides - 1}
            className="p-1.5 rounded-lg disabled:opacity-20" style={{ background: "rgba(255,255,255,0.07)" }}>
            <ChevronRight className="w-4 h-4 text-white" />
          </button>
        </div>

        <p className="text-[11px] text-gray-700">{page + 1} / {totalSlides}</p>

        {/* Edit toggle button */}
        {currentSlide.type !== "cta" && (
          <button
            onClick={() => setEditing((e) => !e)}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
            style={{
              background: editing ? "rgba(222,250,50,0.12)" : "rgba(255,255,255,0.06)",
              color: editing ? "#defa32" : "rgba(255,255,255,0.35)",
              border: editing ? "1px solid rgba(222,250,50,0.3)" : "1px solid transparent",
            }}
          >
            {editing ? <X className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
            {editing ? "Cancel" : "Edit this slide"}
          </button>
        )}
      </div>

      {/* Edit panel */}
      {editing && currentSlide.type !== "cta" && (
        <div className="border-t px-5 py-5 flex flex-col gap-3" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          {currentSlide.type === "hook" && (
            <>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Title</label>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full text-sm font-bold rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Subtitle</label>
                <input
                  value={editSubtitle}
                  onChange={(e) => setEditSubtitle(e.target.value)}
                  className="w-full text-sm rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }}
                />
              </div>
            </>
          )}
          {currentSlide.type === "tip" && (
            <>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Title (ALL CAPS)</label>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value.toUpperCase())}
                  className="w-full text-sm font-bold rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Body</label>
                <textarea
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  rows={2}
                  className="w-full text-sm rounded-lg px-3 py-2 bg-transparent text-white outline-none resize-none"
                  style={{ border: "1px solid rgba(255,255,255,0.15)" }}
                />
              </div>
              {editStat && (
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>Stat</label>
                  <input
                    value={editStat}
                    onChange={(e) => setEditStat(e.target.value)}
                    className="w-full text-sm rounded-lg px-3 py-2 bg-transparent text-white outline-none"
                    style={{ border: "1px solid rgba(255,255,255,0.15)" }}
                  />
                </div>
              )}
            </>
          )}

          <button
            onClick={saveEdit}
            className="w-full text-sm font-bold py-2 rounded-lg"
            style={{ background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.8)" }}
          >
            Save changes
          </button>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.07)" }} />
            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.2)" }}>or regenerate with AI</span>
            <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.07)" }} />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.3)" }}>What needs to change?</label>
            <textarea
              value={editInstruction}
              onChange={(e) => setEditInstruction(e.target.value)}
              placeholder={`e.g. "Make this about kitchen footwork instead" or "The body text is too vague, be more specific"`}
              rows={3}
              className="w-full text-sm rounded-lg px-3 py-2 bg-transparent outline-none resize-none"
              style={{ border: "1px solid rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.7)" }}
            />
          </div>

          {regenError && (
            <p className="text-xs text-red-400">{regenError}</p>
          )}

          <button
            onClick={regenerateSlide}
            disabled={regenerating || !editInstruction.trim()}
            className="w-full flex items-center justify-center gap-2 text-sm font-bold py-2.5 rounded-lg disabled:opacity-40"
            style={{ background: "#defa32", color: "#000" }}
          >
            {regenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {regenerating ? "Regenerating slide…" : "Regenerate with AI"}
          </button>
        </div>
      )}
    </div>
    </>
  );
}

// ── Download all as text ───────────────────────────────────────────────────────
function downloadAll(carousels: (Carousel | null)[]) {
  const lines: string[] = [];
  for (const c of carousels) {
    if (!c) continue;
    lines.push(`══════════════════════════════════════`);
    lines.push(`CAROUSEL: ${c.topic.toUpperCase()}`);
    lines.push(`══════════════════════════════════════\n`);
    for (let i = 0; i < c.slides.length; i++) {
      const s = c.slides[i];
      lines.push(`── SLIDE ${i + 1} ──────────────────`);
      if (s.type === "hook") {
        lines.push(`[COVER]\nTitle: ${s.title}\nSubtitle: ${s.subtitle}`);
      } else if (s.type === "tip") {
        lines.push(`[TIP ${s.number}]\n${s.title}\n${s.body}${s.stat ? `\nStat: ${s.stat}` : ""}`);
      } else {
        lines.push(`[CTA]\n${s.headline}\n${s.subtext}\n${s.badge}`);
      }
      lines.push("");
    }
    lines.push("\n");
  }
  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pickleball-carousels-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Page ──────────────────────────────────────────────────────────────────────
type SlotState = { carousel: Carousel | null; loading: boolean; error: string | null };

export default function CarouselGeneratorPage() {
  const [slots, setSlots] = useState<SlotState[]>(
    Array.from({ length: 5 }, () => ({ carousel: null, loading: false, error: null }))
  );
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [mode, setMode] = useState<"drills" | "paddles">("drills");
  const [paddleUrl, setPaddleUrl] = useState("");
  const [paddleTranscript, setPaddleTranscript] = useState("");
  const [paddleIncludeDiscount, setPaddleIncludeDiscount] = useState(false);
  const [paddleLoading, setPaddleLoading] = useState(false);
  const [paddleError, setPaddleError] = useState<string | null>(null);
  const [paddleCarousels, setPaddleCarousels] = useState<PaddleCarousel[]>([]);
  const [paddleComparisonMode, setPaddleComparisonMode] = useState(false);
  const [paddleUrlB, setPaddleUrlB] = useState("");
  const [paddleUrlC, setPaddleUrlC] = useState("");
  const [compTranscriptB, setCompTranscriptB] = useState("");
  const [compTranscriptC, setCompTranscriptC] = useState("");
  const [comparisonCarousels, setComparisonCarousels] = useState<ComparisonCarousel[]>([]);
  const [customImages, setCustomImages] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isBgRemoving, setIsBgRemoving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const data = JSON.parse(cached) as { carousels: (Carousel | null)[]; generatedAt: string };
        // A failed generation used to be saved as five empty slots, which then showed as
        // blank cards on every visit. Ignore (and clear) a saved set with nothing in it.
        if (data.carousels.some((c) => c)) {
          setSlots(data.carousels.map((c) => ({ carousel: c, loading: false, error: null })));
          setGeneratedAt(data.generatedAt);
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {}
    try {
      // Add the December top 10 once per browser. After that it behaves like any other
      // saved carousel: edits stick, and deleting it is permanent.
      if (!localStorage.getItem(TOP10_SEED_KEY)) {
        const saved = JSON.parse(localStorage.getItem(PADDLE_STORAGE_KEY) ?? "[]") as PaddleCarousel[];
        localStorage.setItem(PADDLE_STORAGE_KEY, JSON.stringify([buildTop10December2026(), ...saved]));
        localStorage.setItem(TOP10_SEED_KEY, "1");
      }
      const cached = localStorage.getItem(PADDLE_STORAGE_KEY);
      if (cached) {
        const CHANNEL_URL = "https://www.youtube.com/@PlaybookPaddles";
        const list = JSON.parse(cached) as PaddleCarousel[];
        const patched = list.map(c => {
          const paddle = paddleData.find(p => p.name === c.paddleName && p.brand === c.brand);
          // Strip old drills-cta slides (only belong in drills carousels)
          let slides = c.slides.filter(s => s.type !== "paddle-drills-cta");
          // Upgrade channel-fallback youtubeUrl if paddle now has a real reviewUrl
          if (paddle?.reviewUrl) {
            slides = slides.map(s =>
              s.type === "paddle-youtube" && (s as Extract<PaddleSlide, { type: "paddle-youtube" }>).youtubeUrl === CHANNEL_URL
                ? { ...s, youtubeUrl: paddle.reviewUrl! }
                : s
            );
          }
          const youtubeUrl = paddle?.reviewUrl ?? c.youtubeUrl;
          return { ...c, slides, youtubeUrl };
        });
        setPaddleCarousels(patched);
        try { localStorage.setItem(PADDLE_STORAGE_KEY, JSON.stringify(patched)); } catch {}
      }
    } catch {}
    try {
      const cached = localStorage.getItem(COMPARISON_STORAGE_KEY);
      if (cached) {
        setComparisonCarousels(JSON.parse(cached) as ComparisonCarousel[]);
      }
    } catch {}
  }, []);

  async function handleDropFiles(files: FileList) {
    const imageFiles = Array.from(files).filter(f => f.type.startsWith("image/"));
    if (!imageFiles.length) return;

    // Sample edge pixels to detect a plain white background.
    // Checks all four corners + midpoints of each edge (20 points total).
    // Returns true if 90%+ of sampled pixels are near-white (R,G,B all ≥ 230).
    const hasWhiteBackground = (file: File) => new Promise<boolean>((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const SIZE = 120;
        const canvas = document.createElement("canvas");
        canvas.width = SIZE; canvas.height = SIZE;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, SIZE, SIZE);
        URL.revokeObjectURL(url);
        const W = SIZE - 1, H = SIZE - 1, MX = Math.floor(W / 2), MY = Math.floor(H / 2);
        const points = [
          [0,0],[W,0],[0,H],[W,H],       // corners
          [MX,0],[MX,H],[0,MY],[W,MY],   // edge midpoints
          [2,2],[W-2,2],[2,H-2],[W-2,H-2], // inner corners
          [MX,2],[MX,H-2],[2,MY],[W-2,MY], // inner edge midpoints
        ];
        let whiteCount = 0;
        for (const [x, y] of points) {
          const d = ctx.getImageData(x, y, 1, 1).data;
          if (d[0] >= 230 && d[1] >= 230 && d[2] >= 230) whiteCount++;
        }
        resolve(whiteCount / points.length >= 0.9);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(false); };
      img.src = url;
    });

    const resizeBlobToDataUrl = (blob: Blob, transparent: boolean) => new Promise<string>((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        // WebP with alpha is ~4–5× smaller than PNG — keeps 6 images well under 4MB.
        // Fall back to PNG if the browser doesn't support WebP toDataURL (rare).
        const MAX = transparent ? 500 : 900;
        let w = img.naturalWidth, h = img.naturalHeight;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
          else { w = Math.round(w * MAX / h); h = MAX; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        if (transparent) {
          const webp = canvas.toDataURL("image/webp", 0.82);
          resolve(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png"));
        } else {
          resolve(canvas.toDataURL("image/jpeg", 0.80));
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(""); };
      img.src = url;
    });

    const needsBgRemoval = await Promise.all(imageFiles.map(hasWhiteBackground));
    const anyNeedsBgRemoval = needsBgRemoval.some(Boolean);

    setIsBgRemoving(anyNeedsBgRemoval);
    try {
      const removeBg = anyNeedsBgRemoval
        ? (await import("@imgly/background-removal")).removeBackground
        : null;

      const processed = await Promise.all(
        imageFiles.map(async (file, i) => {
          try {
            if (needsBgRemoval[i] && removeBg) {
              const blob = await removeBg(file);
              return resizeBlobToDataUrl(blob, true);
            }
            return resizeBlobToDataUrl(file, false);
          } catch {
            return resizeBlobToDataUrl(file, false);
          }
        })
      );

      setCustomImages(prev => [...prev, ...processed.filter(Boolean)].slice(0, 8));
    } finally {
      setIsBgRemoving(false);
    }
  }

  const generate = useCallback(async () => {
    setSlots(Array.from({ length: 5 }, () => ({ carousel: null, loading: true, error: null })));
    const now = new Date().toISOString();
    setGeneratedAt(now);

    // New seed every generation → different 5 topics from the 14-topic pool each time
    const batchSeed = Math.floor(Math.random() * 1_000_000);

    // What earlier batches covered (newest first), so the generator rotates through every topic
    // and avoids repeating angles and titles.
    let history: { topics: string[]; titles: string[] } = { topics: [], titles: [] };
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) history = { topics: [], titles: [], ...JSON.parse(raw) };
    } catch {}

    const results = await Promise.allSettled(
      [0, 1, 2, 3, 4].map(async (i) => {
        const res = await fetch("/api/admin/carousels/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ slot: i, batchSeed, recentTopics: history.topics, recentTitles: history.titles }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          throw new Error(err.error ?? `HTTP ${res.status}`);
        }
        const data = await res.json();
        return data.carousel as Carousel;
      })
    );

    const finalSlots: SlotState[] = results.map((r) =>
      r.status === "fulfilled"
        ? { carousel: r.value, loading: false, error: null }
        : { carousel: null, loading: false, error: (r.reason as Error).message }
    );

    setSlots(finalSlots);

    // Only save when something was actually generated, so a failed run can't wipe the
    // last good set with empty slots.
    if (!finalSlots.some((s) => s.carousel)) return;
    try {
      const made = finalSlots.map((s) => s.carousel).filter((c): c is Carousel => !!c);
      const hookTitle = (c: Carousel) => {
        const h = c.slides.find((x) => x.type === "hook");
        return h && h.type === "hook" ? h.title : "";
      };
      localStorage.setItem(HISTORY_KEY, JSON.stringify({
        topics: [...made.map((c) => c.topic), ...history.topics].slice(0, 40),
        titles: [...made.map(hookTitle).filter(Boolean), ...history.titles].slice(0, 30),
      }));
    } catch {}
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        carousels: finalSlots.map((s) => s.carousel),
        generatedAt: now,
      }));
    } catch {}
  }, []);

  const generatePaddle = useCallback(async () => {
    if (!paddleUrl.trim() || paddleLoading) return;
    setPaddleLoading(true);
    setPaddleError(null);
    try {
      const res = await fetch("/api/admin/carousels/generate-paddle", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paddleUrl: paddleUrl.trim(), transcript: paddleTranscript.trim() || undefined, includeDiscount: paddleIncludeDiscount, ...(customImages.length > 0 ? { customImages } : {}) }),
      });
      const data = await res.json().catch(() => {
        if (res.status === 413) throw new Error("Request too large — try fewer or smaller images");
        throw new Error(`Server error (HTTP ${res.status})`);
      });
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      const base = data.carousel as PaddleCarousel;
      // Extract palette from first paddle image (non-blocking — falls back to blue default)
      const palette = base.allImages[0]
        ? await extractPaddleColors(base.allImages[0]).catch(() => null)
        : null;
      const carousel: PaddleCarousel = { ...base, palette: palette ?? undefined };
      const updated = [carousel, ...paddleCarousels].slice(0, 10);
      setPaddleCarousels(updated);
      setPaddleUrl("");
      setPaddleTranscript("");
      setCustomImages([]);
      try { localStorage.setItem(PADDLE_STORAGE_KEY, JSON.stringify(updated)); } catch {}
    } catch (err) {
      setPaddleError((err as Error).message);
    } finally {
      setPaddleLoading(false);
    }
  }, [paddleUrl, paddleTranscript, paddleIncludeDiscount, paddleLoading, paddleCarousels, customImages]);

  const generateComparison = useCallback(async () => {
    if (!paddleUrl.trim() || !paddleUrlB.trim() || paddleLoading) return;
    setPaddleLoading(true);
    setPaddleError(null);
    try {
      const res = await fetch("/api/admin/carousels/generate-comparison", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          paddleUrlA: paddleUrl.trim(),
          paddleUrlB: paddleUrlB.trim(),
          ...(paddleUrlC.trim() ? { paddleUrlC: paddleUrlC.trim() } : {}),
          transcript: paddleTranscript.trim() || undefined,
          transcriptB: compTranscriptB.trim() || undefined,
          ...(compTranscriptC.trim() ? { transcriptC: compTranscriptC.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      const base = data.carousel as ComparisonCarousel;
      // Extract palette from first image of each paddle
      const [paletteA, paletteB, paletteC] = await Promise.all([
        base.allImagesA[0] ? extractPaddleColors(base.allImagesA[0]).catch(() => null) : Promise.resolve(null),
        base.allImagesB[0] ? extractPaddleColors(base.allImagesB[0]).catch(() => null) : Promise.resolve(null),
        base.allImagesC?.[0] ? extractPaddleColors(base.allImagesC[0]).catch(() => null) : Promise.resolve(null),
      ]);
      const carousel: ComparisonCarousel = { ...base, paletteA: paletteA ?? undefined, paletteB: paletteB ?? undefined, paletteC: paletteC ?? undefined };
      const updated = [carousel, ...comparisonCarousels].slice(0, 10);
      setComparisonCarousels(updated);
      setPaddleUrl("");
      setPaddleUrlB("");
      setPaddleUrlC("");
      setPaddleTranscript("");
      setCompTranscriptB("");
      setCompTranscriptC("");
      setPaddleComparisonMode(false);
      try { localStorage.setItem(COMPARISON_STORAGE_KEY, JSON.stringify(updated)); } catch {}
    } catch (err) {
      setPaddleError((err as Error).message);
    } finally {
      setPaddleLoading(false);
    }
  }, [paddleUrl, paddleUrlB, paddleUrlC, paddleTranscript, compTranscriptB, compTranscriptC, paddleLoading, comparisonCarousels]);

  const anyLoading = slots.some((s) => s.loading);
  const hasResults = slots.some((s) => s.carousel !== null);
  const generatedDate = generatedAt
    ? new Date(generatedAt).toLocaleDateString("en-US", {
        weekday: "short", month: "short", day: "numeric",
        hour: "numeric", minute: "2-digit",
      })
    : null;

  return (
    <main className="min-h-screen bg-black text-white px-8 py-10">
      <AdminNav />

      {/* Mode toggle */}
      <div className="flex gap-1 mb-8 p-1 rounded-xl w-fit" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <button
          onClick={() => setMode("drills")}
          className="px-5 py-2 rounded-lg text-sm font-bold transition-all"
          style={mode === "drills" ? { background: "#defa32", color: "#000" } : { color: "rgba(255,255,255,0.4)" }}
        >
          Drills App
        </button>
        <button
          onClick={() => setMode("paddles")}
          className="px-5 py-2 rounded-lg text-sm font-bold transition-all"
          style={mode === "paddles" ? { background: PB_RED, color: "#fff" } : { color: "rgba(255,255,255,0.4)" }}
        >
          Paddle Reviews
        </button>
      </div>

      {/* ── DRILLS MODE ── */}
      {mode === "drills" && (
        <>
          <div className="max-w-6xl mb-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight mb-2">Carousel Generator</h1>
                <p className="text-sm max-w-xl" style={{ color: "rgba(255,255,255,0.4)" }}>
                  5 carousels — photo cover · 3 graphic tip layouts · stat callouts · iPhone CTA.
                  Black / white / <span style={{ color: "#defa32" }}>#defa32</span>.
                </p>
                {generatedDate && (
                  <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.22)" }}>
                    Last generated: {generatedDate}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                {hasResults && (
                  <button
                    onClick={() => downloadAll(slots.map((s) => s.carousel))}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm"
                    style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.1)" }}
                  >
                    <Download className="w-4 h-4" />
                    Download all
                  </button>
                )}
                <button
                  onClick={generate}
                  disabled={anyLoading}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: "#defa32", color: "#000" }}
                >
                  {anyLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {anyLoading ? "Generating…" : hasResults ? "Regenerate" : "Generate 5 Carousels"}
                </button>
              </div>
            </div>
          </div>

          <div className="max-w-6xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {slots.map((slot, i) => (
              <CarouselCard
                key={i}
                carousel={slot.carousel}
                index={i}
                loading={slot.loading}
                error={slot.error}
                onUpdate={(updated) => {
                  const newSlots = slots.map((s, si) =>
                    si === i ? { ...s, carousel: updated } : s
                  );
                  setSlots(newSlots);
                  try {
                    const cached = localStorage.getItem(STORAGE_KEY);
                    if (cached) {
                      const data = JSON.parse(cached);
                      data.carousels[i] = updated;
                      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
                    }
                  } catch {}
                }}
                onDelete={() => {
                  const newSlots = slots.map((s, si) =>
                    si === i ? { carousel: null, loading: false, error: null } : s
                  );
                  setSlots(newSlots);
                  try {
                    const cached = localStorage.getItem(STORAGE_KEY);
                    if (cached) {
                      const data = JSON.parse(cached);
                      data.carousels[i] = null;
                      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
                    }
                  } catch {}
                }}
              />
            ))}
          </div>

          {hasResults && (
            <div className="max-w-6xl mt-8 rounded-xl px-5 py-4 text-sm"
              style={{ background: "#0a0a0a", border: "1px solid rgba(255,255,255,0.06)" }}>
              <p style={{ color: "rgba(255,255,255,0.4)" }}>
                <span className="font-semibold text-white">Tip layouts rotate:</span>{" "}
                tips 1/4/7/10 → big number · tips 2/5/8 → circle badge · tips 3/6/9 → sidebar accent.
                When Claude returns a stat (e.g. &quot;7 FT&quot;), that slide shows the stat large instead.
                Copy text per slide or use &quot;Copy all&quot; to grab the full carousel for Canva.
              </p>
            </div>
          )}
        </>
      )}

      {/* ── PADDLE MODE ── */}
      {mode === "paddles" && (
        <>
          <div className="max-w-6xl mb-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight mb-2">Paddle Review Carousels</h1>
                <p className="text-sm max-w-xl" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Paste the paddle&apos;s product page URL — brand site, review page, anywhere with images.
                  Automatically pulls photos, specs, and YouTube review if linked.
                </p>
              </div>
            </div>
          </div>

          {/* URL + Transcript inputs */}
          <div className="max-w-2xl mb-8 flex flex-col gap-3">
            {/* Row 1: Paddle URL */}
            <div className="flex gap-3">
              <input
                value={paddleUrl}
                onChange={(e) => setPaddleUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") (paddleComparisonMode ? generateComparison : generatePaddle)(); }}
                placeholder="https://playbookpaddles.com/paddles/joola-hyperion..."
                className="flex-1 rounded-xl px-4 py-3 text-sm bg-transparent text-white outline-none"
                style={{ border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.03)" }}
              />
              <button
                onClick={paddleComparisonMode ? generateComparison : generatePaddle}
                disabled={paddleLoading || !paddleUrl.trim() || (paddleComparisonMode && !paddleUrlB.trim())}
                className="flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm disabled:opacity-50 flex-shrink-0"
                style={{ background: PB_RED, color: "#fff" }}
              >
                {paddleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {paddleLoading ? "Generating…" : "Generate"}
              </button>
            </div>
            {/* Custom image drop zone — single paddle only */}
            {!paddleComparisonMode && (
              <div>
                <div
                  onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files.length) handleDropFiles(e.dataTransfer.files);
                  }}
                  onClick={() => { if (!isBgRemoving) fileInputRef.current?.click(); }}
                  style={{
                    border: `1.5px dashed ${isBgRemoving ? PB_RED : isDragging ? PB_RED : "rgba(255,255,255,0.14)"}`,
                    borderRadius: "12px",
                    padding: "13px 16px",
                    textAlign: "center",
                    cursor: isBgRemoving ? "wait" : "pointer",
                    background: isBgRemoving ? `${PB_RED}0d` : isDragging ? `${PB_RED}0d` : "rgba(255,255,255,0.015)",
                    transition: "border-color 0.15s, background 0.15s",
                  }}
                >
                  <p style={{ color: isBgRemoving ? PB_RED : isDragging ? PB_RED : "rgba(255,255,255,0.28)", fontSize: "12px", fontWeight: 600, margin: 0 }}>
                    {isBgRemoving ? "Removing backgrounds…" : customImages.length > 0 ? `${customImages.length} image${customImages.length > 1 ? "s" : ""} ready` : "Drop paddle photos here"}
                  </p>
                  <p style={{ color: "rgba(255,255,255,0.16)", fontSize: "10px", marginTop: "2px" }}>
                    {isBgRemoving ? "AI is processing your images, this takes a few seconds" : customImages.length > 0 ? "Drop more or click to browse — overrides scraped images" : "or click to browse — backgrounds removed automatically (up to 8)"}
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => { if (e.target.files?.length) handleDropFiles(e.target.files); e.target.value = ""; }}
                />
                {customImages.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px", alignItems: "center" }}>
                    {customImages.map((src, i) => (
                      <div key={i} style={{ position: "relative", flexShrink: 0 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" style={{ width: "48px", height: "48px", objectFit: "cover", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.12)", display: "block" }} />
                        <button
                          onClick={() => setCustomImages(prev => prev.filter((_, j) => j !== i))}
                          style={{ position: "absolute", top: "-4px", right: "-4px", width: "15px", height: "15px", borderRadius: "50%", background: "#ef4444", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
                        >
                          <X style={{ width: "8px", height: "8px", color: "#fff" }} />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => setCustomImages([])}
                      style={{ fontSize: "9px", fontWeight: 700, color: "rgba(255,255,255,0.28)", background: "none", border: "none", cursor: "pointer", textTransform: "uppercase", letterSpacing: "0.08em", marginLeft: "2px" }}
                    >
                      Clear all
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Comparison mode toggle */}
            <button
              onClick={() => setPaddleComparisonMode(v => !v)}
              className="flex items-center gap-2 w-fit text-xs font-semibold transition-colors"
              style={{ color: paddleComparisonMode ? PB_RED : "rgba(255,255,255,0.35)" }}
            >
              <div style={{
                width: "16px", height: "16px", borderRadius: "4px", flexShrink: 0,
                background: paddleComparisonMode ? PB_RED : "transparent",
                border: `1.5px solid ${paddleComparisonMode ? PB_RED : "rgba(255,255,255,0.25)"}`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                {paddleComparisonMode && <span style={{ color: "#fff", fontSize: "10px", lineHeight: 1 }}>✓</span>}
              </div>
              Comparison generation
            </button>
            {paddleComparisonMode && (
              <input
                value={paddleUrlB}
                onChange={(e) => setPaddleUrlB(e.target.value)}
                placeholder="Second paddle URL — https://playbookpaddles.com/paddles/..."
                className="w-full rounded-xl px-4 py-3 text-sm bg-transparent text-white outline-none"
                style={{ border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.03)" }}
              />
            )}
            {paddleComparisonMode && (
              <input
                value={paddleUrlC}
                onChange={(e) => setPaddleUrlC(e.target.value)}
                placeholder="Third paddle URL (optional) — https://playbookpaddles.com/paddles/..."
                className="w-full rounded-xl px-4 py-3 text-sm bg-transparent text-white outline-none"
                style={{ border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.02)", color: "rgba(255,255,255,0.7)" }}
              />
            )}
            {/* Row 2: Transcript */}
            <div className="relative">
              <textarea
                value={paddleTranscript}
                onChange={(e) => setPaddleTranscript(e.target.value)}
                placeholder={paddleComparisonMode ? "Transcript 1 — paste your comparison review transcript here" : "Paste YouTube transcript here (optional but recommended — Claude will use your actual words)"}
                rows={4}
                className="w-full rounded-xl px-4 py-3 text-sm bg-transparent outline-none resize-y"
                style={{ border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.7)", lineHeight: 1.6 }}
              />
              {paddleTranscript.trim() && (
                <p className="mt-1 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                  {paddleTranscript.trim().split(/\s+/).length} words
                </p>
              )}
            </div>
            {paddleComparisonMode && (
              <div className="relative">
                <textarea
                  value={compTranscriptB}
                  onChange={(e) => setCompTranscriptB(e.target.value)}
                  placeholder="Transcript 2 — optional second transcript (e.g. individual paddle review)"
                  rows={3}
                  className="w-full rounded-xl px-4 py-3 text-sm bg-transparent outline-none resize-y"
                  style={{ border: "1px solid rgba(255,255,255,0.09)", background: "rgba(255,255,255,0.02)", color: "rgba(255,255,255,0.6)", lineHeight: 1.6 }}
                />
                {compTranscriptB.trim() && (
                  <p className="mt-1 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {compTranscriptB.trim().split(/\s+/).length} words
                  </p>
                )}
              </div>
            )}
            {paddleComparisonMode && paddleUrlC.trim() && (
              <div className="relative">
                <textarea
                  value={compTranscriptC}
                  onChange={(e) => setCompTranscriptC(e.target.value)}
                  placeholder="Transcript 3 — optional transcript for third paddle"
                  rows={3}
                  className="w-full rounded-xl px-4 py-3 text-sm bg-transparent outline-none resize-y"
                  style={{ border: "1px solid rgba(255,255,255,0.09)", background: "rgba(255,255,255,0.02)", color: "rgba(255,255,255,0.6)", lineHeight: 1.6 }}
                />
                {compTranscriptC.trim() && (
                  <p className="mt-1 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {compTranscriptC.trim().split(/\s+/).length} words
                  </p>
                )}
              </div>
            )}
            {/* Row 3: Discount toggle */}
            <button
              onClick={() => setPaddleIncludeDiscount(v => !v)}
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl w-fit transition-all"
              style={{
                background: paddleIncludeDiscount ? "rgba(91,139,255,0.12)" : "rgba(255,255,255,0.04)",
                border: paddleIncludeDiscount ? "1px solid rgba(91,139,255,0.4)" : "1px solid rgba(255,255,255,0.1)",
              }}
            >
              {/* Toggle pill */}
              <div style={{ width: "34px", height: "18px", borderRadius: "9px", background: paddleIncludeDiscount ? PB_RED : "rgba(255,255,255,0.15)", position: "relative", flexShrink: 0, transition: "background 0.15s" }}>
                <div style={{ position: "absolute", top: "3px", left: paddleIncludeDiscount ? "19px" : "3px", width: "12px", height: "12px", borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
              </div>
              <span className="text-sm font-semibold" style={{ color: paddleIncludeDiscount ? "#fff" : "rgba(255,255,255,0.4)" }}>
                Include discount slide
              </span>
              {paddleIncludeDiscount && (
                <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ background: "rgba(91,139,255,0.18)", color: PB_RED }}>
                  code PLAYBOOK
                </span>
              )}
            </button>

            {paddleError && (
              <p className="text-sm text-red-400">{paddleError}</p>
            )}
            {paddleLoading && (
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>Generating slides…</p>
            )}
          </div>

          {/* Generated paddle carousels */}
          {paddleCarousels.length > 0 && (
            <div className="max-w-6xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paddleCarousels.map((pc) => (
                <PaddleCarouselCard
                  key={pc.id}
                  carousel={pc}
                  onUpdate={(updated) => {
                    const newList = paddleCarousels.map((c) => c.id === updated.id ? updated : c);
                    setPaddleCarousels(newList);
                    try { localStorage.setItem(PADDLE_STORAGE_KEY, JSON.stringify(newList)); } catch {}
                  }}
                  onDelete={() => {
                    const newList = paddleCarousels.filter((c) => c.id !== pc.id);
                    setPaddleCarousels(newList);
                    try { localStorage.setItem(PADDLE_STORAGE_KEY, JSON.stringify(newList)); } catch {}
                  }}
                />
              ))}
            </div>
          )}

          {comparisonCarousels.length > 0 && (
            <div className="max-w-6xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
              {comparisonCarousels.map((cc) => (
                <ComparisonCarouselCard
                  key={cc.id}
                  carousel={cc}
                  onUpdate={(updated) => {
                    const newList = comparisonCarousels.map((c) => c.id === updated.id ? updated : c);
                    setComparisonCarousels(newList);
                    try { localStorage.setItem(COMPARISON_STORAGE_KEY, JSON.stringify(newList)); } catch {}
                  }}
                  onDelete={() => {
                    const newList = comparisonCarousels.filter((c) => c.id !== cc.id);
                    setComparisonCarousels(newList);
                    try { localStorage.setItem(COMPARISON_STORAGE_KEY, JSON.stringify(newList)); } catch {}
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
