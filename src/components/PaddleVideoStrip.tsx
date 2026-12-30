"use client";

import { useState } from "react";
import { Play, ChevronRight } from "lucide-react";

interface VideoEntry {
  id: string;
  label: string;
}

interface Props {
  videos: VideoEntry[];
  paddleName: string;
  paddleSlug?: string;
  /** When true, show ALL videos in the filmstrip (used on the /reviews page) */
  showAll?: boolean;
}

export default function PaddleVideoStrip({ videos, paddleName, paddleSlug, showAll = false }: Props) {
  const [selected, setSelected] = useState(0);
  const [loaded, setLoaded] = useState(false);

  if (videos.length === 0) return null;

  const active = videos[selected];
  const stripVideos = showAll ? videos : videos.slice(0, 3);
  const hasMore = !showAll && videos.length > 3;

  return (
    <section className="py-8" style={{ background: "var(--flip-bg)" }}>
      <div className="container-xl max-w-4xl mx-auto">

        {/* Section label */}
        <div className="flex items-center gap-3 mb-5">
          <span
            className="text-[11px] font-extrabold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full"
            style={{ background: "var(--video-badge-bg)", color: "var(--video-badge-text)", border: "1px solid var(--video-badge-border)" }}
          >
            Watch Reviews
          </span>
          <span className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
            {videos.length} video{videos.length > 1 ? "s" : ""}
          </span>
        </div>

        {/* Main embed */}
        <div
          className="rounded-2xl overflow-hidden mb-4 relative"
          style={{
            border: "1px solid var(--flip-card-border)",
            background: "#000",
            aspectRatio: "16/9",
          }}
        >
          {!loaded ? (
            <button
              onClick={() => setLoaded(true)}
              className="w-full h-full absolute inset-0 group"
              aria-label={`Play ${paddleName} review`}
            >
              {/* maxresdefault gives crisp 1280×720; fall back to hqdefault if missing */}
              <img
                src={`https://img.youtube.com/vi/${active.id}/maxresdefault.jpg`}
                alt={`${paddleName} video thumbnail`}
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `https://img.youtube.com/vi/${active.id}/hqdefault.jpg`;
                }}
              />
              <div
                className="absolute inset-0 group-hover:opacity-60 transition-opacity"
                style={{ background: "rgba(0,0,0,0.35)" }}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div
                  className="flex items-center gap-2.5 px-5 py-3 rounded-full font-bold text-sm transition-transform group-hover:scale-105"
                  style={{ background: "var(--sk-fill, #fff800)", color: "#000", boxShadow: "0 4px 20px rgba(0,0,0,0.5)" }}
                >
                  <Play className="w-4 h-4 fill-black" strokeWidth={0} />
                  Play Review
                </div>
              </div>
            </button>
          ) : (
            <iframe
              src={`https://www.youtube.com/embed/${active.id}?autoplay=1&rel=0`}
              title={`${paddleName} review`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 w-full h-full"
              style={{ border: "none" }}
            />
          )}
        </div>

        {/* Thumbnail grid — full-width 3-col, 16:9 aspect ratio */}
        {videos.length > 1 && (
          <>
            <div className="grid grid-cols-3 gap-3 mb-3">
              {stripVideos.map((v, i) => {
                const isSelected = i === selected;
                return (
                  <button
                    key={v.id}
                    onClick={() => { setSelected(i); setLoaded(false); }}
                    className="group flex flex-col gap-1.5 text-left"
                    aria-label={`Select ${v.label}`}
                  >
                    <div
                      className="relative w-full overflow-hidden rounded-xl"
                      style={{
                        aspectRatio: "16/9",
                        border: isSelected ? "2.5px solid var(--sk-a, #fff800)" : "2px solid var(--flip-card-border)",
                        boxShadow: isSelected ? "0 0 14px rgba(var(--sk-glow-rgb, 255,248,0), 0.35)" : "none",
                        background: "#000",
                      }}
                    >
                      <img
                        src={`https://img.youtube.com/vi/${v.id}/mqdefault.jpg`}
                        alt={v.label}
                        className="absolute inset-0 w-full h-full object-cover transition-opacity group-hover:opacity-80"
                      />
                      {isSelected && (
                        <div
                          className="absolute inset-0 flex items-center justify-center"
                          style={{ background: "rgba(0,0,0,0.3)" }}
                        >
                          <Play className="w-5 h-5" style={{ fill: "var(--sk-a, #fff800)", color: "var(--sk-a, #fff800)" }} strokeWidth={0} />
                        </div>
                      )}
                    </div>
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: isSelected ? "var(--sk-a, #fff800)" : "var(--flip-text-muted)" }}
                    >
                      {v.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* View All button — only when there are more than 3 videos */}
            {hasMore && paddleSlug && (
              <div className="flex justify-end">
                <a
                  href={`/paddles/${paddleSlug}/reviews`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold transition-opacity hover:opacity-80"
                  style={{ color: "var(--sk-a, #60a5fa)" }}
                >
                  View All Reviews ({videos.length})
                  <ChevronRight className="w-4 h-4" />
                </a>
              </div>
            )}
          </>
        )}

      </div>
    </section>
  );
}
