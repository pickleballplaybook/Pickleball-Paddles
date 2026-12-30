"use client";

interface Props {
  feelX: number; // -1 = dense, 1 = hollow
  feelY: number; // -1 = soft,  1 = stiff
  paddleName: string;
}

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

// Position-sensitive descriptions. Each uses the actual X/Y intensity to pick
// between an extreme and a moderate reading of the same quadrant, so a paddle
// at (0.3, 0.4) stiff+hollow reads differently from one at (0.8, 0.8).
function getDesc(x: number, y: number): string {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const isHollow = x > 0.15;
  const isDense  = x < -0.15;
  const isStiff  = y > 0.15;
  const isSoft   = y < -0.15;
  const extreme  = ax > 0.5 && ay > 0.5;

  if (isStiff && isHollow) {
    if (extreme) {
      return "Barely any dwell — the ball departs the instant it arrives, with a sharp, airy crack. The liveliest, most demanding feel on the map. Fast and unforgiving of off-center contact.";
    }
    return "Bright and responsive with a lively pop. The face rebounds quickly and cleanly — good energy transfer on drives without crossing into the extreme snap of the top corner.";
  }
  if (isStiff && isDense) {
    if (extreme) {
      return "Firm and planted with a punishing, low-pitched thud. Zero acoustic resonance — just raw, direct impact. Authoritative and demanding.";
    }
    return "Firm, grounded contact with minimal acoustic feedback. Hits feel planted and controlled — not bouncy, just direct and stable.";
  }
  if (isSoft && isHollow) {
    if (extreme) {
      return "Deep ball pocketing followed by a surprisingly springy release. The face fully absorbs contact before snapping back — slow in, fast out. Plenty of give before the ball launches.";
    }
    return "Noticeable give before a lively rebound. The face cushions the ball then releases with an open, airy response — absorbs pace while still producing a live outbound shot.";
  }
  if (isSoft && isDense) {
    if (extreme) {
      return "Maximum dwell and absorption. The ball sinks deep before a muted, connected rebound — pillowy, forgiving, and nearly silent. The most cushioned feel on the map.";
    }
    return "Cushioned and muted. The ball spends time in the face before a soft, grounded rebound — connected feel with very little acoustic feedback.";
  }
  // Single-axis cases
  if (isStiff) return "Quick, snappy rebound off the paddle face.";
  if (isSoft)  return "Smooth, cushioned contact with a longer dwell-time.";
  if (isHollow) return "Airy impact, open feel, & deep thonky pitch.";
  if (isDense)  return "Solid impact, firm feel, & tight high pitch.";
  return "True center of the map. The most balanced contact sensation — neither snappy nor plush, neither bright nor muted.";
}

export default function PaddleFeelMap({ feelX, feelY, paddleName }: Props) {
  const size = 480;
  const pad  = 48;
  const inner = size - pad * 2;

  const cx = pad + ((feelX + 1) / 2) * inner;
  const cy = pad + ((1 - feelY) / 2) * inner;

  const xl = xLabel(feelX);
  const yl = yLabel(feelY);
  const quadrantLabel =
    yl === "Balanced" && xl === "Neutral" ? "Neutral Feel"
    : yl === "Balanced" ? xl
    : xl === "Neutral" ? yl
    : `${yl} · ${xl}`;

  const desc = getDesc(feelX, feelY);

  // The active quadrant's top-left corner (clamped to the grid)
  const qx = feelX >= 0 ? pad + inner / 2 : pad;
  const qy = feelY >= 0 ? pad : pad + inner / 2;
  // Focused yellow glow around the dot only
  const glowR = inner * 0.38;
  const uid = paddleName.replace(/[^a-zA-Z0-9]/g, "-");

  return (
    <div
      className="rounded-2xl p-5"
      style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
    >
      <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--flip-text-muted)" }}>
        Feel Map
      </p>

      <p className="text-2xl font-black tracking-tight mb-1" style={{ color: "var(--flip-text-head)" }}>
        {quadrantLabel}
      </p>
      <p className="text-sm leading-relaxed mb-5" style={{ color: "var(--flip-text-muted)" }}>
        {desc}
      </p>

      {/* Map — mobile: 320px, desktop: 540px */}
      <div className="flex justify-center">
        {/* Wrapper grows to 540px on md+ screens */}
        <div style={{ width: "100%", maxWidth: size }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          aria-label={`Feel map for ${paddleName}`}
          style={{ overflow: "hidden", width: "100%", height: "auto", display: "block" }}
        >
          <defs>
            {/* Focused yellow glow — small radius, stays near the dot */}
            <radialGradient id={`glow-${uid}`} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={glowR}>
              <stop offset="0%"   stopColor="var(--feelmap-dot)" stopOpacity="0.28" />
              <stop offset="45%"  stopColor="var(--feelmap-dot)" stopOpacity="0.10" />
              <stop offset="100%" stopColor="var(--feelmap-dot)" stopOpacity="0"   />
            </radialGradient>
            <clipPath id={`clip-${uid}`}>
              <rect x={pad} y={pad} width={inner} height={inner} />
            </clipPath>
          </defs>

          {/* Active quadrant — very subtle blue tint (brand color) */}
          <rect x={qx} y={qy} width={inner / 2} height={inner / 2}
            fill="rgba(var(--sk-a-rgb, 90,157,249), calc(0.07 * var(--sk-k, 1)))"
            clipPath={`url(#clip-${uid})`} />

          {/* Outer border */}
          <rect x={pad} y={pad} width={inner} height={inner}
            fill="none" rx={4}
            style={{ stroke: "var(--feelmap-border)", strokeWidth: 1 }} />

          {/* Focused yellow glow clipped to map */}
          <rect x={pad} y={pad} width={inner} height={inner}
            fill={`url(#glow-${uid})`}
            clipPath={`url(#clip-${uid})`} rx={4} />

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

          {/* Axis labels */}
          <text x={pad + inner / 2} y={pad - 12} textAnchor="middle" fontSize={12}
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

          {/* Reticle dot — yellow fill with brand-blue outer ring + tick marks */}
          {/* Outer tick lines (crosshair reticle style) */}
          <line x1={cx - 18} y1={cy} x2={cx - 10} y2={cy} stroke="var(--sk-a, #5a9df9)" strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
          <line x1={cx + 10} y1={cy} x2={cx + 18} y2={cy} stroke="var(--sk-a, #5a9df9)" strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
          <line x1={cx} y1={cy - 18} x2={cx} y2={cy - 10} stroke="var(--sk-a, #5a9df9)" strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
          <line x1={cx} y1={cy + 10} x2={cx} y2={cy + 18} stroke="var(--sk-a, #5a9df9)" strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
          {/* Outer ring — brand blue */}
          <circle cx={cx} cy={cy} r={9}   fill="none" stroke="var(--sk-a, #5a9df9)" strokeWidth={1.5} opacity={0.85} />
          {/* Inner dot — brand yellow */}
          <circle cx={cx} cy={cy} r={4.5} style={{ fill: "var(--feelmap-dot)" }} />
        </svg>
        </div>
      </div>

      {/* Axis legend — updated copy */}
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
