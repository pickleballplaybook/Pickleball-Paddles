"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ArrowRight, Eye } from "lucide-react";

export interface ReviewCardData {
  videoId: string;
  brand: string;
  title: string;
  primarySlug: string;
  reviewDate: string;
  viewCount?: number;
  paddleNames: string[];
  paddleImage?: string;
  description?: string;
  shape?: string;
  playStyle?: string;
}

const PLAY_STYLE_LABELS: Record<string, string> = {
  power: "Power",
  control: "Control",
  "all-court": "All-Court",
  spin: "Spin",
};

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M views`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K views`;
  return `${n} views`;
}

function ReviewCard({ card }: { card: ReviewCardData }) {
  const thumb = card.paddleImage
    ? null
    : `https://img.youtube.com/vi/${card.videoId}/hqdefault.jpg`;

  return (
    <Link
      href={`/reviews/${card.primarySlug}`}
      className="group flex flex-col rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
      style={{
        background: "var(--flip-bg-card)",
        border: "1px solid var(--flip-card-border)",
      }}
    >
      {/* Image area */}
      <div
        className="relative flex items-center justify-center overflow-hidden"
        style={{ background: "var(--flip-bg-alt)", minHeight: 200 }}
      >
        {card.paddleImage ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={card.paddleImage}
            alt={card.title}
            className="w-full h-full object-contain p-6 transition-transform duration-300 group-hover:scale-105"
            style={{
              maxHeight: 220,
              filter: "drop-shadow(0 12px 32px rgba(0,0,0,0.60))",
            }}
          />
        ) : thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={thumb}
            alt={card.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            style={{ maxHeight: 220 }}
          />
        ) : (
          <div className="w-full h-40 flex items-center justify-center">
            <span className="text-4xl opacity-20">🏓</span>
          </div>
        )}

        {/* Play button overlay on YouTube thumb */}
        {!card.paddleImage && thumb && (
          <div
            className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: "rgba(0,0,0,0.3)" }}
          >
            <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.15)" }}>
              <div className="w-0 h-0 ml-1" style={{ borderTop: "10px solid transparent", borderBottom: "10px solid transparent", borderLeft: "16px solid white" }} />
            </div>
          </div>
        )}

        {/* View count badge */}
        {card.viewCount && (
          <div
            className="absolute bottom-2 right-2 flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold"
            style={{ background: "rgba(0,0,0,0.65)", color: "rgba(255,255,255,0.85)" }}
          >
            <Eye className="w-3 h-3" />
            {formatViews(card.viewCount)}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col gap-2 p-5 flex-1">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: "var(--flip-text-muted)" }}>
          {card.brand}
        </p>
        <h3 className="text-base font-extrabold leading-snug" style={{ color: "var(--flip-text-head)" }}>
          {card.title}
        </h3>

        {card.description && (
          <p
            className="text-xs leading-relaxed line-clamp-2"
            style={{ color: "var(--flip-text-body, rgba(255,255,255,0.65))" }}
          >
            {card.description}
          </p>
        )}

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mt-auto pt-2">
          {card.shape && (
            <span
              className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.12 * var(--sk-k, 1)))", color: "var(--sk-a, rgb(90,157,249))" }}
            >
              {card.shape}
            </span>
          )}
          {card.playStyle && (
            <span
              className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{
                background: card.playStyle === "power" ? "var(--sk-chip-bg, rgba(251,146,60,0.12))" : card.playStyle === "control" ? "var(--sk-chip-bg, rgba(99,102,241,0.12))" : "var(--sk-chip-bg, rgba(34,197,94,0.12))",
                color: card.playStyle === "power" ? "var(--sk-chip-text, #fb923c)" : card.playStyle === "control" ? "var(--sk-chip-text, #818cf8)" : "var(--sk-chip-text, #4ade80)",
              }}
            >
              {PLAY_STYLE_LABELS[card.playStyle] ?? card.playStyle}
            </span>
          )}
          {card.paddleNames.length > 1 && (
            <span
              className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{ background: "rgba(255,255,255,0.06)", color: "var(--flip-text-muted)" }}
            >
              {card.paddleNames.length} shapes
            </span>
          )}
        </div>

        {/* CTA */}
        <div
          className="flex items-center gap-1 text-xs font-bold mt-3 pt-3 transition-colors"
          style={{ color: "var(--sk-a, rgb(90,157,249))", borderTop: "1px solid var(--flip-divider)" }}
        >
          Read Review
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}

export default function ReviewsGrid({ cards }: { cards: ReviewCardData[] }) {
  const [query, setQuery] = useState("");

  const filtered = query.trim()
    ? (() => {
        const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
        return cards.filter((c) => {
          const hay = [c.brand, c.title, ...c.paddleNames, c.shape ?? ""]
            .join(" ")
            .toLowerCase();
          return terms.every((t) => hay.includes(t));
        });
      })()
    : cards;

  return (
    <div>
      {/* Search */}
      <div className="relative mb-10">
        <Search
          className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4"
          style={{ color: "var(--flip-text-muted)" }}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search paddles, brands…"
          className="w-full pl-11 pr-4 py-3.5 rounded-xl text-sm outline-none transition-all"
          style={{
            background: "var(--flip-bg-card)",
            border: "1px solid var(--flip-card-border)",
            color: "var(--flip-text-head)",
          }}
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold opacity-50 hover:opacity-100"
            style={{ color: "var(--flip-text-muted)" }}
          >
            Clear
          </button>
        )}
      </div>

      {/* Count */}
      <p className="text-xs mb-6" style={{ color: "var(--flip-text-muted)" }}>
        {filtered.length} {filtered.length === 1 ? "review" : "reviews"}{query ? ` matching "${query}"` : ""}
      </p>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((card) => (
            <ReviewCard key={card.primarySlug} card={card} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <p className="text-lg font-bold mb-2" style={{ color: "var(--flip-text-head)" }}>No reviews found</p>
          <p className="text-sm" style={{ color: "var(--flip-text-muted)" }}>Try a different search term.</p>
        </div>
      )}
    </div>
  );
}
