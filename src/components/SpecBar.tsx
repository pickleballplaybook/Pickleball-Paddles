// ─────────────────────────────────────────────────────────────────────────────
//  SpecBar
//  Redesigned for clarity — the previous treatment (tiny dot on a thin line,
//  min/avg/max numbers below) was hard to read at a glance, even when paused
//  on a YouTube screenshot. New treatment:
//
//    1. Big bold VALUE as the headline (paused-on-YouTube readable)
//    2. Zone chip up top (LIGHT / BALANCED / HEAD-HEAVY etc.) gives the
//       meaning in one word before they read any digits
//    3. Tri-color zone bar — clear three-zone backdrop with a glowing
//       marker pinned to where this paddle falls
//    4. One-line plain-English interpretation: what this number means on
//       the court ("More plow-through on drives, slower at the kitchen")
//
//  The Props shape is backward-compatible with the previous SpecBar — just
//  adds an optional `kind` prop that selects the spec-specific zone labels
//  and interpretations. Pass `kind="swing-weight"`, `"twist-weight"`, or
//  `"static-weight"` to get the right copy; omit it for a generic
//  Low/Average/High treatment.
// ─────────────────────────────────────────────────────────────────────────────

export type SpecKind = "swing-weight" | "twist-weight" | "static-weight" | "generic";

interface Props {
  label: string;
  value: number;
  unit?: string;
  min: number;
  max: number;
  avg: number;
  kind?: SpecKind;
  /** Optional override for the bottom interpretation if you want custom copy. */
  descriptor?: string;
  /** Strips the interpretation paragraph and reduces padding/font sizes. */
  compact?: boolean;
  /** In compact mode: also show a one-line description below the bar. */
  showDescription?: boolean;
}

// Per-spec copy. `zoneLabels` and `interpretations` are parallel arrays — N
// labels paired with N interpretations describing what that zone feels like
// on the court. `thresholds` (when present) holds N-1 absolute cutoffs that
// determine which zone a value falls into; the categorization stays stable
// regardless of how the catalog's min/max shifts as we add paddles.
// Without `thresholds` the component falls back to a catalog-relative
// split anchored on the dataset average.
const SPEC_META: Record<SpecKind, {
  zoneLabels: readonly string[];
  interpretations: readonly string[];
  thresholds?: readonly number[];
}> = {
  "swing-weight": {
    zoneLabels:      ["Head-Light", "Average", "Head-Heavy"],
    interpretations: [
      "Head-light and fast through the air. Great for hand battles and quick reactions, less plow-through on drives.",
      "Average swing weight. Neither sluggish at the kitchen nor underpowered on drives. The all-court sweet spot.",
      "Head-heavy with serious plow-through on drives. Slower hand speed at the kitchen, more strain on the shoulder over long sessions.",
    ],
    thresholds: [111, 118] as const,
  },
  "twist-weight": {
    zoneLabels:      ["Poor", "Fair", "Good", "Forgiving", "Elite"],
    interpretations: [
      "Small effective sweet spot. Clean contact required, off-center hits punish heavily.",
      "Limited sweet spot. Better contact needed for stable returns, off-center hits feel noticeably less solid.",
      "Decent sweet spot. Handles modest off-center contact with reasonable stability.",
      "Solid sweet spot for most players. Handles normal off-center contact predictably.",
      "Exceptional sweet spot. Virtually any contact stays stable; ideal for high-speed exchanges and beginner forgiveness.",
    ],
    thresholds: [5.0, 5.5, 5.9, 7.0] as const,
  },
  "static-weight": {
    zoneLabels:      ["Featherweight", "Light", "Average", "Mid-Heavy", "Heavy"],
    interpretations: [
      "Featherlight in hand. Fastest reactions and least fatigue, but the least drive momentum.",
      "Light in hand. Quick reactions, easy on the wrist, less plow-through on drives.",
      "Average weight. Versatile across the court and easy to control for most players.",
      "Slightly heavier than average. More drive momentum while still maneuverable for most players.",
      "Heavy in hand. Maximum momentum on every swing, but more wrist and shoulder fatigue over long sessions.",
    ],
    thresholds: [7.4, 7.81, 8.2, 8.41] as const,
  },
  "generic": {
    zoneLabels:      ["Low", "Average", "High"],
    interpretations: ["Below average.", "Near average.", "Above average."],
  },
};

// All bars use the brand teal — the zone descriptor chip in the top-right
// of each card carries the meaning (Whippy / Balanced / Head-Heavy etc.)
// so the card color doesn't need to differentiate. Cohesive premium look
// instead of the previous indigo/teal/orange spread.
const ZONE_COLORS = {
  low:  { accent: "90, 157, 249" }, // brand blue
  avg:  { accent: "90, 157, 249" }, // brand blue
  high: { accent: "90, 157, 249" }, // brand blue
} as const;

