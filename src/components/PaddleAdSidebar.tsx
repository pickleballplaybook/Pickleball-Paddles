"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import { paddles as allPaddles, getTrending } from "@/data/paddles";
import { getTrendingPaddles, isTrendingExcluded, takeTopBySeriesDedup } from "@/lib/trending";
import { supabase } from "@/lib/supabaseClient";
import type { Paddle } from "@/types";

const AUTO_ADVANCE_MS = 15_000;

interface Props {
  excludeSlug?: string;
  fallback?: Paddle[];
}

function buildStaticList(excludeSlug?: string): Paddle[] {
  const candidates = getTrending(100).filter(
    (p) => p.image && !isTrendingExcluded(p.slug) && p.slug !== excludeSlug
  );
  return takeTopBySeriesDedup(candidates.map((p) => ({ paddle: p })), 20).map((t) => t.paddle);
}

function calcPrice(price: string, amountOff: string): { discounted: string | null; savePct: string | null } {
  if (!amountOff || amountOff === "$0" || amountOff === "") return { discounted: null, savePct: null };
  const base = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(base) || base <= 0) return { discounted: null, savePct: null };
  if (amountOff.endsWith("%")) {
    const pct = parseFloat(amountOff);
    if (isNaN(pct)) return { discounted: null, savePct: null };
    const d = base * (1 - pct / 100);
    if (d <= 0) return { discounted: null, savePct: null };
    return { discounted: `$${d.toFixed(2)}`, savePct: `${Math.round(pct)}%` };
  }
  const off = parseFloat(amountOff.replace(/[^0-9.]/g, ""));
  if (isNaN(off) || off <= 0) return { discounted: null, savePct: null };
  const d = base - off;
  if (d <= 0) return { discounted: null, savePct: null };
  return { discounted: `$${d.toFixed(2)}`, savePct: `${Math.round((off / base) * 100)}%` };
}

