"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Download, Loader2 } from "lucide-react";
import type { Racket } from "@/types/racket";
import { getDiscountCode } from "@/data/rackets";

// ── Spec sheet card — fixed 4:3 landscape, thumbnail-friendly ────────────────
// All styles are inline so html-to-image captures them correctly.
// CARD_W × CARD_H is the logical size; downloads at 2× via pixelRatio.

const CARD_W = 720;
const CARD_H = 480;

function SpecSheetCard({ racket }: { racket: Racket }) {
  const discountCode = getDiscountCode(racket);

  const specs: { label: string; value: string }[] = [
    racket.weight         && { label: "Weight",         value: racket.weight },
    racket.swingWeight    && { label: "Swing Weight",   value: String(racket.swingWeight) },
    racket.twistWeight    && { label: "Twist Weight",   value: String(racket.twistWeight) },
    racket.balancePoint   && { label: "Balance Point",  value: `${racket.balancePoint} cm` },
    racket.headSize       && { label: "Head Size",      value: racket.headSize },
    racket.stringPattern  && { label: "String Pattern", value: racket.stringPattern },
    racket.mains !== undefined && { label: "Mains L→R",   value: String(racket.mains) },
    racket.crosses !== undefined && { label: "Crosses T→B", value: String(racket.crosses) },
    racket.stringTension  && { label: "Tension",        value: racket.stringTension },
    racket.length         && { label: "Length",         value: racket.length },
    racket.material       && { label: "Material",       value: racket.material },
    racket.construction   && { label: "Construction",   value: racket.construction },
  ].filter((s): s is { label: string; value: string } => Boolean(s));

  // Split specs into two columns
  const mid = Math.ceil(specs.length / 2);
  const leftSpecs  = specs.slice(0, mid);
  const rightSpecs = specs.slice(mid);

  return (
    <div
      style={{
        width: CARD_W,
        height: CARD_H,
        background: "linear-gradient(135deg, var(--sk-ink, #0d1526) 0%, var(--sk-ink, #070e1c) 100%)",
        color: "#ffffff",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* Top accent bar */}
      <div style={{ height: 4, flexShrink: 0, background: "linear-gradient(90deg, var(--sk-fill, #0a64bc) 0%, var(--sk-fill, #5a9df9) 50%, var(--sk-fill, #0a64bc) 100%)" }} />

      {/* Body: image panel + specs panel */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

        {/* ── Left: image panel ── */}
        <div style={{
          width: 210,
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "10px 8px 8px",
          borderRight: "1px solid rgba(255,255,255,0.07)",
          background: "rgba(0,0,0,0.25)",
        }}>
          {racket.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={racket.image}
              alt={`${racket.brand} ${racket.name}`}
              crossOrigin="anonymous"
              style={{ width: 176, height: 232, objectFit: "contain", filter: "drop-shadow(0 8px 20px rgba(0,0,0,0.5))" }}
            />
          ) : (
            <div style={{
              width: 120, height: 160,
              display: "flex", alignItems: "center", justifyContent: "center",
              background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.08 * var(--sk-k, 1)))",
              borderRadius: 10,
            }}>
              <span style={{ fontSize: 42, fontWeight: 900, color: "var(--sk-a, #5a9df9)" }}>T</span>
            </div>
          )}

          {/* Brand + name below image */}
          <div style={{ marginTop: 10, textAlign: "center" }}>
            <p style={{
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "0.18em",
              textTransform: "uppercase" as const,
              color: "rgba(var(--sk-dim-rgb, 90,157,249), 0.85)",
              marginBottom: 3,
            }}>
              {racket.brand}
            </p>
            <p style={{
              fontSize: 13,
              fontWeight: 800,
              lineHeight: 1.2,
              color: "#ffffff",
              letterSpacing: "-0.01em",
            }}>
              {racket.name}
            </p>
            {racket.price && (
              <p style={{ fontSize: 14, fontWeight: 700, color: "#ffffff", marginTop: 4 }}>
                {racket.price}
              </p>
            )}
          </div>
        </div>

        {/* ── Right: specs panel ── */}
        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "12px 18px 10px",
          overflow: "hidden",
        }}>

          {/* Header row */}
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10, flexShrink: 0 }}>
            <span style={{
              fontSize: 8,
              fontWeight: 800,
              letterSpacing: "0.22em",
              textTransform: "uppercase" as const,
              color: "var(--sk-a, #5a9df9)",
              paddingTop: 6,
            }}>
              Typti Racket · Specifications
            </span>
            {discountCode && (
              <div style={{ textAlign: "right" }}>
                <p style={{
                  fontSize: 7,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase" as const,
                  color: "rgba(255,255,255,0.35)",
                  marginBottom: 3,
                }}>
                  Use code at checkout
                </p>
                <span style={{
                  display: "inline-block",
                  fontWeight: 900,
                  color: "#000",
                  background: "var(--sk-fill, #fff800)",
                  padding: "5px 14px",
                  borderRadius: 4,
                  fontSize: 20,
                  letterSpacing: "0.08em",
                  lineHeight: 1,
                }}>
                  {discountCode}
                </span>
              </div>
            )}
          </div>

          {/* Two-column spec grid — rows flex-fill all remaining height */}
          <div style={{ display: "flex", gap: 16, flex: 1, minHeight: 0 }}>
            {[leftSpecs, rightSpecs].map((col, ci) => (
              <div key={ci} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                {col.map((s, i) => (
                  <div
                    key={s.label}
                    style={{
                      flex: 1,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottom: i < col.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                      minHeight: 0,
                    }}
                  >
                    <span style={{ fontSize: 12, color: "rgba(255,255,255,0.42)", fontWeight: 500, whiteSpace: "nowrap" as const }}>
                      {s.label}
                    </span>
                    <span style={{ fontSize: 14, color: "#ffffff", fontWeight: 800, marginLeft: 8, textAlign: "right" as const }}>
                      {s.value}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Footer */}
          <div style={{
            flexShrink: 0,
            marginTop: 8,
            paddingTop: 6,
            borderTop: "1px solid rgba(255,255,255,0.07)",
            display: "flex",
            justifyContent: "flex-end",
          }}>
            <span style={{ fontSize: 9, color: "rgba(255,255,255,0.25)", letterSpacing: "0.04em" }}>
              playbookpaddles.com
            </span>
          </div>
        </div>
      </div>

      {/* Bottom accent bar */}
      <div style={{ height: 3, flexShrink: 0, background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.35 * var(--sk-k, 1)))" }} />
    </div>
  );
}

// ── Page client component ─────────────────────────────────────────────────────

export default function SpecsClient({ rackets }: { rackets: Racket[] }) {
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const downloadOne = async (racket: Racket, index: number) => {
    const el = cardRefs.current[index];
    if (!el) return;
    setDownloading(racket.slug);
    try {
      const dataUrl = await toPng(el, {
        pixelRatio: 2,
        width: CARD_W,
        height: CARD_H,
      });
      const a = document.createElement("a");
      a.download =
        `${racket.brand}-${racket.name}-typti-specs`
          .replace(/\s+/g, "-")
          .replace(/[^a-zA-Z0-9-]/g, "")
          .toLowerCase() + ".png";
      a.href = dataUrl;
      a.click();
    } catch (e) {
      console.error("PNG export failed", e);
    } finally {
      setDownloading(null);
    }
  };

  const downloadAll = async () => {
    setDownloadingAll(true);
    for (let i = 0; i < rackets.length; i++) {
      await downloadOne(rackets[i], i);
      await new Promise((r) => setTimeout(r, 350));
    }
    setDownloadingAll(false);
  };

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)", paddingTop: "calc(var(--topbar-h, 72px) + 20px)" }}>
      <div className="container-xl py-10">

        {/* Page header */}
        <div className="pt-6 pb-6 mb-8" style={{ borderBottom: "1px solid var(--border)" }}>
          <p className="text-xs font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--sk-a, #5a9df9)" }}>
            {rackets.length} Spec Sheets
          </p>
          <h1
            className="text-5xl md:text-6xl font-extrabold tracking-tight mb-3"
            style={{ color: "var(--text-primary)" }}
          >
            Typti Racket Specs
          </h1>
          <p className="text-base max-w-lg mb-5" style={{ color: "var(--text-muted)" }}>
            Download a PNG spec sheet for any racket — thumbnail-sized, great for sharing.
          </p>
          <button
            onClick={downloadAll}
            disabled={downloadingAll || downloading !== null}
            className="inline-flex items-center gap-2 font-bold text-sm px-6 py-3 rounded-xl transition-all"
            style={{
              background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.15 * var(--sk-k, 1)))",
              color: "var(--sk-a, #5a9df9)",
              border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.35 * var(--sk-k, 1)))",
              opacity: (downloadingAll || downloading !== null) ? 0.6 : 1,
            }}
          >
            {downloadingAll
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Download className="w-4 h-4" />}
            {downloadingAll ? "Downloading all…" : "Download All PNGs"}
          </button>
        </div>

        {/* Grid — cards overflow horizontally on small screens, scroll */}
        <div className="flex flex-col gap-6">
          {rackets.map((racket, i) => (
            <div key={racket.slug} className="flex flex-col gap-3">
              {/* Scrollable wrapper so the fixed-width card doesn't break layout */}
              <div style={{ overflowX: "auto" }}>
                <div
                  ref={(el) => { cardRefs.current[i] = el; }}
                  style={{
                    width: CARD_W,
                    height: CARD_H,
                    borderRadius: 16,
                    overflow: "hidden",
                    border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.15 * var(--sk-k, 1)))",
                  }}
                >
                  <SpecSheetCard racket={racket} />
                </div>
              </div>

              {/* Download button */}
              <button
                onClick={() => downloadOne(racket, i)}
                disabled={downloading !== null || downloadingAll}
                className="inline-flex items-center gap-2 font-bold text-sm px-4 py-2.5 rounded-xl transition-all active:scale-95 w-fit"
                style={{
                  background: downloading === racket.slug ? "rgba(var(--sk-a-rgb, 90,157,249), calc(0.20 * var(--sk-k, 1)))" : "rgba(var(--sk-a-rgb, 90,157,249), calc(0.10 * var(--sk-k, 1)))",
                  color: "var(--sk-a, #5a9df9)",
                  border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.28 * var(--sk-k, 1)))",
                }}
              >
                {downloading === racket.slug
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Download className="w-4 h-4" />}
                {downloading === racket.slug ? "Generating…" : "Download PNG"}
              </button>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}
