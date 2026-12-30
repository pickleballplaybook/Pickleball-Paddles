"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import LabGrid from "./LabGrid";
import PaddleCanvas from "./PaddleCanvas";
import type { Paddle } from "@/types";

// ── Animated count-up number ──────────────────────────────────────────────────
function CountUp({
  target,
  duration = 1400,
  suffix = "",
}: {
  target: number;
  duration?: number;
  suffix?: string;
}) {
  const [current, setCurrent] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (target === 0) return;
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          const fps = 60;
          const totalFrames = Math.round((duration / 1000) * fps);
          let frame = 0;
          const timer = setInterval(() => {
            frame++;
            const progress = frame / totalFrames;
            // Ease-out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            const val = Math.round(eased * target);
            setCurrent(val);
            if (frame >= totalFrames) {
              setCurrent(target);
              clearInterval(timer);
            }
          }, 1000 / fps);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target, duration]);

  return (
    <span ref={ref}>
      {current}
      {suffix}
    </span>
  );
}

// ── Trust metric pill ─────────────────────────────────────────────────────────
function TrustMetric({
  value,
  label,
  isText = false,
}: {
  value: number | string;
  label: string;
  isText?: boolean;
}) {
  return (
    <div className="flex flex-col items-center sm:items-start gap-0.5">
      <div
        style={{
          fontFamily: "var(--font-jetbrains-mono)",
          fontSize: "clamp(1.3rem, 3vw, 1.75rem)",
          fontWeight: 700,
          lineHeight: 1,
          color: "var(--lab-text-primary)",
          letterSpacing: "-0.025em",
        }}
      >
        {isText ? (
          value
        ) : (
          <CountUp target={typeof value === "number" ? value : parseInt(String(value), 10)} />
        )}
      </div>
      <div
        style={{
          fontFamily: "var(--font-jetbrains-mono)",
          fontSize: "9px",
          fontWeight: 600,
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          color: "var(--lab-text-muted)",
        }}
      >
        {label}
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
interface LabHeroProps {
  totalPaddles: number;
  reviewedCount: number;
  brandCount: number;
  featuredPaddle?: Paddle | null;
}

export default function LabHero({
  totalPaddles,
  reviewedCount,
  brandCount,
  featuredPaddle,
}: LabHeroProps) {
  return (
    <section
      className="lab-section relative w-full overflow-hidden"
      style={{
        paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--topbar-h, 40px) + 64px + clamp(20px, 3vh, 48px))",
        paddingBottom: "clamp(0.75rem, 1.5vh, 1.25rem)",
      }}
      aria-label="Paddle Lab hero"
    >
      {/* Background grid + glows */}
      <LabGrid />

      {/* Bottom fade to next section */}
      <div
        className="absolute bottom-0 inset-x-0 pointer-events-none"
        style={{
          height: 90,
          background: "linear-gradient(to top, var(--lab-bg) 0%, transparent 100%)",
          zIndex: 2,
        }}
        aria-hidden
      />

      {/* Page content */}
      <div
        className="container-xl relative z-10 flex flex-col lg:grid lg:grid-cols-[1fr_480px] xl:grid-cols-[1fr_540px] gap-8 xl:gap-14 items-start"
        style={{
          paddingTop: 0,
          paddingBottom: "clamp(0.5rem, 1.5vh, 1.25rem)",
        }}
      >
        {/* ── LEFT: copy ────────────────────────────────────────────── */}
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left order-1">

          {/* H1 */}
          <h1
            className="lab-headline mb-5"
            style={{
              fontSize: "clamp(1.9rem, 5vw, 4.4rem)",
            }}
          >
            Find your perfect
            <br />
            <span style={{ color: "var(--lab-green-cta)" }}>Pickleball paddle.</span>
          </h1>

          {/* Subheadline */}
          <p
            className=""
            style={{
              fontFamily: "var(--font-inter)",
              fontSize: "clamp(0.95rem, 1.6vw, 1.1rem)",
              lineHeight: 1.6,
              color: "var(--lab-text-body)",
              maxWidth: "46ch",
              marginBottom: "clamp(1rem, 2.5vh, 1.75rem)",
            }}
          >
            Power, spin, control, pop, speed. We test every category on court before writing a word.{" "}
            Other reviewers tell you what&apos;s inside the paddle. We tell you how it actually plays.
          </p>

          {/* CTAs */}
          <div className="flex flex-row sm:flex-row gap-2 sm:gap-3 mb-3 sm:mb-4 w-full sm:w-auto">
            <Link
              href="/paddles"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 font-bold rounded-xl px-4 py-3 sm:px-8 sm:py-4 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              style={{
                background: "var(--sk-fill, #f5e642)",
                color: "#0a0c0d",
                fontSize: "0.875rem",
                letterSpacing: "0.02em",
                boxShadow: "0 0 32px rgba(var(--sk-glow-rgb, 245,230,66), 0.35), 0 4px 16px rgba(0,0,0,0.3)",
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                ["--tw-ring-color" as any]: "var(--sk-a, #f5e642)",
              }}
            >
              Find Your Perfect Paddle
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link
              href="/best-pickleball-paddles/weekly"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 font-semibold rounded-xl px-4 py-3 sm:px-8 sm:py-4 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              style={{
                background: "transparent",
                color: "var(--lab-text-primary)",
                border: "1.5px solid #4a4a4a",
                fontSize: "0.875rem",
                backdropFilter: "blur(8px)",
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                ["--tw-ring-color" as any]: "var(--lab-green)",
              }}
            >
              Explore Paddle Rankings
            </Link>
          </div>

          {/* Trust metrics — desktop only */}
          <div
            className="hidden sm:grid grid-cols-4 gap-x-3 sm:gap-x-6 gap-y-2 w-full"
            style={{
              borderTop: "1px solid var(--lab-border)",
              paddingTop: "clamp(0.75rem, 1.5vh, 1.5rem)",
            }}
          >
            <TrustMetric value={totalPaddles} label="Paddles" />
            <TrustMetric value={reviewedCount} label="Reviews" />
            <TrustMetric value={brandCount} label="Brands" />
            <TrustMetric value="PPR" label="Certified" isText />
          </div>

          {/* Austin chip — directly below stats */}
          <div className="hidden sm:flex justify-start mt-3">
            <div
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full"
              style={{ background: "rgba(var(--sk-a-rgb, 74,222,128), calc(0.07 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 74,222,128), calc(0.18 * var(--sk-k, 1)))" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/Austin-head-shot.png"
                alt="Austin Hardy"
                className="w-5 h-5 rounded-full object-cover flex-shrink-0"
              />
              <span
                style={{
                  fontFamily: "var(--font-jetbrains-mono)",
                  fontSize: "10px",
                  letterSpacing: "0.08em",
                  color: "var(--lab-text-muted)",
                }}
              >
                REVIEWED BY AUSTIN HARDY · PPR CERTIFIED PRO
              </span>
            </div>
          </div>
        </div>

        {/* ── RIGHT: paddle showcase ─────────────────────────────── */}
        <div
          className="relative order-2 w-full flex-shrink-0"
          style={{
            height: "clamp(320px, 40vw, 460px)",
            maxHeight: "58vh",
          }}
        >
          <PaddleCanvas featuredPaddle={featuredPaddle} />
        </div>
      </div>

      {/* Bottom rule */}
      <div
        className="absolute bottom-0 inset-x-0 h-px pointer-events-none"
        style={{
          background: "linear-gradient(90deg, transparent, var(--lab-border-accent) 30%, var(--lab-border-accent) 70%, transparent)",
          zIndex: 3,
        }}
        aria-hidden
      />
    </section>
  );
}
