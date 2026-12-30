"use client";

import { useEffect, useRef, useState } from "react";
import { ThumbsUp, ThumbsDown, Eye } from "lucide-react";
import { useReactions } from "@/hooks/useReactions";

// ── Global flicker singleton ──────────────────────────────────────────────────
// All card instances register a callback. The FIRST card that enters the
// viewport fires every registered callback simultaneously (including cards
// that are on-screen but haven't individually triggered yet). After that,
// the flag is locked so scrolling to new paddles never re-triggers.
let globalFlickerFired = false;
const flickerCallbacks = new Set<() => void>();

function registerCallback(cb: () => void): () => void {
  flickerCallbacks.add(cb);
  return () => { flickerCallbacks.delete(cb); };
}

function fireAllFlickers() {
  if (globalFlickerFired) return;
  globalFlickerFired = true;
  flickerCallbacks.forEach((cb) => cb());
  flickerCallbacks.clear();
}
// ─────────────────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

interface Props {
  slug: string;
  paddleId: string;
  heartCount?: number;
  dislikeCount?: number;
}

export default function PaddleCardMeta({ slug, paddleId, heartCount = 0, dislikeCount = 0 }: Props) {
  const [lit, setLit] = useState(false);
  const [litDown, setLitDown] = useState(false);
  const [views, setViews] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const viewsReady = useRef(false);
  const inView = useRef(false);

  const { reaction, toggle } = useReactions(paddleId);
  const [localHeartCount, setLocalHeartCount] = useState(heartCount);
  const [localDislikeCount, setLocalDislikeCount] = useState(dislikeCount);

  // Sync when parent loads Supabase counts (props update after initial 0 render)
  useEffect(() => { setLocalHeartCount(heartCount); }, [heartCount]);
  useEffect(() => { setLocalDislikeCount(dislikeCount); }, [dislikeCount]);

  // Single deliberate pop: thumbs-up fires first, thumbs-down follows 220ms later.
  // Scale + yellow fill + glow — motion + color together are far more visible than
  // rapid color-only flickers. Yellow reads "value/reward", not "error".
  function runFlicker() {
    setTimeout(() => setLit(true),     80);
    setTimeout(() => setLit(false),   650);
    setTimeout(() => setLitDown(true), 300);
    setTimeout(() => setLitDown(false), 870);
  }

  // Register with the global singleton on mount
  useEffect(() => {
    return registerCallback(runFlicker);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch views — once ready, trigger global flicker if first card in view.
  // 400ms delay gives all visible cards time to finish their view fetches
  // before the global flicker fires, so counts are visible when it animates.
  useEffect(() => {
    fetch(`/api/views?slug=${encodeURIComponent(slug)}&type=paddle`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.count === "number") setViews(d.count);
        viewsReady.current = true;
        if (inView.current) setTimeout(fireAllFlickers, 400);
      })
      .catch(() => {
        viewsReady.current = true;
        if (inView.current) setTimeout(fireAllFlickers, 400);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // IntersectionObserver — fires global flicker if views already loaded
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !inView.current) {
          inView.current = true;
          observer.disconnect();
          if (viewsReady.current) setTimeout(fireAllFlickers, 400);
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleHeart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const wasHearted = reaction === "heart";
    const wasDisliked = reaction === "dislike";
    toggle("heart");
    setLocalHeartCount((c) => (wasHearted ? c - 1 : c + 1));
    if (wasDisliked) setLocalDislikeCount((c) => c - 1);
  };

  const handleDislike = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const wasDisliked = reaction === "dislike";
    const wasHearted = reaction === "heart";
    toggle("dislike");
    setLocalDislikeCount((c) => (wasDisliked ? c - 1 : c + 1));
    if (wasHearted) setLocalHeartCount((c) => c - 1);
  };

  const heartActive = reaction === "heart";
  const dislikeActive = reaction === "dislike";

  const idleColor   = "var(--flip-text-muted)";
  const activeColor = "var(--card-active-fill, #ffffff)";
  const flashColor  = "var(--thumb-flash, var(--sk-a, #fff800))";

  const heartColor    = heartActive   ? activeColor : (lit     ? flashColor : idleColor);
  const dislikeColor  = dislikeActive ? activeColor : (litDown ? flashColor : idleColor);
  const heartFill     = heartActive   ? activeColor : (lit     ? flashColor : "none");
  const dislikeFill   = dislikeActive ? activeColor : (litDown ? flashColor : "none");

  return (
    <div ref={ref} className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
      {/* Thumbs up */}
      <button onClick={handleHeart} className="flex items-center gap-0.5 sm:gap-1" aria-label="Thumbs up">
        <ThumbsUp
          className="w-5 h-5 sm:w-7 sm:h-7"
          strokeWidth={1.75}
          style={{
            color: heartColor,
            fill: heartFill,
            transform: (!heartActive && lit) ? "scale(1.4)" : "scale(1)",
            filter: (!heartActive && lit) ? "drop-shadow(0 0 7px var(--thumb-flash-glow, rgba(var(--sk-glow-rgb, 255,248,0), 0.75)))" : "none",
            transition: lit
              ? "transform 0.18s cubic-bezier(0.34,1.56,0.64,1), color 0.08s, fill 0.08s, filter 0.1s"
              : "transform 0.22s ease-out, color 0.15s, fill 0.15s, filter 0.2s",
          }}
        />
        <span className="text-xs sm:text-sm font-bold" style={{ color: heartColor, transition: "color 0.15s", minWidth: "1ch" }}>
          {localHeartCount > 0 ? fmt(localHeartCount) : ""}
        </span>
      </button>

      {/* Thumbs down */}
      <button onClick={handleDislike} className="flex items-center gap-0.5 sm:gap-1" aria-label="Thumbs down">
        <ThumbsDown
          className="w-5 h-5 sm:w-7 sm:h-7"
          strokeWidth={1.75}
          style={{
            color: dislikeColor,
            fill: dislikeFill,
            transform: (!dislikeActive && litDown) ? "scale(1.4)" : "scale(1)",
            filter: (!dislikeActive && litDown) ? "drop-shadow(0 0 7px var(--thumb-flash-glow, rgba(var(--sk-glow-rgb, 255,248,0), 0.75)))" : "none",
            transition: litDown
              ? "transform 0.18s cubic-bezier(0.34,1.56,0.64,1), color 0.08s, fill 0.08s, filter 0.1s"
              : "transform 0.22s ease-out, color 0.15s, fill 0.15s, filter 0.2s",
          }}
        />
        <span className="text-xs sm:text-sm font-bold" style={{ color: dislikeColor, transition: "color 0.15s", minWidth: "1ch" }}>
          {localDislikeCount > 0 ? fmt(localDislikeCount) : ""}
        </span>
      </button>

      {/* Views — only shown after loaded, hidden on smallest screens */}
      {views !== null && views > 0 && (
        <div className="hidden sm:flex items-center gap-0.5">
          <Eye className="w-4 h-4" strokeWidth={1.75} style={{ color: "var(--flip-text-muted)" }} />
          <span className="text-sm font-medium" style={{ color: "var(--flip-text-muted)" }}>
            {fmt(views)}
          </span>
        </div>
      )}
    </div>
  );
}
