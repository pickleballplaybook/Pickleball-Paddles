"use client";

import { useRef, useState, useCallback, useEffect } from "react";

interface Props {
  exteriorImage: string;
  xrayImage: string;
  alt: string;
  /** Inline card mode — renders without the full-width section wrapper */
  compact?: boolean;
  /** Scale factor for the exterior product image. Default 1.9. Tune per-paddle for alignment. */
  exteriorScale?: number;
}

export default function XraySlider({ exteriorImage, xrayImage, alt, compact, exteriorScale = 1.9 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pct, setPct] = useState(50);
  const dragging = useRef(false);

  const updatePct = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(2, Math.min(clientX - rect.left, rect.width - 2));
    setPct((x / rect.width) * 100);
  }, []);

  useEffect(() => {
    const onUp = () => { dragging.current = false; };
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchend", onUp);
    };
  }, []);

  const slider = (
    <div>
      {/* Header */}
      <div className={compact ? "mb-4" : "text-center mb-8"}>
        <p
          className="text-[11px] font-extrabold uppercase tracking-[0.25em] mb-2"
          style={{ color: "var(--flip-text-muted)" }}
        >
          X-Ray View
        </p>
        <h2
          className={`font-extrabold tracking-tight uppercase ${compact ? "text-lg" : "text-2xl md:text-3xl text-center"}`}
          style={{ color: "var(--flip-text-head)", letterSpacing: "0.04em" }}
        >
          Slide to See What&apos;s Inside
        </h2>
      </div>

      {/* Slider */}
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-3xl select-none"
        style={{
          aspectRatio: "1 / 1",
          maxWidth: compact ? 440 : 520,
          width: "100%",
          margin: "0 auto",
          cursor: "ew-resize",
          background: "var(--flip-bg)",
          border: "1px solid var(--flip-card-border)",
          boxShadow: "0 8px 40px rgba(0,0,0,0.25)",
        }}
        onMouseDown={(e) => { dragging.current = true; updatePct(e.clientX); }}
        onMouseMove={(e) => { if (dragging.current) updatePct(e.clientX); }}
        onTouchStart={(e) => { dragging.current = true; updatePct(e.touches[0].clientX); }}
        onTouchMove={(e) => { if (dragging.current) updatePct(e.touches[0].clientX); }}
      >
        {/* X-ray image (base layer — right side, fills frame naturally) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={xrayImage}
          alt={`${alt} interior x-ray`}
          draggable={false}
          className="absolute inset-0 w-full h-full object-contain p-2"
        />

        {/* Exterior image (top layer — left side).
            Clip is on the wrapper div so it applies to the final painted output
            (post-transform), keeping the divider line in perfect alignment
            with the scaled image at every slider position. */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={exteriorImage}
            alt={alt}
            draggable={false}
            className="absolute inset-0 w-full h-full object-contain"
            style={{
              transform: `scale(${exteriorScale})`,
              transformOrigin: "50% 20%",
            }}
          />
        </div>

        {/* Divider line */}
        <div
          className="absolute top-0 bottom-0 w-px pointer-events-none"
          style={{
            left: `${pct}%`,
            transform: "translateX(-50%)",
            background: "rgba(255,255,255,0.7)",
            boxShadow: "0 0 8px rgba(0,0,0,0.4)",
          }}
        />

        {/* Handle */}
        <div
          className="absolute top-1/2 flex items-center justify-center font-bold text-sm pointer-events-none"
          style={{
            left: `${pct}%`,
            transform: "translate(-50%, -50%)",
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: "#ffffff",
            color: "#000000",
            boxShadow: "0 2px 16px rgba(0,0,0,0.45)",
            fontSize: 16,
            letterSpacing: "-0.05em",
          }}
        >
          {"<>"}
        </div>

        {/* Labels */}
        <span
          className="absolute bottom-4 left-4 text-[10px] font-extrabold uppercase tracking-widest pointer-events-none"
          style={{
            color: "rgba(255,255,255,0.75)",
            opacity: pct < 20 ? 0 : 1,
            transition: "opacity 0.2s",
            textShadow: "0 1px 4px rgba(0,0,0,0.6)",
          }}
        >
          Exterior
        </span>
        <span
          className="absolute bottom-4 right-4 text-[10px] font-extrabold uppercase tracking-widest pointer-events-none"
          style={{
            color: "rgba(255,255,255,0.75)",
            opacity: pct > 80 ? 0 : 1,
            transition: "opacity 0.2s",
            textShadow: "0 1px 4px rgba(0,0,0,0.6)",
          }}
        >
          Interior
        </span>
      </div>

      <p
        className={`text-xs mt-4 ${compact ? "" : "text-center"}`}
        style={{ color: "var(--flip-text-muted)" }}
      >
        Drag the handle to reveal the internal construction
      </p>
    </div>
  );

  if (compact) {
    return (
      <div
        className="rounded-2xl p-5"
        style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
      >
        {slider}
      </div>
    );
  }

  return (
    <section style={{ background: "var(--flip-bg-card)", borderTop: "1px solid var(--flip-card-border)" }}>
      <div className="container-xl py-14">
        {slider}
      </div>
    </section>
  );
}
