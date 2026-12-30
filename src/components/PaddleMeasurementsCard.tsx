import type React from "react";
import type { Paddle } from "@/types";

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
  const span = BOTTOM - TOP;

  let handleJunctionY = BOTTOM - 0.35 * span;
  if (paddleLength && handleLength) {
    const t = parseFloat(paddleLength);
    const h = parseFloat(handleLength);
    if (!isNaN(t) && !isNaN(h) && t > 0) {
      handleJunctionY = BOTTOM - (h / t) * span;
    }
  }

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
  const lenX    = LEFT  - 0.5;
  const handleX = RIGHT - 8;
  const widthY  = TOP   - 7;
  const haloStyle = { stroke: "var(--flip-bg)", strokeWidth: 2.5 } as React.CSSProperties;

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

interface Props {
  paddle: Paddle;
}

export default function PaddleMeasurementsCard({ paddle }: Props) {
  if (!paddle.image) return null;

  return (
    <div
      className="rounded-2xl overflow-visible"
      style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
    >
      <div
        className="relative aspect-[4/5] flex items-center justify-center p-6"
        style={{ background: "var(--flip-bg)", borderRadius: "inherit", overflow: "visible" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={paddle.image}
          alt={`${paddle.brand} ${paddle.name}`}
          className="w-full h-full object-contain"
          style={{ filter: "drop-shadow(0 16px 40px rgba(0,0,0,0.65))" }}
        />
        <DimensionAnnotations
          paddleLength={paddle.paddleLength}
          paddleWidth={paddle.paddleWidth}
          handleLength={paddle.handleLength}
        />
      </div>
    </div>
  );
}
