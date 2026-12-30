"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";

export default function TopBar() {
  const [dismissed, setDismissed] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Measure the full wrapper (status-bar fix + banner) so --topbar-h is always correct
  useEffect(() => {
    function sync() {
      const h = dismissed ? 0 : (wrapperRef.current?.offsetHeight ?? 0);
      document.documentElement.style.setProperty("--topbar-h", `${h}px`);
    }
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [dismissed]);

  if (dismissed) return null;

  return (
    <div ref={wrapperRef}>
      {/* Announcement banner */}
      <div
        className="relative overflow-hidden"
        style={{
          background: "#171717",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <div
          className="relative mx-auto text-center"
          style={{ maxWidth: "900px", padding: "11px 48px" }}
        >
          <p
            className="md:text-[13px] text-[12px]"
            style={{ margin: 0, fontWeight: 500, lineHeight: 1.3, color: "rgba(255,255,255,0.80)" }}
          >
            The most effective app for leveling up your pickleball game.{" "}
            <a
              href="https://pbdrills.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5"
              style={{ fontWeight: 700, color: "var(--sk-a, #ffdddf)", textDecoration: "underline", textUnderlineOffset: "2px" }}
            >
              Try the app →
            </a>
          </p>
        </div>

        {/* Dismiss */}
        <button
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
          className="absolute top-1/2 -translate-y-1/2 right-3 md:right-4"
          style={{ color: "rgba(255,255,255,0.35)", background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.8)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.35)"; }}
        >
          <X className="w-4 h-4 md:w-5 md:h-5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
