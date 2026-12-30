// ─────────────────────────────────────────────────────────────────────────────
//  TrendingCard — premium dark-glass card for /trending and /specs
//
//  Layout (IG 4:5 and YT 16:9):
//    - Paddle image: centered, large, focal point of the card
//    - Bottom glass panel: name + numeric stats + code
//
//  Variants:
//    rank > 0       → gold/silver/bronze/blue rank badge
//    rank === 0     → no badge (used on /specs)
//    totalCards > 0 → dot indicators at the bottom
//    forExport      → hardcoded dark skin for PNG capture via html-to-image
// ─────────────────────────────────────────────────────────────────────────────

import { Paddle } from "@/types";
import { siteConfig } from "@/config/site";

export type CardFormat = "ig" | "yt";
export type FormatSpec = { width: number; height: number; aspect: string };
export const FORMAT_SPECS: Record<CardFormat, FormatSpec> = {
  ig: { width: 600,  height: 750, aspect: "4 / 5"  },
  yt: { width: 1067, height: 600, aspect: "16 / 9" },
};
export const EXPORT_PIXEL_RATIO = 1.8;
export const EXPORT_WIDTH  = FORMAT_SPECS.ig.width;
export const EXPORT_HEIGHT = FORMAT_SPECS.ig.height;

export function getCode(brand: string, discountLink?: string): string {
  if (brand === "Selkirk" || brand === "SLK") {
    if (discountLink?.includes("lockerroompickleball.com")) return siteConfig.discountCode;
    return "INF-PLAYBOOK";
  }
  return siteConfig.discountCode;
}

export const RANGES = {
  weight:       { min: 7.2, max: 9.2,  unit: "oz", zones: ["Featherweight", "Light", "Average", "Mid-Heavy", "Heavy"]    as const, thresholds: [7.4, 7.81, 8.2, 8.41] as const },
  swingWeight:  { min: 95,  max: 125,  unit: "",   zones: ["Head-Light", "Average", "Head-Heavy"]                         as const, thresholds: [111, 118]               as const },
  twistWeight:  { min: 4.5, max: 7.5,  unit: "",   zones: ["Poor", "Fair", "Good", "Forgiving", "Elite"]                 as const, thresholds: [5.0, 5.5, 5.9, 7.0]    as const },
  balancePoint: { min: 22,  max: 26,   unit: "cm", zones: ["Head-Light", "Neutral", "Head-Heavy"]                        as const },
};

export const PADDLE_HEIGHT_CM_REF = 41.0;

