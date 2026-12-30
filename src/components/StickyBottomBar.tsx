"use client";

import Link from "next/link";
import { ExternalLink, ThumbsUp, ThumbsDown } from "lucide-react";
import AffiliateBuyButton from "@/components/AffiliateBuyButton";
import { formatLaunchButtonLabel } from "@/lib/launchStatus";
import { useReactions } from "@/hooks/useReactions";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Props {
  name: string;
  brand: string;
  price?: string;
  discountLink?: string;
  slug: string;
  code?: string;
  preLaunch?: boolean;
  launchAt?: string;
  paddleId?: string;
  /** The paddle's own buy-button color. */
  buyStyle?: React.CSSProperties;
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function ReactionButtons({ paddleId }: { paddleId: string }) {
  const { reaction, toggle } = useReactions(paddleId);
  const [hearts, setHearts] = useState(0);
  const [dislikes, setDislikes] = useState(0);

  useEffect(() => {
    supabase
      .from("paddle_hearts")
      .select("reaction_type")
      .eq("paddle_id", paddleId)
      .then(({ data }) => {
        const rows = data ?? [];
        setHearts(rows.filter((r: { reaction_type: string }) => r.reaction_type === "heart").length);
        setDislikes(rows.filter((r: { reaction_type: string }) => r.reaction_type === "dislike").length);
      });
  }, [paddleId]);

  const heartActive = reaction === "heart";
  const dislikeActive = reaction === "dislike";

  const handleHeart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const wasHearted = reaction === "heart";
    const wasDisliked = reaction === "dislike";
    toggle("heart");
    setHearts((c) => (wasHearted ? c - 1 : c + 1));
    if (wasDisliked) setDislikes((c) => c - 1);
  };

  const handleDislike = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const wasDisliked = reaction === "dislike";
    const wasHearted = reaction === "heart";
    toggle("dislike");
    setDislikes((c) => (wasDisliked ? c - 1 : c + 1));
    if (wasHearted) setHearts((c) => c - 1);
  };

  const idleColor = "var(--flip-text-muted)";
  const activeColor = "var(--card-active-fill, #ffffff)";

  return (
    <div className="flex items-center gap-2 mt-1">
      <button
        onClick={handleHeart}
        className="flex items-center gap-1"
        aria-label="Thumbs up"
      >
        <ThumbsUp
          className="w-4 h-4"
          strokeWidth={1.75}
          style={{
            color: heartActive ? activeColor : idleColor,
            fill: heartActive ? activeColor : "none",
            transition: "color 0.12s, fill 0.12s",
          }}
        />
        {hearts > 0 && (
          <span className="text-xs font-bold" style={{ color: heartActive ? activeColor : idleColor }}>
            {fmt(hearts)}
          </span>
        )}
      </button>
      <button
        onClick={handleDislike}
        className="flex items-center gap-1"
        aria-label="Thumbs down"
      >
        <ThumbsDown
          className="w-4 h-4"
          strokeWidth={1.75}
          style={{
            color: dislikeActive ? activeColor : idleColor,
            fill: dislikeActive ? activeColor : "none",
            transition: "color 0.12s, fill 0.12s",
          }}
        />
        {dislikes > 0 && (
          <span className="text-xs font-bold" style={{ color: dislikeActive ? activeColor : idleColor }}>
            {fmt(dislikes)}
          </span>
        )}
      </button>
    </div>
  );
}

export default function StickyBottomBar({ name, brand, price, discountLink, slug, code, preLaunch, launchAt, paddleId, buyStyle }: Props) {
  const hasLink = !!discountLink?.trim() && !preLaunch;
  const hasCode = !!code?.trim();

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-xl"
      style={{
        background: "rgba(var(--sticky-bg-rgb), 0.92)",
        borderColor: "var(--flip-card-border)",
      }}
    >
      <div className="container-xl flex items-center justify-between py-3 gap-4">
        {/* Left — paddle identity + reactions */}
        <div className="min-w-0">
          <p className="text-sm font-bold truncate" style={{ color: "var(--flip-text-head)" }}>
            {name}
          </p>
          <p className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
            {brand}
          </p>
          {paddleId && <ReactionButtons paddleId={paddleId} />}
        </div>

        {/* Right — price + actions */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {price && (
            <span className="text-lg font-extrabold hidden sm:block" style={{ color: "var(--flip-text-head)" }}>
              {price}
            </span>
          )}
          <Link
            href={`/compare?paddles=${slug}`}
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold border transition-colors"
            style={{
              borderColor: "var(--flip-card-border)",
              color: "var(--flip-text-head)",
            }}
          >
            Compare
          </Link>
          {hasLink ? (
            <AffiliateBuyButton
              href={discountLink as string}
              code={hasCode ? code : undefined}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97]"
              style={buyStyle ?? { background: "var(--sk-fill, #0a64bc)", color: "#fff" }}
              ariaLabel={hasCode ? `Buy ${brand} ${name} with discount code ${code}` : `Buy ${brand} ${name}`}
            >
              Apply Discount <ExternalLink className="w-3.5 h-3.5" />
            </AffiliateBuyButton>
          ) : (
            <span
              className="inline-flex items-center px-5 py-2.5 rounded-xl text-sm font-bold"
              style={{
                background: "var(--flip-bg-card)",
                color: "var(--flip-text-muted)",
                border: preLaunch ? "1px dashed var(--code-border)" : undefined,
              }}
            >
              {(preLaunch ? formatLaunchButtonLabel(launchAt) : null) ?? (preLaunch ? "Not Launched Yet" : "Coming Soon")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
