"use client";

import { useEffect, useState } from "react";

interface TimeLeft {
  days: number;
  hours: number;
  mins: number;
  secs: number;
}

function getTimeLeft(launchAt: string): TimeLeft | null {
  const diff = new Date(launchAt).getTime() - Date.now();
  if (diff <= 0) return null;
  return {
    days:  Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    mins:  Math.floor((diff % 3600000)  / 60000),
    secs:  Math.floor((diff % 60000)    / 1000),
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

interface Props {
  launchAt: string;
  paddleName?: string;
}

export default function LaunchCountdown({ launchAt, paddleName }: Props) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);

  useEffect(() => {
    setTimeLeft(getTimeLeft(launchAt));
    const id = setInterval(() => setTimeLeft(getTimeLeft(launchAt)), 1000);
    return () => clearInterval(id);
  }, [launchAt]);

  if (!timeLeft) return null;

  const d = new Date(launchAt);
  const dateStr = d.toLocaleDateString("en-US", {
    timeZone: "America/Denver",
    month: "long",
    day: "numeric",
  });
  const timeStr = d.toLocaleTimeString("en-US", {
    timeZone: "America/Denver",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).replace(":00", "");

  const tiles = [
    { value: timeLeft.days,  label: "DAYS" },
    { value: timeLeft.hours, label: "HRS"  },
    { value: timeLeft.mins,  label: "MINS" },
    { value: timeLeft.secs,  label: "SECS" },
  ];

  return (
    <div
      className="relative rounded-2xl overflow-hidden px-6 py-7 md:px-10 md:py-9"
      style={{
        background: "var(--flip-bg-card)",
        border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.28 * var(--sk-k, 1)))",
        boxShadow: "0 0 48px rgba(var(--sk-glow-rgb, 90,157,249), 0.07)",
      }}
    >
      {/* Subtle top glow */}
      <div
        className="absolute inset-x-0 top-0 h-px pointer-events-none"
        style={{ background: "linear-gradient(90deg, transparent, rgba(var(--sk-a-rgb, 90,157,249), calc(0.5 * var(--sk-k, 1))) 50%, transparent)" }}
        aria-hidden
      />

      {/* Header */}
      <p
        className="text-center text-xs md:text-sm font-extrabold uppercase tracking-[0.22em] mb-7"
        style={{ color: "var(--sk-a, #60a5fa)" }}
      >
        Launching {dateStr} at {timeStr} MT
      </p>

      {/* Tiles */}
      <div className="flex justify-center gap-3 md:gap-5">
        {tiles.map(({ value, label }) => (
          <div key={label} className="flex flex-col items-center gap-2">
            <div
              className="flex items-center justify-center rounded-xl"
              style={{
                width:  "clamp(62px, 16vw, 92px)",
                height: "clamp(62px, 16vw, 92px)",
                background: "var(--flip-bg)",
                border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.18 * var(--sk-k, 1)))",
                fontFamily: "var(--font-jetbrains-mono, ui-monospace, monospace)",
                fontSize: "clamp(1.6rem, 5vw, 2.6rem)",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "var(--flip-text-head)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              {pad(value)}
            </div>
            <span
              className="text-[9px] font-extrabold uppercase tracking-[0.22em]"
              style={{ color: "var(--flip-text-muted)" }}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      {paddleName && (
        <p
          className="text-center text-sm mt-7"
          style={{ color: "var(--flip-text-muted)" }}
        >
          The {paddleName} goes live in...
        </p>
      )}
    </div>
  );
}