function normalize(value: number, min: number, max: number): number {
  if (max === min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

function getZoneLabel(
  value: number,
  min: number,
  max: number,
  zones: readonly string[],
  thresholds?: readonly number[],
): string {
  if (!zones.length) return "";
  if (thresholds && thresholds.length > 0) {
    const idx = thresholds.findIndex((t) => value < t);
    return zones[idx === -1 ? thresholds.length : idx] ?? "";
  }
  const pct = normalize(value, min, max) * 100;
  return zones[Math.min(zones.length - 1, Math.floor((pct / 100) * zones.length))] ?? "";
}

// ── Numeric stat cell ─────────────────────────────────────────────────────────
function NumStat({
  label, value, zone, divider = false, forExport,
}: {
  label: string; value: string; zone?: string; divider?: boolean; forExport: boolean;
}) {
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
      {divider && (
        <span style={{
          position: "absolute", left: 0, top: "12%", bottom: "12%", width: "1px",
          background: forExport ? "rgba(255,255,255,0.08)" : "rgba(128,128,128,0.18)",
        }} />
      )}
      <span style={{
        fontSize: forExport ? "23px" : "clamp(13px, 3.4vw, 21px)",
        fontWeight: 900,
        fontFamily: "ui-monospace, SFMono-Regular, monospace",
        letterSpacing: "0.01em",
        lineHeight: 1,
        color: "rgba(255,255,255,0.95)",
      }}>
        {value}
      </span>
      <span style={{
        fontSize: forExport ? "7.5px" : "clamp(7px, 1.1vw, 8.5px)",
        fontWeight: 800,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: "var(--sk-a, #5a9df9)",
        marginTop: "3px",
        whiteSpace: "nowrap",
      }}>
        {label}
      </span>
      {zone && (
        <span style={{
          fontSize: "7px",
          fontWeight: 600,
          color: "rgba(255,255,255,0.35)",
          marginTop: "2px",
          textAlign: "center",
          whiteSpace: "nowrap",
        }}>
          {zone}
        </span>
      )}
    </div>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────
export default function TrendingCard({
  paddle, rank, code, totalCards,
  bareBackground = false,
  format = "ig",
  forExport = false,
}: {
  paddle: Paddle; rank: number; code: string; totalCards: number;
  bareBackground?: boolean;
  format?: CardFormat;
  forExport?: boolean;
}) {
  const hasRealDiscount   = !!paddle.discountLink?.trim() && !!paddle.amountOff && paddle.amountOff !== "$0" && paddle.amountOff !== "";
  const isSelkirk         = paddle.brand === "Selkirk" || paddle.brand === "SLK";
  const isSelkirkGiftCard = isSelkirk && !hasRealDiscount && !!paddle.discountLink?.trim() && !paddle.discountLink.includes("lockerroompickleball.com");
  const showCodeChip      = hasRealDiscount || isSelkirkGiftCard;
  const weightNum         = parseFloat(paddle.weight) || 0;

  const playLabel = paddle.playStyle
    ? paddle.playStyle === "all-court" ? "All-Court" : paddle.playStyle.charAt(0).toUpperCase() + paddle.playStyle.slice(1)
    : paddle.shape;
  const playColors = {
    power:       { dot: "#f87171", text: "rgba(248,113,113,0.95)" },
    control:     { dot: "var(--sk-a, #4ade80)", text: "rgba(var(--sk-a-rgb, 74,222,128), calc(0.95 * var(--sk-k, 1)))" },
    "all-court": { dot: "var(--sk-a, #fff800)", text: "rgba(var(--sk-a-rgb, 255,248,0), calc(0.95 * var(--sk-k, 1)))"  },
    spin:        { dot: "var(--sk-a, #fb923c)", text: "rgba(var(--sk-a-rgb, 251,146,60), calc(0.95 * var(--sk-k, 1)))" },
  } as const;
  const pc = playColors[paddle.playStyle as keyof typeof playColors] ?? { dot: "var(--sk-a, #5a9df9)", text: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.95 * var(--sk-k, 1)))" };

  const rankStyles = {
    gold:   { bg: "linear-gradient(135deg, #f4d28a 0%, #d4a35a 100%)", border: "rgba(244,210,138,0.75)", shadow: "0 8px 24px rgba(212,163,90,0.40), inset 0 1px 0 rgba(255,255,255,0.45)", num: "#1a0f00" },
    silver: { bg: "linear-gradient(135deg, #e5e7eb 0%, #94a3b8 100%)", border: "rgba(229,231,235,0.75)", shadow: "0 8px 24px rgba(148,163,184,0.38), inset 0 1px 0 rgba(255,255,255,0.50)", num: "var(--sk-ink, #0f172a)" },
    bronze: { bg: "linear-gradient(135deg, #d97a3a 0%, #92451c 100%)", border: "rgba(217,122,58,0.80)",  shadow: "0 8px 24px rgba(146,69,28,0.40), inset 0 1px 0 rgba(255,255,255,0.30)",  num: "#1a0a05" },
    teal:   { bg: "linear-gradient(135deg, rgba(var(--sk-a-rgb, 90,157,249), calc(0.55 * var(--sk-k, 1))) 0%, rgba(var(--sk-a-rgb, 42,100,200), calc(0.30 * var(--sk-k, 1))) 100%)", border: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.55 * var(--sk-k, 1)))", shadow: "0 6px 20px rgba(var(--sk-a-rgb, 90,157,249), calc(0.30 * var(--sk-k, 1))), inset 0 1px 0 rgba(255,255,255,0.18)", num: "#fff" },
  };
  const podium    = rank === 1 ? rankStyles.gold : rank === 2 ? rankStyles.silver : rank === 3 ? rankStyles.bronze : rankStyles.teal;
  const isTopRank = rank === 1;

  // ── Colour tokens (always-dark card — no CSS variable fallbacks needed) ──
  const paddleNameColor  = "#ffffff";
  const subtitleColor    = "rgba(186,212,228,0.55)";
  const siteBannerColor  = "rgba(255,255,255,0.60)";
  const inactiveDotColor = "rgba(255,255,255,0.18)";
  const panelBg          = forExport
    ? "linear-gradient(180deg, rgba(var(--sk-ink-rgb, 5,11,22), 0.94) 0%, rgba(var(--sk-ink-rgb, 4,9,18), 0.98) 100%)"
    : "var(--bg-section)";
  const panelBorder      = forExport ? "rgba(var(--sk-a-rgb, 90,157,249), calc(0.22 * var(--sk-k, 1)))"          : "rgba(var(--sk-a-rgb, 90,157,249), calc(0.20 * var(--sk-k, 1)))";

  // ── Card-level background ────────────────────────────────────────────────
  // Page mode: always dark navy so the card looks premium regardless of theme.
  const cardBackground =
    "radial-gradient(ellipse 72% 55% at 50% 36%, rgba(var(--sk-glow-rgb, 10,100,188), 0.22) 0%, transparent 68%), " +
    "linear-gradient(170deg, var(--sk-ink, #060c18) 0%, var(--sk-ink, #091525) 52%, var(--sk-ink, #0b1b30) 100%)";

  const cardBoxShadow = forExport
    ? "0 20px 50px rgba(0,0,0,0.60), inset 0 1px 0 rgba(255,255,255,0.06)"
    : "0 12px 40px rgba(0,0,0,0.40), 0 2px 10px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.05)";

  // ── Layout geometry ──────────────────────────────────────────────────────
  // The card is split: paddle image dominates the top ~64%, bottom panel ~36%.
  // The paddle overlaps ~6% into the panel for visual depth.
  const PANEL_PCT = 36; // %

  // For export mode: pixel-precise dimensions from FORMAT_SPECS
  const fmtH         = FORMAT_SPECS[format].height;
  const fmtW         = FORMAT_SPECS[format].width;
  const exportPanelH = Math.round(fmtH * PANEL_PCT / 100);
  // Image: square (1000×1000 source), sized so it looks large but stays within card
  const exportImgDim = Math.round(Math.min(fmtH * 0.60, fmtW * 0.78));
  // Position: image bottom lands 6% inside the panel (overlap effect)
  const exportImgBottomFromCardBottom = exportPanelH - Math.round(fmtH * 0.06);

  return (
    <div
      className="relative rounded-3xl overflow-hidden"
      style={{
        aspectRatio: FORMAT_SPECS[format].aspect,
        background: cardBackground,
        border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.18 * var(--sk-k, 1)))",
        boxShadow: cardBoxShadow,
      }}
    >

      {/* ── Rank badge ─────────────────────────────────────────────────── */}
      {rank > 0 && (
        <div
          className="absolute top-5 left-5 w-14 h-14 rounded-full flex items-center justify-center z-20"
          style={{ background: podium.bg, border: `1.5px solid ${podium.border}`, boxShadow: podium.shadow }}
        >
          <span
            className="text-xl font-extrabold tabular-nums"
            style={{ color: podium.num, letterSpacing: "-0.02em", textShadow: rank <= 3 ? "0 1px 0 rgba(255,255,255,0.25)" : "none" }}
          >
            #{rank}
          </span>
        </div>
      )}

      {/* ── Site banner ────────────────────────────────────────────────── */}
      {!bareBackground && (
        <div
          className="absolute top-5 left-0 right-0 flex items-center justify-center gap-3 pointer-events-none z-10"
          style={{ paddingLeft: rank > 0 ? "88px" : "24px", paddingRight: "24px" }}
        >
          <span
            className="h-px flex-1"
            style={{ background: forExport ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.18))" : "var(--border)" }}
          />
          <p style={{
            fontSize: forExport ? "11px" : "clamp(8px, 1.4vw, 11px)",
            fontWeight: 800,
            letterSpacing: forExport ? "0.35em" : "0.22em",
            textTransform: "uppercase",
            color: siteBannerColor,
            whiteSpace: "nowrap",
          }}>
            PlaybookPaddles.com
          </p>
          <span
            className="h-px flex-1"
            style={{ background: forExport ? "linear-gradient(90deg, rgba(255,255,255,0.18), transparent)" : "var(--border)" }}
          />
        </div>
      )}

      {/* ── Paddle image — centered, large ─────────────────────────────── */}
      {!bareBackground && paddle.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={paddle.image}
          alt={`${paddle.brand} ${paddle.name}`}
          style={forExport ? {
            position: "absolute",
            bottom: `${exportImgBottomFromCardBottom}px`,
            left: "50%",
            transform: "translateX(-50%)",
            height: `${exportImgDim}px`,
            width:  `${exportImgDim}px`,
            objectFit: "contain",
            zIndex: 5,
            filter: "drop-shadow(0 28px 52px rgba(0,0,0,0.75)) drop-shadow(0 6px 20px rgba(var(--sk-glow-rgb, 10,100,188), 0.40))",
          } : {
            position: "absolute",
            bottom: `${PANEL_PCT - 6}%`,
            left: "50%",
            transform: "translateX(-50%)",
            height: "60%",
            width: "auto",
            maxWidth: "78%",
            objectFit: "contain",
            zIndex: 5,
            filter: "drop-shadow(0 14px 32px rgba(0,0,0,0.50)) drop-shadow(0 2px 12px rgba(var(--sk-glow-rgb, 10,100,188), 0.30))",
          }}
        />
      )}

      {/* ── Bottom info panel ───────────────────────────────────────────── */}
      {!bareBackground && (
        <div
          className="absolute left-0 right-0 bottom-0 z-10 flex flex-col"
          style={{
            height: `${PANEL_PCT}%`,
            background: panelBg,
            borderTop: `1px solid ${panelBorder}`,
            backdropFilter: forExport ? undefined : "blur(16px)",
            boxShadow: forExport ? "inset 0 1px 0 rgba(var(--sk-glow-rgb, 90,157,249), 0.10)" : undefined,
            padding: forExport
              ? `${Math.round(exportPanelH * 0.11)}px 22px ${Math.round(exportPanelH * 0.14)}px`
              : "clamp(10px,2.5%,14px) 18px clamp(14px,4%,22px)",
            gap: forExport ? `${Math.round(exportPanelH * 0.06)}px` : "clamp(4px,1%,8px)",
          }}
        >
          {/* Paddle name + shape */}
          <div>
            <h2 style={{
              fontSize: forExport ? `${Math.round(exportPanelH * 0.085)}px` : "clamp(12px, 3.5vw, 19px)",
              fontWeight: 800,
              lineHeight: 1.1,
              color: paddleNameColor,
              letterSpacing: "-0.01em",
              margin: 0,
            }}>
              {paddle.brand} {paddle.name}
            </h2>
            <p style={{
              fontSize: forExport ? `${Math.round(exportPanelH * 0.045)}px` : "clamp(8px, 1.5vw, 10px)",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: subtitleColor,
              marginTop: "3px",
            }}>
              {paddle.shape} · {paddle.thickness}
            </p>
          </div>

          {/* Stats row */}
          <div style={{ display: "flex", flex: 1, alignItems: "center" }}>
            <NumStat
              label="Weight"
              value={paddle.weight}
              zone={getZoneLabel(weightNum, RANGES.weight.min, RANGES.weight.max, RANGES.weight.zones, RANGES.weight.thresholds)}
              forExport={forExport}
            />
            {paddle.swingWeight > 0 && (
              <NumStat
                label="Swing Wt"
                value={paddle.swingWeight.toFixed(1)}
                zone={getZoneLabel(paddle.swingWeight, RANGES.swingWeight.min, RANGES.swingWeight.max, RANGES.swingWeight.zones, RANGES.swingWeight.thresholds)}
                divider
                forExport={forExport}
              />
            )}
            {paddle.twistWeight > 0 && (
              <NumStat
                label="Twist Wt"
                value={paddle.twistWeight.toFixed(2)}
                zone={getZoneLabel(paddle.twistWeight, RANGES.twistWeight.min, RANGES.twistWeight.max, RANGES.twistWeight.zones, RANGES.twistWeight.thresholds)}
                divider
                forExport={forExport}
              />
            )}
            {paddle.balancePoint && (
              <NumStat
                label="Bal Pt"
                value={`${paddle.balancePoint.toFixed(1)}cm`}
                zone={getZoneLabel(paddle.balancePoint, RANGES.balancePoint.min, RANGES.balancePoint.max, RANGES.balancePoint.zones)}
                divider
                forExport={forExport}
              />
            )}
          </div>

          {/* Code + play style row */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
            {showCodeChip ? (
              <div style={{ display: "flex", alignItems: "baseline", gap: "5px", minWidth: 0 }}>
                <span style={{
                  fontSize: forExport ? `${Math.round(exportPanelH * 0.075)}px` : "clamp(11px, 2.5vw, 17px)",
                  fontWeight: 900,
                  fontFamily: "ui-monospace, SFMono-Regular, monospace",
                  letterSpacing: "0.06em",
                  color: forExport ? "#f4d28a" : "var(--text-primary)",
                  flexShrink: 0,
                }}>
                  {code}
                </span>
                {hasRealDiscount && (
                  <span style={{ fontSize: forExport ? "10px" : "9px", fontWeight: 700, color: forExport ? "rgba(255,255,255,0.45)" : "var(--text-muted)" }}>
                    · {paddle.amountOff} off
                  </span>
                )}
                {isSelkirkGiftCard && !hasRealDiscount && (
                  <span style={{ fontSize: forExport ? "10px" : "9px", fontWeight: 700, color: forExport ? "rgba(255,255,255,0.45)" : "var(--text-muted)" }}>
                    · Free gift
                  </span>
                )}
              </div>
            ) : <div />}

            {/* Play style badge */}
            <span style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              fontSize: forExport ? "8.5px" : "clamp(7px, 1.2vw, 9px)",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              padding: forExport ? "3px 9px" : "3px 7px",
              borderRadius: "999px",
              background: forExport ? "rgba(var(--sk-ink-rgb, 8,18,32), 0.75)" : "var(--bg-section)",
              border: `1px solid ${forExport ? "rgba(255,255,255,0.10)" : "var(--border)"}`,
              color: pc.text,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: pc.dot, boxShadow: `0 0 6px ${pc.dot}`, flexShrink: 0 }} />
              {playLabel}
            </span>
          </div>
        </div>
      )}

      {/* ── Dot indicators ─────────────────────────────────────────────── */}
      {totalCards > 0 && (
        <div className="absolute left-0 right-0 flex items-center justify-center gap-1 pointer-events-none z-20" style={{ bottom: "6px" }}>
          {Array.from({ length: totalCards }).map((_, i) => (
            <div
              key={i}
              className="rounded-full transition-all"
              style={{
                width:  i === rank - 1 ? 12 : 4,
                height: 3,
                background: i === rank - 1
                  ? (isTopRank ? "linear-gradient(90deg, #f4d28a, #d4a35a)" : "linear-gradient(90deg, var(--sk-fill, #5a9df9), var(--sk-fill, #3a8bf0))")
                  : inactiveDotColor,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