export default function PaddleAdSidebar({ excludeSlug, fallback }: Props) {
  const [list, setList] = useState<Paddle[]>(() => fallback ?? buildStaticList(excludeSlug));
  const [idx, setIdx] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Live trending data
  useEffect(() => {
    async function loadLive() {
      try {
        const [heartsRes, viewsRes] = await Promise.all([
          supabase.from("paddle_hearts").select("paddle_id, created_at"),
          fetch("/api/views/weighted?days=30", { cache: "no-store" })
            .then((r) => r.json())
            .catch(() => ({})),
        ]);
        const heartRecords = (heartsRes.data ?? []).map((row: { paddle_id: string; created_at: string }) => ({
          paddleId: row.paddle_id,
          createdAt: row.created_at,
        }));
        const viewCounts: Record<string, number> = viewsRes ?? {};
        const cutoff = Date.now() - 30 * 86400000;
        const filtered = heartRecords.filter(
          (h: { paddleId: string; createdAt: string }) => new Date(h.createdAt).getTime() >= cutoff
        );
        const allTrending = getTrendingPaddles(allPaddles, filtered, allPaddles.length);
        const scored = allTrending
          .map((t) => ({ ...t, views: viewCounts[t.paddle.slug] ?? 0 }))
          .sort((a, b) => b.views - a.views || b.weightedScore - a.weightedScore)
          .filter((t) => !isTrendingExcluded(t.paddle.slug))
          .filter((t) => t.paddle.image && t.paddle.slug !== excludeSlug);
        const top20 = takeTopBySeriesDedup(scored, 20).map((t) => t.paddle);
        if (top20.length >= 3) setList(top20);
      } catch {}
    }
    loadLive();
  }, [excludeSlug]);

  // 15-second auto-advance
  function startTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setIdx((i) => (i + 1) % list.length);
    }, AUTO_ADVANCE_MS);
  }

  useEffect(() => {
    if (list.length > 1) startTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.length]);

  function goTo(next: number) {
    setIdx(next);
    startTimer(); // reset timer on manual nav
  }

  if (!list.length) return null;

  const paddle = list[idx];
  const { discounted, savePct } = paddle.price && paddle.amountOff
    ? calcPrice(paddle.price, paddle.amountOff)
    : { discounted: null, savePct: null };

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center gap-2 mb-3">
        <TrendingUp className="w-3.5 h-3.5" style={{ color: "var(--sk-a, #5a9df9)" }} />
        <span
          className="text-[10px] font-bold uppercase tracking-widest"
          style={{ color: "var(--flip-text-muted)" }}
        >
          Trending Now
        </span>
      </div>

      {/* Portrait card — full link */}
      <Link
        href={`/paddles/${paddle.slug}`}
        className="group block rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
        style={{
          background: "var(--flip-bg-card)",
          border: "1px solid var(--flip-card-border)",
        }}
      >
        {/* Badge */}
        <div className="px-3 pt-3 pb-2">
          <span
            className="text-[9px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full"
            style={{
              background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.15 * var(--sk-k, 1)))",
              color: "var(--sk-a, #5a9df9)",
              border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.3 * var(--sk-k, 1)))",
            }}
          >
            TRENDING
          </span>
        </div>

        {/* Portrait image — tall, no inner box */}
        <div
          className="flex items-center justify-center overflow-hidden"
          style={{ height: 320 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={paddle.image}
            alt={paddle.name}
            className="h-full w-full object-contain px-6 group-hover:scale-[1.04] transition-transform duration-300"
            style={{ filter: "drop-shadow(0 12px 28px rgba(0,0,0,0.5))" }}
          />
        </div>

        {/* Info */}
        <div className="p-3 pt-2">
          <p
            className="text-[9px] font-extrabold uppercase tracking-[0.22em] mb-0.5"
            style={{ color: "var(--sk-a, #5a9df9)" }}
          >
            {paddle.brand}
          </p>
          <p
            className="font-extrabold text-sm leading-snug mb-2 line-clamp-2"
            style={{ color: "var(--flip-text-head)" }}
          >
            {paddle.name}
          </p>

          {/* Price / discount */}
          {paddle.price && (
            <div className="flex items-center gap-2 flex-wrap">
              {discounted ? (
                <>
                  <span
                    className="text-base font-extrabold tabular-nums line-through"
                    style={{ color: "var(--flip-text-muted)" }}
                  >
                    {paddle.price}
                  </span>
                  <span
                    className="text-base font-extrabold tabular-nums"
                    style={{ color: "var(--flip-text-head)" }}
                  >
                    {discounted}
                  </span>
                  {savePct && (
                    <span
                      className="text-[10px] font-extrabold px-1.5 py-0.5 rounded"
                      style={{ background: "rgba(var(--sk-a-rgb, 74,222,128), 0.12)", color: "var(--sk-a, #4ade80)" }}
                    >
                      Save {savePct}
                    </span>
                  )}
                </>
              ) : (
                <span
                  className="text-base font-extrabold tabular-nums"
                  style={{ color: "var(--flip-text-head)" }}
                >
                  {paddle.price}
                </span>
              )}
            </div>
          )}
        </div>
      </Link>

      {/* Nav arrows */}
      {list.length > 1 && (
        <div className="flex items-center justify-between mt-2.5 px-1">
          <button
            onClick={() => goTo((idx - 1 + list.length) % list.length)}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:scale-105"
            style={{
              background: "var(--flip-bg-card)",
              border: "1px solid var(--flip-card-border)",
            }}
            aria-label="Previous paddle"
          >
            <ChevronLeft className="w-4 h-4" style={{ color: "var(--flip-text-muted)" }} />
          </button>
          <span
            className="text-xs tabular-nums"
            style={{ color: "var(--flip-text-faint, rgba(255,255,255,0.3))" }}
          >
            {idx + 1} / {list.length}
          </span>
          <button
            onClick={() => goTo((idx + 1) % list.length)}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:scale-105"
            style={{
              background: "var(--flip-bg-card)",
              border: "1px solid var(--flip-card-border)",
            }}
            aria-label="Next paddle"
          >
            <ChevronRight className="w-4 h-4" style={{ color: "var(--flip-text-muted)" }} />
          </button>
        </div>
      )}
    </div>
  );
}
