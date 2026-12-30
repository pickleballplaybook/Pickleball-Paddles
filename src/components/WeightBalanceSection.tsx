import type React from "react";
import type { Paddle } from "@/types";
import SpecBar from "./SpecBar";

interface CatalogStats {
  min: number;
  max: number;
  avg: number;
}

interface Props {
  paddle: Paddle;
  catalogSwingWeight: CatalogStats;
  catalogTwistWeight: CatalogStats;
  catalogWeight: CatalogStats;
  paddleCount: number;
}

const STYLE_LABELS: Record<string, string> = {
  power: "Power",
  control: "Control",
  "all-court": "All-Court",
  spin: "Spin",
};

// Paddle images are normalized 1000×1000 with 8% padding on each side.
// All coordinates below are in a 0–100 viewBox that maps 1:1 to that image.
function DimensionAnnotations({
  paddleLength,
  paddleWidth,
  handleLength,
}: {
  paddleLength?: string;
  paddleWidth?: string;
  handleLength?: string;
}) {
  if (!paddleLength && !paddleWidth && !handleLength) return null;

  const PAD = 8;
  const TOP = PAD, BOTTOM = 100 - PAD, LEFT = PAD, RIGHT = 100 - PAD;
  const span = BOTTOM - TOP; // 84

  // Estimate where the handle face meets the paddle face (from top, in viewBox units).
  let handleJunctionY = BOTTOM - 0.35 * span; // default: ~35% handle fraction
  if (paddleLength && handleLength) {
    const t = parseFloat(paddleLength);
    const h = parseFloat(handleLength);
    if (!isNaN(t) && !isNaN(h) && t > 0) {
      handleJunctionY = BOTTOM - (h / t) * span;
    }
  }

  // Proportional width span: scale to match the actual aspect ratio
  let widthLeft = LEFT;
  let widthRight = RIGHT;
  if (paddleLength && paddleWidth) {
    const totalLen = parseFloat(paddleLength);
    const totalWid = parseFloat(paddleWidth);
    if (!isNaN(totalLen) && !isNaN(totalWid) && totalLen > 0) {
      const ws = (totalWid / totalLen) * span;
      widthLeft  = 50 - ws / 2;
      widthRight = 50 + ws / 2;
    }
  }

  const blue = "var(--sk-a, rgb(90,157,249))";
  const blueFaint = "rgba(var(--sk-a-rgb, 90,157,249), calc(0.45 * var(--sk-k, 1)))";

  // Length: flush against paddle's left edge, text very close
  const lenX    = LEFT  - 0.5; // = 7.5
  // Handle: well inside right edge — visually in the neck/throat of the paddle
  const handleX = RIGHT - 8;   // = 84
  // Width: just above paddle
  const widthY  = TOP   - 7;   // = 1

  // Text halo matches card background — invisible in dark mode, fixes light mode outline
  const haloStyle = { stroke: "var(--flip-bg-card)", strokeWidth: 2.5 } as React.CSSProperties;

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        overflow: "visible",
        pointerEvents: "none",
      }}
    >
      {/* ── Total paddle length (LEFT side) ─────────────────────── */}
      {paddleLength && (
        <g>
          <line x1={LEFT} y1={TOP}    x2={lenX} y2={TOP}    stroke={blueFaint} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
          <line x1={LEFT} y1={BOTTOM} x2={lenX} y2={BOTTOM} stroke={blueFaint} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
          <line x1={lenX} y1={TOP}    x2={lenX} y2={BOTTOM} stroke={blue} strokeWidth={0.8} />
          <line x1={lenX - 1.8} y1={TOP}    x2={lenX + 1.8} y2={TOP}    stroke={blue} strokeWidth={0.8} />
          <line x1={lenX - 1.8} y1={BOTTOM} x2={lenX + 1.8} y2={BOTTOM} stroke={blue} strokeWidth={0.8} />
          <text
            x={lenX - 2.5} y={50}
            fontSize={4.8} fontFamily="ui-monospace,monospace" fontWeight="800"
            fill={blue} textAnchor="middle" dominantBaseline="middle"
            paintOrder="stroke fill"
            transform={`rotate(-90, ${lenX - 2.5}, 50)`}
            style={haloStyle}
          >{paddleLength}</text>
        </g>
      )}

      {/* ── Handle length (RIGHT side, close to handle) ─────────── */}
      {handleLength && (
        <g>
          <line x1={RIGHT} y1={handleJunctionY} x2={handleX} y2={handleJunctionY} stroke={blueFaint} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
          <line x1={handleX} y1={handleJunctionY} x2={handleX} y2={BOTTOM} stroke={blue} strokeWidth={0.8} />
          <line x1={handleX - 1.8} y1={handleJunctionY} x2={handleX + 1.8} y2={handleJunctionY} stroke={blue} strokeWidth={0.8} />
          <line x1={handleX - 1.8} y1={BOTTOM}          x2={handleX + 1.8} y2={BOTTOM}          stroke={blue} strokeWidth={0.8} />
          <text
            x={handleX + 2.5} y={(handleJunctionY + BOTTOM) / 2}
            fontSize={4.8} fontFamily="ui-monospace,monospace" fontWeight="800"
            fill={blue} textAnchor="middle" dominantBaseline="middle"
            paintOrder="stroke fill"
            transform={`rotate(-90, ${handleX + 2.5}, ${(handleJunctionY + BOTTOM) / 2})`}
            style={haloStyle}
          >{handleLength}</text>
        </g>
      )}

      {/* ── Paddle width (TOP, proportional span) ───────────────── */}
      {paddleWidth && (
        <g>
          <line x1={widthLeft}  y1={TOP}    x2={widthLeft}  y2={widthY} stroke={blueFaint} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
          <line x1={widthRight} y1={TOP}    x2={widthRight} y2={widthY} stroke={blueFaint} strokeWidth={0.5} strokeDasharray="1.5,1.5" />
          <line x1={widthLeft}  y1={widthY} x2={widthRight} y2={widthY} stroke={blue} strokeWidth={0.8} />
          <line x1={widthLeft}  y1={widthY - 1.8} x2={widthLeft}  y2={widthY + 1.8} stroke={blue} strokeWidth={0.8} />
          <line x1={widthRight} y1={widthY - 1.8} x2={widthRight} y2={widthY + 1.8} stroke={blue} strokeWidth={0.8} />
          <text
            x={(widthLeft + widthRight) / 2} y={widthY - 5}
            fontSize={4.8} fontFamily="ui-monospace,monospace" fontWeight="800"
            fill={blue} textAnchor="middle" dominantBaseline="middle"
            paintOrder="stroke fill"
            style={haloStyle}
          >{paddleWidth}</text>
        </g>
      )}
    </svg>
  );
}

