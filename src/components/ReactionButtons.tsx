"use client";

import { useEffect, useState } from "react";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { useReactions } from "@/hooks/useReactions";
import { supabase } from "@/lib/supabaseClient";

// ─────────────────────────────────────────────────────────────────────────────
//  ReactionButtons — used on the paddle DETAIL page, below star ratings.
//  Larger and slightly more prominent than the PaddleCard VotePill, but the
//  same shape (single combined teal-outlined pill with thumbs up | thumbs
//  down + counts). Counts are live: thumbs-up reads from paddle_hearts
//  (existing), thumbs-down from paddle_dislikes (requires the migration in
//  supabase/migrations/2026-06-12_paddle_dislikes.sql — until that runs
//  in Supabase, the down count stays at 0).
// ─────────────────────────────────────────────────────────────────────────────

export default function ReactionButtons({ paddleId }: { paddleId: string }) {
  const { reaction, toggle } = useReactions(paddleId);
  const [upCount,   setUpCount]   = useState(0);
  const [downCount, setDownCount] = useState(0);

  // Per-paddle live counts. Fetched once on mount, then nudged by the
  // hearts-updated / dislikes-updated CustomEvents the hook fires, so the
  // numbers move the moment the user taps (no full refetch needed).
  useEffect(() => {
    let alive = true;

    async function loadCounts() {
      const [{ count: up }, { count: down }] = await Promise.all([
        supabase.from("paddle_hearts").select("paddle_id", { count: "exact", head: true }).eq("paddle_id", paddleId),
        supabase.from("paddle_dislikes").select("paddle_id", { count: "exact", head: true }).eq("paddle_id", paddleId)
          .then((r) => r.error ? { count: 0 } : r), // graceful fallback if table missing
      ]);
      if (alive) {
        setUpCount(up ?? 0);
        setDownCount(down ?? 0);
      }
    }
    loadCounts();

    function onHearts(e: Event) {
      const detail = (e as CustomEvent).detail;
      if (detail?.paddleId === paddleId) setUpCount((c) => Math.max(0, c + (detail.delta ?? 0)));
    }
    function onDislikes(e: Event) {
      const detail = (e as CustomEvent).detail;
      if (detail?.paddleId === paddleId) setDownCount((c) => Math.max(0, c + (detail.delta ?? 0)));
    }
    window.addEventListener("hearts-updated", onHearts);
    window.addEventListener("dislikes-updated", onDislikes);
    return () => {
      alive = false;
      window.removeEventListener("hearts-updated", onHearts);
      window.removeEventListener("dislikes-updated", onDislikes);
    };
  }, [paddleId]);

  const isUp   = reaction === "heart";
  const isDown = reaction === "dislike";
  const [flickered, setFlickered] = useState(false);

  // Flicker the buttons once on first mount to draw attention
  useEffect(() => {
    const t = setTimeout(() => setFlickered(true), 600);
    const t2 = setTimeout(() => setFlickered(false), 1800);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);

  return (
    <>
      <style>{`
        @keyframes thumb-flicker {
          0%   { opacity: 1;    transform: scale(1); }
          20%  { opacity: 0.35; transform: scale(0.88); }
          50%  { opacity: 1;    transform: scale(1.18); }
          75%  { opacity: 0.55; transform: scale(0.95); }
          100% { opacity: 1;    transform: scale(1); }
        }
        .thumb-flicker { animation: thumb-flicker 0.55s ease-in-out forwards; }
      `}</style>
      <div
        className="inline-flex items-stretch rounded-full overflow-hidden text-sm font-bold tabular-nums"
        style={{
          border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.32 * var(--sk-k, 1)))",
          background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.19 * var(--sk-k, 1)))",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
        }}
      >
        <button
          onClick={() => toggle("heart")}
          aria-label={`Thumbs up. ${upCount} ${upCount === 1 ? "vote" : "votes"}.`}
          aria-pressed={isUp}
          className="inline-flex items-center gap-2 px-4 py-2.5 transition-colors active:scale-[0.97]"
          style={{
            color: isUp ? "var(--sk-a, #0a64bc)" : "var(--flip-text-muted)",
            background: isUp ? "rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))" : "transparent",
          }}
        >
          <ThumbsUp
            className={`w-4 h-4 ${flickered && !isUp && !isDown ? "thumb-flicker" : ""}`}
            strokeWidth={2}
            fill={isUp ? "currentColor" : "none"}
          />
          <span>{upCount}</span>
        </button>

        <span aria-hidden style={{ width: 1, background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.32 * var(--sk-k, 1)))" }} />

        <button
          onClick={() => toggle("dislike")}
          aria-label={`Thumbs down. ${downCount} ${downCount === 1 ? "vote" : "votes"}.`}
          aria-pressed={isDown}
          className="inline-flex items-center gap-2 px-4 py-2.5 transition-colors active:scale-[0.97]"
          style={{
            color: isDown ? "var(--sk-a, #fb7185)" : "var(--flip-text-muted)",
            background: isDown ? "rgba(251,113,133,0.12)" : "transparent",
          }}
        >
          <ThumbsDown
            className={`w-4 h-4 ${flickered && !isUp && !isDown ? "thumb-flicker" : ""}`}
            style={{ animationDelay: flickered ? "150ms" : undefined }}
            strokeWidth={2}
            fill={isDown ? "currentColor" : "none"}
          />
          <span>{downCount}</span>
        </button>
      </div>
    </>
  );
}
