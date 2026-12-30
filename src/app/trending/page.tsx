"use client";

import { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react";
import Link from "next/link";
import { toPng } from "html-to-image";
import JSZip from "jszip";
import { paddles } from "@/data/paddles";
import { getTrendingPaddles, engagementScore, isTrendingExcluded, takeTopBySeriesDedup, HeartRecord, MIN_TRENDING_ENGAGEMENT } from "@/lib/trending";
import { supabase } from "@/lib/supabaseClient";
import TrendingCard, { EXPORT_WIDTH, EXPORT_PIXEL_RATIO, getCode } from "@/components/TrendingCard";

// The download buttons are owner-only. Visiting /trending?export=<secret> once
// per device sets a localStorage flag that reveals them; ?export=off hides them
// again. Normal visitors never see the buttons. (This hides the UI from the
// public; it isn't a hard security boundary — the secret lives in the bundle.)
const EXPORT_SECRET = "tr3nd-export-9f2c";
const EXPORT_UNLOCK_FLAG = "pb-trending-export-unlocked";

function useRatingCounts(paddleIds: string[]) {
  const [ratings, setRatings] = useState<Record<string, { count: number; average: number }>>({});
  useEffect(() => {
    if (paddleIds.length === 0) return;
    Promise.all(
      paddleIds.map((id) =>
        fetch(`/api/paddle-ratings?paddleId=${id}&_t=${Date.now()}`, { cache: "no-store" })
          .then((r) => r.json())
          .then((data) => ({ id, count: data.count ?? 0, average: data.average ?? 0 }))
          .catch(() => ({ id, count: 0, average: 0 }))
      )
    ).then((results) => {
      const map: Record<string, { count: number; average: number }> = {};
      for (const r of results) map[r.id] = { count: r.count, average: r.average };
      setRatings(map);
    });
  }, [paddleIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  return ratings;
}

// Fetches the time-decayed weighted view count per slug for the last N days.
// One round-trip returns the full per-slug map, so we feed it BOTH the
// engagement score AND the candidate pool (avoids the chicken-and-egg where
// /api/views/weighted could only be queried for a set of candidate slugs we
// hadn't picked yet).
function useWeightedViews(days: number) {
  const [views, setViews] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    fetch(`/api/views/weighted?days=${days}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data === "object" && !("error" in data)) setViews(data);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [days]);
  return { views, loaded };
}


// ── Page ──────────────────────────────────────────────────────────────────────

export default function TrendingPage() {
  const [heartRecords, setHeartRecords] = useState<HeartRecord[]>([]);
  const [heartsLoaded, setHeartsLoaded] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    supabase
      .from("paddle_hearts")
      .select("paddle_id, created_at")
      .then(({ data }) => {
        if (data) {
          setHeartRecords(data.map((row) => ({ paddleId: row.paddle_id, createdAt: row.created_at })));
        }
        setHeartsLoaded(true);
      });
  }, []);

  // 30-day window with time-decay (handled inside getTrendingPaddles via
  // getHeartWeight). A heart from today counts 1.0; a heart from 28 days ago
  // counts 0.5. Hearts older than 30 days are dropped entirely so a long-since-
  // popular paddle can't ride its history forever.
  const thirtyDaysAgo = Date.now() - 30 * 86400000;
  const recentHearts = heartRecords.filter((h) => new Date(h.createdAt).getTime() >= thirtyDaysAgo);

  // Weighted view counts for ALL paddles in the same 30-day window. This is
  // the single biggest correctness fix: the previous implementation used
  // all-time cumulative views, so paddles that had been on the site longest
  // accumulated a permanent advantage even with zero recent traffic.
  const { views: weightedViews, loaded: viewsLoaded } = useWeightedViews(30);

  const allTrending = getTrendingPaddles(paddles, recentHearts, paddles.length);

  // Candidate pool for ratings: anything hearted in window + anything with
  // meaningful recent views. (We can pick those out NOW because the weighted
  // views endpoint returns the full per-slug map up front.) The static
  // trendingScore fallback that used to seed this list is gone — that was
  // what let cold paddles like Trufoam Barrage stay in the candidate pool
  // forever.
  const heartedIds = new Set(recentHearts.map((h) => h.paddleId));
  const topViewedSlugs = Object.entries(weightedViews)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 30)
    .map(([slug]) => slug);
  const topViewedIds = topViewedSlugs
    .map((slug) => paddles.find((p) => p.slug === slug)?.id)
    .filter(Boolean) as string[];
  const candidateIds = Array.from(new Set([...Array.from(heartedIds), ...topViewedIds])).slice(0, 40);
  const ratingCounts = useRatingCounts(candidateIds);

  const hasHearts = recentHearts.length > 0;
  const hasRatings = Object.values(ratingCounts).some((r) => r.count > 0);
  const hasViews = Object.keys(weightedViews).length > 0;
  const dataReady = heartsLoaded && viewsLoaded;

  // Mirror TrendingSection.tsx exactly: views-primary sort, qualify on
  // views OR engagement, backfill to full list when fewer than 6 qualify.
  const trendingScored = allTrending
    .map((t) => ({
      ...t,
      views: weightedViews[t.paddle.slug] ?? 0,
      engagement: engagementScore(
        t.weightedScore < 0 ? 0 : t.weightedScore,
        weightedViews[t.paddle.slug] ?? 0,
        {
          avgRating: ratingCounts[t.paddle.id]?.average ?? 0,
          ratingCount: ratingCounts[t.paddle.id]?.count ?? 0,
        },
      ),
    }))
    .sort((a, b) => b.views - a.views || b.engagement - a.engagement)
    .filter((t) => !isTrendingExcluded(t.paddle.slug));
  const hasSignal = hasHearts || hasRatings || hasViews;
  const qualifiedTrending = hasSignal
    ? trendingScored.filter((t) => t.views > 0 || t.engagement >= MIN_TRENDING_ENGAGEMENT)
    : trendingScored;
  const top10Pre = qualifiedTrending.length >= 6 ? qualifiedTrending : trendingScored;
  const top10 = takeTopBySeriesDedup(top10Pre, 10);

  // ── PNG export ────────────────────────────────────────────────────────────
  // Hidden, fixed-size copies of every card (below) are the capture source, so
  // single and "all" downloads always produce identical, screen-independent PNGs.
  const exportRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [exporting, setExporting] = useState<"none" | "all" | number>("none");

  // Owner-only unlock: reveal the download buttons only when the localStorage
  // flag is set (via /trending?export=<secret>). Hidden for everyone else.
  const [canExport, setCanExport] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const key = params.get("export");
    if (key === EXPORT_SECRET) {
      localStorage.setItem(EXPORT_UNLOCK_FLAG, "1");
      params.delete("export"); // strip the secret from the visible URL
      const qs = params.toString();
      window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));
    } else if (key === "off") {
      localStorage.removeItem(EXPORT_UNLOCK_FLAG);
    }
    setCanExport(localStorage.getItem(EXPORT_UNLOCK_FLAG) === "1");
  }, []);

  function fileName(index: number): string {
    const slug = top10[index]?.paddle.slug ?? `paddle-${index + 1}`;
    return `${String(index + 1).padStart(2, "0")}-${slug}.png`;
  }

  async function captureCard(index: number): Promise<string> {
    const node = exportRefs.current[index];
    if (!node) throw new Error(`card ${index} not mounted`);
    // Wait for fonts so text isn't captured in a fallback face.
    if (document.fonts?.ready) await document.fonts.ready;
    // Explicitly decode every <img> inside the card before capturing.
    // Without this, the first click can fail because html-to-image starts
    // serializing before the paddle image is fully ready in the renderer.
    await Promise.all(
      Array.from(node.querySelectorAll("img")).map(async (img) => {
        try {
          if (!(img.complete && img.naturalWidth > 0)) {
            await new Promise<void>((resolve) => {
              img.addEventListener("load",  () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            });
          }
          if (img.decode) await img.decode();
        } catch { /* missing image shouldn't block the export */ }
      }),
    );
    // Warm-up pass: html-to-image populates its internal image cache on
    // the first call, so the second call renders reliably. Swallow any
    // warm-up error so a transient failure doesn't abort the real capture.
    const opts = { pixelRatio: EXPORT_PIXEL_RATIO, cacheBust: false, backgroundColor: "var(--sk-ink, #060e1a)" };
    try { await toPng(node, opts); } catch { /* warm-up only */ }
    return toPng(node, opts);
  }

  function triggerDownload(href: string, name: string) {
    const link = document.createElement("a");
    link.download = name;
    link.href = href;
    link.click();
  }

  async function downloadOne(index: number) {
    if (exporting !== "none") return;
    setExporting(index);
    try {
      triggerDownload(await captureCard(index), fileName(index));
    } catch (err) {
      console.error("Card export failed:", err);
      alert("Sorry — that card couldn't be exported. Please try again.");
    } finally {
      setExporting("none");
    }
  }

  async function downloadAll() {
    if (exporting !== "none" || top10.length === 0) return;
    setExporting("all");
    try {
      const zip = new JSZip();
      for (let i = 0; i < top10.length; i++) {
        const dataUrl = await captureCard(i);
        zip.file(fileName(i), dataUrl.split(",")[1], { base64: true });
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `playbook-trending-top10-${new Date().toISOString().slice(0, 10)}.zip`);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Bulk export failed:", err);
      alert("Sorry — the bulk export failed. Please try again.");
    } finally {
      setExporting("none");
    }
  }

  // Owner-only hotkey: ⌘I / Ctrl+I instantly downloads the full top-10 zip.
  // A ref keeps the listener pointed at the latest closure (current top10 /
  // exporting state) without re-registering on every render.
  const downloadAllRef = useRef(downloadAll);
  useEffect(() => { downloadAllRef.current = downloadAll; });
  useEffect(() => {
    if (!canExport) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.key === "i" || e.key === "I")) {
        e.preventDefault();
        downloadAllRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canExport]);

  return (
    <div className="min-h-screen pt-[156px] pb-20" style={{ background: "var(--bg-page)" }}>
      <div className="max-w-[640px] mx-auto px-4">

        {/* Header */}
        <div className="mb-10 text-center">
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--sk-a, #5a9df9)" }}>
            Weekly Trending
          </p>
          <h1
            className="text-4xl md:text-5xl font-extrabold tracking-tight mb-3"
            style={{ color: "var(--text-primary)" }}
          >
            Top 10 Trending Paddles
          </h1>
          <p className="text-base" style={{ color: "var(--text-muted)" }}>
            Ranked by views, hearts, and ratings — last 30 days
          </p>
        </div>

        {/* Single card display — wait for data to avoid order jumps */}
        {!dataReady && (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-[var(--sk-a,#5a9df9)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {dataReady && top10.length > 0 && (
          <>
            {/* Card + side-positioned nav arrows. The arrows sit just
                outside the card's left and right edges so they feel like
                "flip to the next paddle" affordances instead of a separate
                pager block below. The wrapper is relative so the absolute
                arrows anchor to the card itself. */}
            <div className="relative">
              <TrendingCard
                paddle={top10[currentIndex].paddle}
                rank={currentIndex + 1}
                code={getCode(top10[currentIndex].paddle.brand, top10[currentIndex].paddle.discountLink)}
                totalCards={top10.length}
              />

              {/* Prev — left edge */}
              <button
                onClick={() => setCurrentIndex((p) => Math.max(0, p - 1))}
                disabled={currentIndex === 0}
                aria-label="Previous paddle"
                className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-11 h-11 rounded-full flex items-center justify-center transition-all disabled:opacity-20 z-20 hover:scale-105"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)", backdropFilter: "blur(8px)", boxShadow: "0 6px 18px rgba(0,0,0,0.15)" }}
              >
                <ChevronLeft className="w-5 h-5" style={{ color: "var(--text-primary)" }} />
              </button>
              {/* Next — right edge */}
              <button
                onClick={() => setCurrentIndex((p) => Math.min(top10.length - 1, p + 1))}
                disabled={currentIndex >= top10.length - 1}
                aria-label="Next paddle"
                className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-11 h-11 rounded-full flex items-center justify-center transition-all disabled:opacity-20 z-20 hover:scale-105"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)", backdropFilter: "blur(8px)", boxShadow: "0 6px 18px rgba(0,0,0,0.15)" }}
              >
                <ChevronRight className="w-5 h-5" style={{ color: "var(--text-primary)" }} />
              </button>
            </div>

            {/* Position counter below the card — arrows moved away */}
            <div className="flex items-center justify-center mt-4">
              <span className="text-sm font-bold tabular-nums" style={{ color: "var(--text-muted)" }}>
                {currentIndex + 1} / {top10.length}
              </span>
            </div>

            {/* Download buttons — owner-only (unlocked via ?export=<secret>) */}
            {canExport && <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
              <button
                onClick={() => downloadOne(currentIndex)}
                disabled={exporting !== "none"}
                className="inline-flex items-center justify-center gap-2 font-bold text-sm px-6 py-3 rounded-xl text-white transition-all hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 w-full sm:w-auto"
                style={{ background: "var(--sk-fill, #5a9df9)" }}
              >
                {exporting === currentIndex
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
                  : <><Download className="w-4 h-4" /> Download this card (#{currentIndex + 1})</>}
              </button>
              <button
                onClick={downloadAll}
                disabled={exporting !== "none"}
                className="inline-flex items-center justify-center gap-2 font-bold text-sm px-6 py-3 rounded-xl transition-all hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 w-full sm:w-auto"
                style={{ background: "var(--bg-section)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
              >
                {exporting === "all"
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Building zip…</>
                  : <><Download className="w-4 h-4" /> Download all {top10.length} (.zip)</>}
              </button>
            </div>}
            {canExport && (
              <p className="text-center text-xs mt-3" style={{ color: "var(--text-muted)" }}>
                Tip: press <kbd className="font-mono font-bold" style={{ color: "var(--text-secondary)" }}>⌘I</kbd> (or <kbd className="font-mono font-bold" style={{ color: "var(--text-secondary)" }}>Ctrl+I</kbd>) to download all {top10.length} instantly.
              </p>
            )}

            {/* Dot navigation */}
            <div className="flex items-center justify-center gap-2 mt-6">
              {top10.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentIndex(i)}
                  className="w-2.5 h-2.5 rounded-full transition-all"
                  style={{
                    background: i === currentIndex ? "var(--sk-fill, #5a9df9)" : "var(--border)",
                    transform: i === currentIndex ? "scale(1.3)" : "scale(1)",
                  }}
                />
              ))}
            </div>
          </>
        )}

        {/* Full Rankings */}
        {dataReady && <div className="mt-16">
          <h2 className="text-2xl font-extrabold mb-6" style={{ color: "var(--text-primary)" }}>
            Full Rankings
          </h2>
          <div className="flex flex-col gap-3">
            {top10.map(({ paddle }, i) => {
              const rank = i + 1;
              const hasLink = !!paddle.discountLink?.trim();
              const code = getCode(paddle.brand, paddle.discountLink);
              const podiumStyles = [
                { bg: "linear-gradient(135deg, #f4d28a 0%, #d4a35a 100%)", border: "rgba(244,210,138,0.75)", shadow: "0 4px 12px rgba(212,163,90,0.35)", num: "#1a0f00" },
                { bg: "linear-gradient(135deg, #e5e7eb 0%, #94a3b8 100%)", border: "rgba(229,231,235,0.75)", shadow: "0 4px 12px rgba(148,163,184,0.30)", num: "var(--sk-ink, #0f172a)" },
                { bg: "linear-gradient(135deg, #d97a3a 0%, #92451c 100%)", border: "rgba(217,122,58,0.80)", shadow: "0 4px 12px rgba(146,69,28,0.30)", num: "#1a0a05" },
              ];
              const pod = i < 3 ? podiumStyles[i] : {
                bg: "linear-gradient(135deg, rgba(var(--sk-a-rgb, 90,157,249), calc(0.45 * var(--sk-k, 1))) 0%, rgba(var(--sk-a-rgb, 42,100,200), calc(0.25 * var(--sk-k, 1))) 100%)",
                border: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.50 * var(--sk-k, 1)))",
                shadow: "0 4px 12px rgba(var(--sk-a-rgb, 90,157,249), calc(0.20 * var(--sk-k, 1)))",
                num: "#fff",
              };
              return (
                <Link
                  key={paddle.id}
                  href={`/paddles/${paddle.slug}`}
                  className="block rounded-2xl overflow-hidden transition-all hover:scale-[1.01] active:scale-[0.99]"
                  style={{
                    background: "linear-gradient(135deg, rgba(var(--sk-a-rgb, 10,100,188), calc(0.10 * var(--sk-k, 1))) 0%, var(--bg-card) 55%)",
                    border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.18 * var(--sk-k, 1)))",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.03)",
                  }}
                >
                  {/* Top row: rank + image + name + code chip */}
                  <div className="flex items-center gap-3 p-4 pb-3">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-extrabold flex-shrink-0 tabular-nums"
                      style={{ background: pod.bg, color: pod.num, border: `1px solid ${pod.border}`, boxShadow: pod.shadow }}
                    >
                      {rank}
                    </span>
                    <div className="w-14 h-14 rounded-xl flex-shrink-0 flex items-center justify-center" style={{ background: "var(--bg-section)" }}>
                      {paddle.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={paddle.image} alt={paddle.name} className="w-full h-full object-contain p-1" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold leading-tight" style={{ color: "var(--text-primary)" }}>
                        {paddle.brand} {paddle.name}
                      </p>
                      <p className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                        {paddle.shape} · {paddle.thickness}
                      </p>
                    </div>
                    {hasLink && (
                      <span
                        className="text-[10px] font-bold font-mono px-2 py-1 rounded-lg flex-shrink-0"
                        style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.12 * var(--sk-k, 1)))", color: "var(--sk-a, #5a9df9)", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.28 * var(--sk-k, 1)))" }}
                      >
                        {code}
                      </span>
                    )}
                  </div>

                  {/* Stats strip */}
                  <div className="flex gap-2 px-4 pb-4">
                    {paddle.weight && (
                      <div className="flex-1 rounded-xl p-2 text-center" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.06 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.10 * var(--sk-k, 1)))" }}>
                        <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>Weight</p>
                        <p className="text-sm font-extrabold font-mono tabular-nums leading-none" style={{ color: "var(--text-primary)" }}>{paddle.weight}</p>
                      </div>
                    )}
                    {paddle.swingWeight > 0 && (
                      <div className="flex-1 rounded-xl p-2 text-center" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.06 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.10 * var(--sk-k, 1)))" }}>
                        <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>Swing Wt</p>
                        <p className="text-sm font-extrabold font-mono tabular-nums leading-none" style={{ color: "var(--text-primary)" }}>{paddle.swingWeight.toFixed(1)}</p>
                      </div>
                    )}
                    {paddle.twistWeight > 0 && (
                      <div className="flex-1 rounded-xl p-2 text-center" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.06 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.10 * var(--sk-k, 1)))" }}>
                        <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>Twist Wt</p>
                        <p className="text-sm font-extrabold font-mono tabular-nums leading-none" style={{ color: "var(--text-primary)" }}>{paddle.twistWeight.toFixed(2)}</p>
                      </div>
                    )}
                    {paddle.balancePoint && (
                      <div className="flex-1 rounded-xl p-2 text-center" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.06 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.10 * var(--sk-k, 1)))" }}>
                        <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>Bal Pt</p>
                        <p className="text-sm font-extrabold font-mono tabular-nums leading-none" style={{ color: "var(--text-primary)" }}>
                          {paddle.balancePoint.toFixed(1)}<span className="text-[9px] font-semibold ml-0.5" style={{ color: "var(--text-muted)" }}>cm</span>
                        </p>
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>}

      </div>

      {/* Hidden fixed-size copies — the PNG capture source. Positioned off-screen
          (not display:none / opacity:0) so they keep real layout and images load.
          Only mounted for the owner so normal visitors render nothing extra. */}
      {canExport && <div aria-hidden style={{ position: "fixed", top: 0, left: -99999, pointerEvents: "none" }}>
        {top10.map((t, i) => (
          <div
            key={t.paddle.id}
            ref={(el) => { exportRefs.current[i] = el; }}
            style={{ width: EXPORT_WIDTH }}
          >
            <TrendingCard
              paddle={t.paddle}
              rank={i + 1}
              code={getCode(t.paddle.brand, t.paddle.discountLink)}
              totalCards={top10.length}
              forExport={true}
            />
          </div>
        ))}
      </div>}
    </div>
  );
}
