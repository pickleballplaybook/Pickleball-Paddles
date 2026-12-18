"use client";
import type { Paddle } from "@/types";
import type { CatalogStats } from "@/lib/catalogStats";

interface Props {
  paddle: Paddle;
  stats: CatalogStats;
}

function normalize(v: number, min: number, max: number): number {
  if (max <= min) return 0.5;
  return Math.max(0, Math.min(1, (v - min) / (max - min)));
}

export default function PaddleSpecRadar({ paddle, stats }: Props) {
  const wt = parseFloat(paddle.weight);

  type Axis = { label: string; norm: number; display: string };
  const axes: Axis[] = [];

  if (paddle.swingWeight > 0 && stats.swingWeight.max > 0)
    axes.push({ label: "Swing Weight", norm: normalize(paddle.swingWeight, stats.swingWeight.min, stats.swingWeight.max), display: String(paddle.swingWeight) });
  if (paddle.twistWeight > 0 && stats.twistWeight.max > 0)
    axes.push({ label: "Twist Weight", norm: normalize(paddle.twistWeight, stats.twistWeight.min, stats.twistWeight.max), display: String(paddle.twistWeight) });
  if (!isNaN(wt) && wt > 0 && stats.weight.max > 0)
    axes.push({ label: "Weight", norm: normalize(wt, stats.weight.min, stats.weight.max), display: paddle.weight });
  if (typeof paddle.balancePoint === "number" && stats.balancePoint.max > 0)
    axes.push({ label: "Balance Point", norm: normalize(paddle.balancePoint, stats.balancePoint.min, stats.balancePoint.max), display: `${paddle.balancePoint} cm` });

  if (axes.length < 3) return null;

  // SVG dimensions — extra overflow padding so labels outside the ring aren't clipped
  // PAD=160 gives enough room for "BALANCE POINT" (longest label) on the left spoke
  const SIZE = 280;
  const PAD = 160;
  const TOTAL = SIZE + PAD * 2;
  const CX = TOTAL / 2;
  const CY = TOTAL / 2;
  const R = SIZE / 2;    // polygon radius
  const n = axes.length;

  function angle(i: number) {
    return (i / n) * 2 * Math.PI - Math.PI / 2;
  }
  function pt(norm: number, i: number): [number, number] {
    const a = angle(i);
    return [CX + norm * R * Math.cos(a), CY + norm * R * Math.sin(a)];
  }
  function rim(i: number, scale = 1): [number, number] {
    const a = angle(i);
    return [CX + scale * R * Math.cos(a), CY + scale * R * Math.sin(a)];
  }
  function poly(scale: number): string {
    return Array.from({ length: n }, (_, i) => {
      const [x, y] = rim(i, scale);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ") + "Z";
  }

  const dataPts = axes.map((ax, i) => pt(ax.norm, i));
  const dataPath = dataPts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ") + "Z";

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
    >
      <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--flip-text-muted)" }}>
        Spec Radar
      </p>
      <p className="text-[11px] mb-2" style={{ color: "var(--flip-text-faint)" }}>
        vs. catalog — dashed ring = average
      </p>

      <div className="flex justify-center">
        <svg
          width={TOTAL}
          height={TOTAL}
          viewBox={`0 0 ${TOTAL} ${TOTAL}`}
          aria-label={`Spec radar for ${paddle.brand} ${paddle.name}`}
        >
          {/* Reference rings */}
          {([0.25, 0.5, 0.75, 1.0] as const).map((s) => (
            <path key={s} d={poly(s)} fill="none"
              style={{
                stroke: s === 0.5 ? "var(--chart-ring-mid)" : "var(--chart-ring)",
                strokeWidth: s === 0.5 ? 1.5 : 0.75,
                strokeDasharray: s === 0.5 ? "4,3" : undefined,
              }}
            />
          ))}

          {/* Spokes */}
          {axes.map((_, i) => {
            const [ex, ey] = rim(i);
            return (
              <line key={i} x1={CX} y1={CY} x2={ex.toFixed(1)} y2={ey.toFixed(1)}
                style={{ stroke: "var(--chart-spoke)", strokeWidth: 1 }} />
            );
          })}

          {/* Data polygon */}
          <path d={dataPath}
            style={{ fill: "var(--chart-fill)", stroke: "var(--chart-stroke)", strokeWidth: 2, strokeOpacity: 0.85 }} />

          {/* Dots */}
          {dataPts.map(([x, y], i) => (
            <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={5}
              style={{ fill: "var(--chart-dot)", stroke: "var(--chart-dot-border)", strokeWidth: 1.5 }} />
          ))}

          {/* Center dot */}
          <circle cx={CX} cy={CY} r={2.5} style={{ fill: "var(--chart-spoke)" }} />

          {/* Axis labels — name + value, no number badges */}
          {axes.map((ax, i) => {
            const a = angle(i);
            const cosA = Math.cos(a);
            const sinA = Math.sin(a);

            const isTop    = sinA < -0.4;
            const isBottom = sinA > 0.4;
            const isRight  = cosA > 0.4;
            const isLeft   = cosA < -0.4;

            // Anchor the label group just past the spoke tip
            const GAP = 18;
            const [tx, ty_] = rim(i, 1.0);
            const lx = tx + (isRight ? GAP : isLeft ? -GAP : 0);
            const ly = ty_ + (isBottom ? GAP : isTop ? -GAP : 0);
            const anchor = isLeft ? "end" : isRight ? "start" : "middle";

            // Vertical stacking offsets for name vs value
            // Top: name above, value below (further from center so both above ring)
            // Bottom: name above value (name closer to ring, value further down)
            // Left/Right: name on top line, value on bottom line
            const nameY = isTop
              ? (ly - 14).toFixed(1)
              : isBottom
              ? (ly - 2).toFixed(1)
              : (ly - 9).toFixed(1);
            const valY = isTop
              ? (ly - 1).toFixed(1)
              : isBottom
              ? (ly + 15).toFixed(1)
              : (ly + 8).toFixed(1);

            return (
              <g key={i}>
                <text x={lx.toFixed(1)} y={nameY}
                  textAnchor={anchor}
                  fontSize={12} fontWeight="800" letterSpacing="0.06em"
                  style={{ fill: "var(--chart-axis-label)" }}
                  fontFamily="ui-monospace,monospace">
                  {ax.label.toUpperCase()}
                </text>
                <text x={lx.toFixed(1)} y={valY}
                  textAnchor={anchor}
                  fontSize={14} fontWeight="700"
                  style={{ fill: "var(--chart-value)" }}
                  fontFamily="ui-monospace,monospace">
                  {ax.display}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
