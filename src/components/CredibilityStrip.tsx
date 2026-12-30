"use client";

import { useState } from "react";
import Link from "next/link";

const VIDEO_ID = "59VuUzSHGLY"; // J6CR M105 first on-court review

const PILLARS = [
  {
    num: "01",
    label: "Power",
    desc: "Drive speed, cross-court penetration, and ball exit velocity — tested in live rallies.",
  },
  {
    num: "02",
    label: "Spin",
    desc: "Real RPM generation on topspin drives and slice shots, evaluated over dozens of reps.",
  },
  {
    num: "03",
    label: "Control",
    desc: "Dink consistency, reset reliability, and third-shot drop feel at the kitchen.",
  },
  {
    num: "04",
    label: "Pop",
    desc: "Overhead punch, volley crispness, and put-away confidence under match pressure.",
  },
  {
    num: "05",
    label: "Hand Speed",
    desc: "How the paddle feels in ATP exchanges, speed-ups, and counter-attacks at the line.",
  },
];

export default function CredibilityStrip() {
  const [videoLoaded, setVideoLoaded] = useState(false);

  return (
    <section
      className="container-xl py-10 md:py-14"
      aria-label="Testing methodology"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-stretch">

        {/* ── Left: credibility card ── */}
        <div
          className="rounded-2xl p-6 md:p-8 flex flex-col"
          style={{
            background: "linear-gradient(135deg, #060d1c 0%, #0a1526 100%)",
            border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.18 * var(--sk-k, 1)))",
          }}
        >
          <h2
            className="text-2xl md:text-3xl font-black tracking-tight mb-1"
            style={{ color: "#fff", lineHeight: 1.2 }}
          >
            Tested on court.
          </h2>
          <h2
            className="text-2xl md:text-3xl font-black tracking-tight mb-6"
            style={{ color: "var(--sk-a, #5a9df9)", lineHeight: 1.2 }}
          >
            Not just on paper.
          </h2>

          {/* 3-column top pillars */}
          <div className="grid grid-cols-3 gap-4 mb-5">
            {PILLARS.slice(0, 3).map((p) => (
              <div key={p.num}>
                <div
                  className="text-3xl font-black mb-2"
                  style={{
                    color: "var(--sk-a, #5a9df9)",
                    fontFamily: "var(--font-jetbrains-mono)",
                    lineHeight: 1,
                  }}
                >
                  {p.num}
                </div>
                <div className="text-sm font-bold mb-1" style={{ color: "#fff" }}>
                  {p.label}
                </div>
                <div
                  className="text-xs leading-relaxed"
                  style={{ color: "rgba(255,255,255,0.45)" }}
                >
                  {p.desc}
                </div>
              </div>
            ))}
          </div>

          {/* Divider */}
          <div
            className="mb-5"
            style={{ height: 1, background: "rgba(255,255,255,0.08)" }}
          />

          {/* Bottom 2 pillars — inline */}
          <div className="flex flex-wrap gap-x-6 gap-y-3 mb-6">
            {PILLARS.slice(3).map((p) => (
              <div key={p.num} className="flex items-start gap-2 max-w-[200px]">
                <span
                  className="text-xs font-black flex-shrink-0 mt-0.5"
                  style={{
                    color: "var(--sk-a, #5a9df9)",
                    fontFamily: "var(--font-jetbrains-mono)",
                    letterSpacing: "0.05em",
                  }}
                >
                  {p.num}
                </span>
                <div>
                  <span
                    className="text-xs font-bold"
                    style={{ color: "rgba(255,255,255,0.8)" }}
                  >
                    {p.label}
                  </span>
                  <span
                    className="text-xs ml-1.5"
                    style={{ color: "rgba(255,255,255,0.4)" }}
                  >
                    — {p.desc}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="mt-auto flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/Austin-head-shot.png"
              alt="Austin Hardy"
              className="w-8 h-8 rounded-full object-cover flex-shrink-0"
              style={{ border: "2px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.4 * var(--sk-k, 1)))" }}
            />
            <div>
              <p className="text-xs font-bold" style={{ color: "rgba(255,255,255,0.85)" }}>
                Austin Hardy
              </p>
              <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.4)" }}>
                PPR Certified Pro · 12+ years coaching
              </p>
            </div>
            <Link
              href="/how-we-test"
              className="ml-auto text-[10px] font-bold uppercase tracking-widest transition-opacity hover:opacity-70"
              style={{ color: "var(--sk-a, #5a9df9)", letterSpacing: "0.12em" }}
            >
              How we test →
            </Link>
          </div>
        </div>

        {/* ── Right: on-court video embed ── */}
        <div
          className="relative rounded-2xl overflow-hidden"
          style={{ minHeight: 280, background: "#000" }}
        >
          {!videoLoaded ? (
            <button
              onClick={() => setVideoLoaded(true)}
              className="w-full h-full absolute inset-0 group flex items-center justify-center"
              aria-label="Play on-court paddle testing video"
            >
              {/* Thumbnail */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://i.ytimg.com/vi/${VIDEO_ID}/maxresdefault.jpg`}
                alt="Austin Hardy testing the Honolulu J6CR M105 on court"
                className="w-full h-full object-cover absolute inset-0"
              />
              {/* Overlay */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.15) 60%, transparent 100%)",
                }}
              />
              {/* Play button */}
              <div
                className="relative z-10 w-16 h-16 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-200"
                style={{
                  background: "rgba(255,255,255,0.92)",
                  boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
                }}
              >
                <svg
                  className="w-6 h-6 ml-1"
                  viewBox="0 0 24 24"
                  fill="#0a1526"
                  aria-hidden
                >
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              {/* Caption */}
              <div className="absolute bottom-4 left-5 right-5 z-10">
                <p
                  className="text-xs font-bold uppercase tracking-widest mb-0.5"
                  style={{ color: "var(--sk-a, #5a9df9)" }}
                >
                  On-Court Review
                </p>
                <p className="text-sm font-semibold text-white">
                  Honolulu J6CR M105 — Full Breakdown
                </p>
              </div>
            </button>
          ) : (
            <iframe
              src={`https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1&rel=0`}
              title="Honolulu J6CR M105 on-court review"
              className="absolute inset-0 w-full h-full"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          )}
        </div>
      </div>
    </section>
  );
}