export default function SpecBar({ label, value, unit = "", min, max, avg, kind = "generic", descriptor, compact, showDescription }: Props) {
  if (!value) return null;

  const range  = max - min || 1;
  const pct    = Math.max(0, Math.min(100, ((value - min) / range) * 100));
  const avgPct = Math.max(0, Math.min(100, ((avg - min) / range) * 100));

  const meta = SPEC_META[kind];

  let zoneIdx: number;
  if (meta.thresholds && meta.thresholds.length > 0) {
    const idx = meta.thresholds.findIndex((t) => value < t);
    zoneIdx = idx === -1 ? meta.thresholds.length : idx;
  } else {
    const lowEnd  = min + (avg - min) * 0.6;
    const highEnd = avg + (max - avg) * 0.4;
    zoneIdx = value < lowEnd ? 0 : value > highEnd ? 2 : 1;
  }

  const zoneLabel = meta.zoneLabels[zoneIdx] ?? meta.zoneLabels[meta.zoneLabels.length - 1];
  const interp    = descriptor ?? (meta.interpretations[zoneIdx] ?? meta.interpretations[meta.interpretations.length - 1]);
  const accent    = ZONE_COLORS.avg.accent;

  if (compact) {
    return (
      <div
        className="rounded-xl px-3 py-2.5 mb-2"
        style={{
          background: `linear-gradient(135deg, rgba(${accent},0.06) 0%, rgba(255,255,255,0.02) 100%)`,
          border: `1px solid rgba(${accent},0.20)`,
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: "var(--flip-text-muted)" }}>
            {label}
          </p>
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-extrabold tabular-nums leading-none" style={{ color: "var(--flip-text-head)" }}>
              {value}
            </span>
            {unit && <span className="text-xs font-bold" style={{ color: "var(--flip-text-muted)" }}>{unit}</span>}
            <span
              className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap ml-1"
              style={{ background: `rgba(${accent},0.15)`, color: `rgb(${accent})` }}
            >
              {zoneLabel}
            </span>
          </div>
        </div>
        <div className="relative">
          <div className="relative h-1.5 rounded-full overflow-hidden flex" style={{ background: "rgba(255,255,255,0.04)" }}>
            <div className="flex-1" style={{ background: `rgba(${ZONE_COLORS.low.accent},0.22)` }} />
            <div className="flex-1" style={{ background: `rgba(${ZONE_COLORS.avg.accent},0.22)` }} />
            <div className="flex-1" style={{ background: `rgba(${ZONE_COLORS.high.accent},0.22)` }} />
            <div className="absolute top-0 bottom-0 w-px" style={{ left: `${avgPct}%`, background: "rgba(255,255,255,0.18)" }} />
          </div>
          <div
            className="absolute -top-1 w-3.5 h-3.5 rounded-full border-2"
            style={{
              left: `calc(${pct}% - 7px)`,
              background: `rgb(${accent})`,
              borderColor: "#ffffff",
              boxShadow: `0 0 0 2px rgba(${accent},0.20)`,
            }}
          />
        </div>
        <div className="flex items-center justify-between mt-1.5 text-[10px]" style={{ color: "var(--flip-text-faint)" }}>
          <span>{min}{unit ? ` ${unit}` : ""}</span>
          <span className="text-[10px]" style={{ color: "var(--flip-text-muted)" }}>avg {avg}{unit ? ` ${unit}` : ""}</span>
          <span>{max}{unit ? ` ${unit}` : ""}</span>
        </div>
        {showDescription && (
          <p className="text-xs leading-relaxed mt-2 pt-2" style={{ color: "var(--flip-text-body, rgba(255,255,255,0.65))", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
            {interp}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl p-5 md:p-6 mb-3"
      style={{
        background: `linear-gradient(135deg, rgba(${accent},0.06) 0%, rgba(255,255,255,0.02) 100%)`,
        border: `1px solid rgba(${accent},0.20)`,
      }}
    >
      {/* Header: spec name + zone badge */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em]" style={{ color: "var(--flip-text-muted)" }}>
          {label}
        </p>
        <span
          className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full whitespace-nowrap"
          style={{ background: `rgba(${accent},0.15)`, color: `rgb(${accent})`, border: `1px solid rgba(${accent},0.35)` }}
        >
          {zoneLabel}
        </span>
      </div>

      {/* Big value */}
      <div className="flex items-baseline gap-2 mb-4">
        <span className="text-4xl md:text-5xl font-extrabold tabular-nums leading-none" style={{ color: "var(--flip-text-head)" }}>
          {value}
        </span>
        {unit && (
          <span className="text-lg font-bold" style={{ color: "var(--flip-text-muted)" }}>
            {unit}
          </span>
        )}
        <span className="text-xs ml-auto" style={{ color: "var(--flip-text-muted)" }}>
          avg {avg}{unit ? ` ${unit}` : ""}
        </span>
      </div>

      {/* Tri-color zone bar with marker */}
      <div className="relative">
        <div
          className="relative h-2.5 rounded-full overflow-hidden flex"
          style={{ background: "rgba(255,255,255,0.04)" }}
        >
          <div className="flex-1" style={{ background: `rgba(${ZONE_COLORS.low.accent},0.22)`  }} />
          <div className="flex-1" style={{ background: `rgba(${ZONE_COLORS.avg.accent},0.22)`  }} />
          <div className="flex-1" style={{ background: `rgba(${ZONE_COLORS.high.accent},0.22)` }} />
          <div
            className="absolute top-0 bottom-0 w-px"
            style={{ left: `${avgPct}%`, background: "rgba(255,255,255,0.18)" }}
          />
        </div>
        <div
          className="absolute -top-1.5 w-5 h-5 rounded-full border-2"
          style={{
            left: `calc(${pct}% - 10px)`,
            background: `rgb(${accent})`,
            borderColor: "#ffffff",
            boxShadow: `0 0 0 3px rgba(${accent},0.20), 0 2px 8px rgba(0,0,0,0.30)`,
          }}
        />
      </div>

      {/* Range endpoints */}
      <div className="flex items-center justify-between mt-2.5 mb-3 text-[11px]" style={{ color: "var(--flip-text-faint)" }}>
        <span>{min}{unit ? ` ${unit}` : ""}</span>
        <span>{max}{unit ? ` ${unit}` : ""}</span>
      </div>

      {/* Plain-English interpretation */}
      <p
        className="text-sm leading-relaxed pt-3"
        style={{ color: "var(--flip-text-body, rgba(255,255,255,0.65))", borderTop: "1px solid rgba(255,255,255,0.06)" }}
      >
        {interp}
      </p>
    </div>
  );
}
