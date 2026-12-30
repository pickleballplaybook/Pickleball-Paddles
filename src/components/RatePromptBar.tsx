"use client";

import { useState, useEffect } from "react";
import { Star } from "lucide-react";

interface Props {
  paddleId: string;
  paddleName: string;
}

function getRatingKey(paddleId: string) {
  return `paddle_rating_${paddleId}`;
}

export default function RatePromptBar({ paddleId, paddleName }: Props) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Don't show if already rated
    const stored = localStorage.getItem(getRatingKey(paddleId));
    if (stored) return;

    function handleScroll() {
      const scrolled = window.scrollY + window.innerHeight;
      const total = document.documentElement.scrollHeight;
      if (scrolled / total >= 0.55) {
        // Check again in case they rated while scrolling
        const rated = localStorage.getItem(getRatingKey(paddleId));
        if (!rated) setVisible(true);
        window.removeEventListener("scroll", handleScroll);
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [paddleId]);

  if (!visible || dismissed) return null;

  function handleClick() {
    const el = document.getElementById("paddle-star-rating");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      // Brief pulse effect on the stars
      el.style.transition = "background 0.3s";
      el.style.background = "rgba(var(--sk-a-rgb, 255,248,0), calc(0.12 * var(--sk-k, 1)))";
      el.style.borderRadius = "12px";
      el.style.padding = "10px";
      setTimeout(() => {
        el.style.background = "";
        el.style.padding = "";
      }, 1200);
    }
    setDismissed(true);
  }

  return (
    <div
      className="fixed bottom-0 inset-x-0 md:hidden z-50 pb-safe"
      style={{
        paddingBottom: "max(env(safe-area-inset-bottom, 0px), 8px)",
        animation: "slideUpBar 0.35s cubic-bezier(0.34,1.56,0.64,1) forwards",
      }}
    >
      <style>{`
        @keyframes slideUpBar {
          from { transform: translateY(100%); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
      `}</style>
      <div
        className="mx-3 mb-3 rounded-2xl flex items-center justify-between gap-3 px-5 py-3.5"
        style={{
          background: "linear-gradient(135deg, var(--sk-ink, #1a2235) 0%, var(--sk-ink, #0f1829) 100%)",
          border: "1px solid rgba(var(--sk-a-rgb, 255,248,0), calc(0.25 * var(--sk-k, 1)))",
          boxShadow: "0 -4px 24px rgba(0,0,0,0.5), 0 0 0 1px rgba(var(--sk-glow-rgb, 255,248,0), 0.1)",
        }}
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="flex gap-0.5 flex-shrink-0">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} className="w-4 h-4" strokeWidth={0} style={{ fill: "rgba(var(--sk-dim-rgb, 255,248,0), 0.35)", color: "rgba(var(--sk-dim-rgb, 255,248,0), 0.35)" }} />
            ))}
          </div>
          <p className="text-xs font-semibold truncate" style={{ color: "var(--flip-text-head)" }}>
            Rate the {paddleName}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleClick}
            className="px-4 py-2 rounded-xl text-sm font-bold active:scale-95 transition-transform"
            style={{ background: "var(--sk-fill, #fff800)", color: "#000" }}
          >
            Rate it
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="text-xs px-2 py-2 opacity-50 hover:opacity-80 transition-opacity"
            style={{ color: "var(--flip-text-muted)" }}
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