export default function WeightBalanceSection({
  paddle,
  catalogSwingWeight,
  catalogTwistWeight,
  catalogWeight,
  paddleCount,
}: Props) {
  const hasDimensions = paddle.paddleLength || paddle.paddleWidth || paddle.handleLength;

  return (
    <div
      className="rounded-2xl p-6 md:p-8"
      style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
    >
      <h2 className="text-xl font-extrabold mb-1" style={{ color: "var(--flip-text-head)" }}>
        Weight &amp; Balance
      </h2>
      <p className="text-xs mb-6" style={{ color: "var(--flip-text-muted)" }}>
        How this paddle compares to {paddleCount}+ paddles in our database.
      </p>

      {/* Full-width two-column layout */}
      <div className="flex flex-col md:flex-row gap-6 md:gap-8">

        {/* Left column: paddle image with dimension annotations */}
        {paddle.image && (
          <div className="flex-shrink-0 flex flex-col md:w-[58%]" style={{ overflow: "visible" }}>
            <div
              className="flex-1 flex items-center justify-center"
              style={{ overflow: "visible" }}
            >
              <div style={{ position: "relative", overflow: "visible", width: "100%" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={paddle.image}
                  alt={`${paddle.brand} ${paddle.name}`}
                  className="w-full h-auto object-contain"
                  style={{
                    maxHeight: 600,
                    filter: "drop-shadow(0 20px 48px rgba(0,0,0,0.75))",
                    display: "block",
                  }}
                />
                {hasDimensions && (
                  <DimensionAnnotations
                    paddleLength={paddle.paddleLength}
                    paddleWidth={paddle.paddleWidth}
                    handleLength={paddle.handleLength}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Right column: spec bars with descriptions */}
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-0">
          {paddle.swingWeight > 0 ? (
            <SpecBar
              compact
              showDescription
              label="Swing Weight"
              kind="swing-weight"
              value={paddle.swingWeight}
              min={catalogSwingWeight.min}
              max={catalogSwingWeight.max}
              avg={catalogSwingWeight.avg}
            />
          ) : (
            <div className="flex items-center justify-between py-2 mb-2">
              <span className="text-xs font-semibold" style={{ color: "var(--flip-text-head)" }}>Swing Weight</span>
              <span className="text-xs font-bold" style={{ color: "var(--flip-text-muted)" }}>TBD</span>
            </div>
          )}

          {paddle.twistWeight > 0 ? (
            <SpecBar
              compact
              showDescription
              label="Twist Weight"
              kind="twist-weight"
              value={paddle.twistWeight}
              min={catalogTwistWeight.min}
              max={catalogTwistWeight.max}
              avg={catalogTwistWeight.avg}
            />
          ) : (
            <div className="flex items-center justify-between py-2 mb-2">
              <span className="text-xs font-semibold" style={{ color: "var(--flip-text-head)" }}>Twist Weight</span>
              <span className="text-xs font-bold" style={{ color: "var(--flip-text-muted)" }}>TBD</span>
            </div>
          )}

          {parseFloat(paddle.weight) > 0 && (
            <SpecBar
              compact
              showDescription
              label="Static Weight"
              kind="static-weight"
              value={parseFloat(paddle.weight)}
              unit="oz"
              min={catalogWeight.min}
              max={catalogWeight.max}
              avg={catalogWeight.avg}
            />
          )}

          {paddle.playStyle && (
            <div className="flex items-center justify-between pt-3 mt-1 border-t" style={{ borderColor: "var(--flip-divider)" }}>
              <span className="text-xs font-semibold" style={{ color: "var(--flip-text-head)" }}>Play Style</span>
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full"
                style={{
                  background: paddle.playStyle === "power" ? "rgba(251,146,60,0.15)" : paddle.playStyle === "control" ? "rgba(var(--sk-a-rgb, 99,102,241), calc(0.15 * var(--sk-k, 1)))" : "rgba(34,197,94,0.15)",
                  color: paddle.playStyle === "power" ? "#fb923c" : paddle.playStyle === "control" ? "#818cf8" : "#4ade80",
                }}
              >
                {STYLE_LABELS[paddle.playStyle] ?? paddle.playStyle}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
