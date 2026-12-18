"use client";

interface PaddlePoint {
  name: string;
  shape: string;
  feelX: number;
  feelY: number;
  isHighlighted?: boolean;
}

interface Props {
  paddles: PaddlePoint[];
}

const PALETTE = [
  "90, 157, 249",
  "251, 191, 36",
  "52, 211, 153",
  "248, 113, 113",
  "167, 139, 250",
  "251, 146, 60",
];

export default function SeriesFeelMap({ paddles }: Props) {
  const size  = 400;
  const pad   = 50;
  const inner = size - pad * 2;

  if (!paddles.length) return null;

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
    >
      <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--flip-text-muted)" }}>
        Feel Map
      </p>
      <p className="text-2xl font-black tracking-tight mb-1" style={{ color: "var(--flip-text-head)" }}>
        All Shapes in This Series
      </p>
      <p className="text-sm mb-5 leading-relaxed" style={{ color: "var(--flip-text-muted)" }}>
        Contact feel mapped across the dense↔hollow and buttery↔crisp axes.
      </p>

      {/* Legend — shape + name per paddle */}
      <div className="flex flex-wrap gap-3 mb-5">
        {paddles.map((p, i) => {
          const color = PALETTE[i % PALETTE.length];
          const label = `${p.shape} ${p.name}`;
          return (
            <div key={`${p.shape}-${p.name}-${i}`} className="flex items-center gap-1.5">
              <div
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ background: `rgb(${color})`, boxShadow: p.isHighlighted ? `0 0 0 2px rgba(${color},0.3)` : "none" }}
              />
              <span
                className="text-xs"
                style={{
                  color: p.isHighlighted ? "var(--flip-text-head)" : "var(--flip-text-muted)",
                  fontWeight: p.isHighlighted ? 800 : 600,
                }}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex justify-center">
        <div style={{ width: "100%" }} className="md:max-w-[540px]">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            aria-label="Series feel map"
            style={{ overflow: "visible", width: "100%", height: "auto", display: "block" }}
          >
            {/* Outer border */}
            <rect x={pad} y={pad} width={inner} height={inner}
              fill="none" rx={4}
              style={{ stroke: "var(--feelmap-border)", strokeWidth: 1 }} />

            {/* Grid lines */}
            {[1, 2, 3].map((i) => {
              const v = i * (inner / 4);
              return (
                <g key={i}>
                  <line x1={pad + v} y1={pad} x2={pad + v} y2={pad + inner}
                    style={{ stroke: "var(--feelmap-grid)", strokeWidth: 1 }} />
                  <line x1={pad} y1={pad + v} x2={pad + inner} y2={pad + v}
                    style={{ stroke: "var(--feelmap-grid)", strokeWidth: 1 }} />
                </g>
              );
            })}

            {/* Center crosshairs */}
            <line x1={pad + inner / 2} y1={pad} x2={pad + inner / 2} y2={pad + inner}
              strokeDasharray="4,3" style={{ stroke: "var(--feelmap-cross)", strokeWidth: 1 }} />
            <line x1={pad} y1={pad + inner / 2} x2={pad + inner} y2={pad + inner / 2}
              strokeDasharray="4,3" style={{ stroke: "var(--feelmap-cross)", strokeWidth: 1 }} />

            {/* Axis labels — matches PaddleFeelMap exactly */}
            <text x={pad + inner / 2} y={pad - 14} textAnchor="middle" fontSize={12}
              fontWeight="800" letterSpacing="0.14em"
              style={{ fill: "var(--feelmap-axis)" }}
              fontFamily="ui-monospace,monospace">CRISP</text>
            <text x={pad + inner / 2} y={pad + inner + 22} textAnchor="middle" fontSize={12}
              fontWeight="800" letterSpacing="0.14em"
              style={{ fill: "var(--feelmap-axis)" }}
              fontFamily="ui-monospace,monospace">BUTTERY</text>
            <text x={pad + 5} y={pad + inner / 2 + 4} textAnchor="start" fontSize={10}
              fontWeight="800" letterSpacing="0.08em"
              style={{ fill: "var(--feelmap-axis)" }}
              fontFamily="ui-monospace,monospace">DENSE</text>
            <text x={pad + inner - 5} y={pad + inner / 2 + 4} textAnchor="end" fontSize={10}
              fontWeight="800" letterSpacing="0.08em"
              style={{ fill: "var(--feelmap-axis)" }}
              fontFamily="ui-monospace,monospace">HOLLOW</text>

            {/* Paddle dots — shape label above, colored dot with white ring on highlight */}
            {paddles.map((p, i) => {
              const cx = pad + ((p.feelX + 1) / 2) * inner;
              const cy = pad + ((1 - p.feelY) / 2) * inner;
              const color = PALETTE[i % PALETTE.length];
              const r = p.isHighlighted ? 9 : 7;
              return (
                <g key={`${p.shape}-${p.name}-${i}`}>
                  <circle cx={cx} cy={cy} r={r + 5} fill={`rgba(${color},0.12)`} />
                  <circle cx={cx} cy={cy} r={r} fill={`rgb(${color})`} />
                  {p.isHighlighted && (
                    <circle cx={cx} cy={cy} r={r + 2} fill="none" stroke="#ffffff" strokeWidth={1.5} />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Axis legend */}
      <div className="flex justify-between mt-3 text-xs font-medium" style={{ color: "var(--flip-text-faint)" }}>
        <span>Dense = Solid impact, firm feel, & tight high pitch</span>
        <span>Hollow = Airy impact, open feel, & deep thonky pitch</span>
      </div>
      <div className="flex justify-between mt-1 text-xs font-medium" style={{ color: "var(--flip-text-faint)" }}>
        <span>Crisp = Quick, snappy rebound</span>
        <span>Buttery = Smooth, longer dwell-time</span>
      </div>
    </div>
  );
}
