"use client";

import { useState, useEffect, useRef } from "react";
import { Star, Send, CheckCircle2 } from "lucide-react";

interface Props {
  paddleId: string;
  paddleName?: string;
}

interface Review {
  stars: number;
  comment: string;
  date: string;
}

interface RatingSummary {
  average: number;
  count: number;
  userRating: number | null;
  reviews: Review[];
}

function getUserKey(): string {
  const key = "ppb_user_key";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

function getRatingKey(paddleId: string) {
  return `paddle_rating_${paddleId}`;
}

function timeAgo(date: string): string {
  const ms = Date.now() - new Date(date).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export default function PaddleStarRating({ paddleId, paddleName }: Props) {
  const [summary, setSummary] = useState<RatingSummary>({ average: 0, count: 0, userRating: null, reviews: [] });
  const [hovered, setHovered] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [justRated, setJustRated] = useState(false);
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [comment, setComment] = useState("");
  const hideCommentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(getRatingKey(paddleId));
    const userRating = stored ? parseInt(stored, 10) : null;

    fetch(`/api/paddle-ratings?paddleId=${encodeURIComponent(paddleId)}&_t=${Date.now()}`, { cache: "no-store" })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data && typeof data.count === "number") {
          setSummary({ average: data.average ?? 0, count: data.count, userRating, reviews: data.reviews ?? [] });
        }
      })
      .catch(() => null);
  }, [paddleId]);

  async function handleStarClick(stars: number) {
    if (submitting) return;
    setSubmitting(true);

    const userKey = getUserKey();
    localStorage.setItem(getRatingKey(paddleId), String(stars));

    // Optimistic update
    setSummary((prev) => ({
      average: prev.count === 0 ? stars : ((prev.average * prev.count) + stars) / (prev.userRating ? prev.count : prev.count + 1),
      count: prev.userRating ? prev.count : prev.count + 1,
      userRating: stars,
      reviews: prev.reviews,
    }));

    setJustRated(true);
    // Show optional comment offer
    setShowCommentBox(true);
    // Auto-dismiss comment offer after 10s if untouched
    if (hideCommentTimer.current) clearTimeout(hideCommentTimer.current);
    hideCommentTimer.current = setTimeout(() => {
      setShowCommentBox(false);
      setJustRated(false);
    }, 10000);

    try {
      const res = await fetch("/api/paddle-ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paddleId, stars, userKey, comment: "" }),
      });
      const data = await res.json();
      if (res.ok) {
        setSummary((prev) => ({ ...prev, average: data.average, count: data.count, userRating: stars, reviews: data.reviews ?? prev.reviews }));
      }
    } catch {}

    setSubmitting(false);
  }

  async function submitComment() {
    if (!comment.trim() || !summary.userRating) return;
    if (hideCommentTimer.current) clearTimeout(hideCommentTimer.current);

    const userKey = getUserKey();
    try {
      const res = await fetch("/api/paddle-ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paddleId, stars: summary.userRating, userKey, comment: comment.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setSummary((prev) => ({ ...prev, average: data.average, count: data.count, reviews: data.reviews ?? prev.reviews }));
      }
    } catch {}

    setComment("");
    setShowCommentBox(false);
    setJustRated(false);
  }

  const defaultDisplay = summary.count > 0 ? Math.round(summary.average) : 5;
  const displayStars = hovered || summary.userRating || defaultDisplay;
  const reviewCount = summary.reviews.length;
  const hasRated = !!summary.userRating;
  const isDefaultState = !hasRated && !hovered;

  return (
    <>
      {/* ── Star row ─────────────────────────────────────── */}
      <div id="paddle-star-rating">
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = star <= displayStars;
            // Always use the CSS variable so dark mode stays white and light mode stays yellow.
            // No yellow override on hover/rated — the variable handles both modes correctly.
            const starFill = filled ? "var(--star-idle-fill)" : "none";
            const starColor = filled ? "var(--star-idle-stroke)" : "var(--flip-text-muted)";
            const starOpacity = filled ? 1 : 0.25;
            return (
              <button
                key={star}
                onClick={() => handleStarClick(star)}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                disabled={submitting}
                className="transition-transform active:scale-90 disabled:cursor-default"
                aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
              >
                <Star
                  className="w-6 h-6 md:w-7 md:h-7"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    fill: starFill,
                    color: starColor,
                    opacity: starOpacity,
                    transition: "fill 0.1s, color 0.1s, opacity 0.1s",
                  }}
                />
              </button>
            );
          })}

          {/* Count / prompt */}
          <div className="flex items-center gap-1.5 ml-2">
            {summary.count > 0 ? (
              <>
                <span className="font-extrabold text-sm" style={{ color: "var(--flip-text-head)" }}>
                  {summary.average.toFixed(1)}
                </span>
                <span className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
                  ({summary.count} {summary.count === 1 ? "rating" : "ratings"})
                </span>
                {reviewCount > 0 && (
                  <a href="#community-reviews" className="text-xs font-semibold transition-colors hover:opacity-80 ml-0.5" style={{ color: "var(--sk-a, #60a5fa)" }}>
                    · {reviewCount} written
                  </a>
                )}
              </>
            ) : hasRated ? (
              <span className="text-xs font-medium" style={{ color: "var(--flip-text-muted)" }}>
                Your rating
              </span>
            ) : null}
          </div>
        </div>

        {/* ── Optional comment box (slides in after rating) ── */}
        {showCommentBox && (
          <div
            className="mt-3 rounded-xl p-4 space-y-3"
            style={{ background: "rgba(var(--sk-a-rgb, 255,248,0), calc(0.07 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 255,248,0), calc(0.2 * var(--sk-k, 1)))" }}
          >
            {justRated && !comment && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                <span className="text-sm font-semibold" style={{ color: "var(--flip-text-head)" }}>
                  Thanks for rating{paddleName ? ` the ${paddleName}` : ""}!
                </span>
              </div>
            )}
            <p className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
              Want to add a written review? (optional)
            </p>
            <textarea
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                // Reset auto-dismiss timer when user types
                if (hideCommentTimer.current) clearTimeout(hideCommentTimer.current);
              }}
              placeholder="How does it play? What level are you? Would you buy it again?"
              maxLength={500}
              rows={3}
              className="w-full rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-yellow-400"
              style={{ background: "var(--flip-bg)", color: "var(--flip-text-head)", border: "1px solid var(--flip-card-border)" }}
            />
            <div className="flex items-center gap-2">
              <button
                onClick={submitComment}
                disabled={!comment.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all active:scale-95 disabled:opacity-30"
                style={{ background: "var(--sk-fill, #0a64bc)", color: "#fff" }}
              >
                <Send className="w-3.5 h-3.5" />
                Submit Review
              </button>
              <button
                onClick={() => { setShowCommentBox(false); setJustRated(false); }}
                className="px-3 py-2 rounded-xl text-sm font-medium transition-opacity hover:opacity-70"
                style={{ color: "var(--flip-text-muted)" }}
              >
                Skip
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Written reviews portal ── */}
      <CommunityReviews reviews={summary.reviews} />
    </>
  );
}

function CommunityReviews({ reviews }: { reviews: Review[] }) {
  const [page, setPage] = useState(0);
  const perPage = 3;
  const totalPages = Math.ceil(reviews.length / perPage);
  const visible = reviews.slice(page * perPage, (page + 1) * perPage);

  useEffect(() => { setPage(0); }, [reviews.length]);

  if (reviews.length === 0) return null;

  const container = typeof document !== "undefined" ? document.getElementById("community-reviews") : null;
  if (!container) return null;

  const { createPortal } = require("react-dom");
  return createPortal(
    <div className="space-y-3">
      <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--flip-text-muted)" }}>
        Community Reviews ({reviews.length})
      </p>
      {visible.map((review, i) => (
        <div key={`${page}-${i}`} className="rounded-xl p-4" style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}>
          <div className="flex items-center gap-2 mb-2">
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} className="w-3.5 h-3.5" strokeWidth={0}
                  style={{ fill: s <= review.stars ? "var(--star-idle-fill)" : "var(--flip-divider)", color: s <= review.stars ? "var(--star-idle-fill)" : "var(--flip-divider)" }} />
              ))}
            </div>
            <span className="text-xs" style={{ color: "var(--flip-text-muted)" }}>{timeAgo(review.date)}</span>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>{review.comment}</p>
        </div>
      ))}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-30"
            style={{ background: "var(--flip-bg-card)", color: "var(--flip-text-head)", border: "1px solid var(--flip-card-border)" }}>
            Prev
          </button>
          <span className="text-xs" style={{ color: "var(--flip-text-muted)" }}>{page + 1} / {totalPages}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-30"
            style={{ background: "var(--flip-bg-card)", color: "var(--flip-text-head)", border: "1px solid var(--flip-card-border)" }}>
            Next
          </button>
        </div>
      )}
    </div>,
    container
  );
}
