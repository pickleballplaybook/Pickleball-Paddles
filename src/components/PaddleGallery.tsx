"use client";

import { useState } from "react";

interface Props {
  mainImage: string;
  alt: string;
  additionalImages?: string[];
  badge?: string;
  heroName?: string;
  accentColor?: string;
}

export default function PaddleGallery({ mainImage, alt, additionalImages = [], badge, heroName, accentColor }: Props) {
  const accent = accentColor ?? "var(--sk-a, #e11d48)";
  const longestWord = Math.max(4, ...(heroName ?? "").split(/\s+/).map((w) => w.length));
  const allImages = [mainImage, ...additionalImages.filter(Boolean)];
  const [selected, setSelected] = useState(0);
  const hasMultiple = allImages.length > 1;

  const thumbs = allImages.map((img, i) => (
    <button
      key={i}
      onClick={() => setSelected(i)}
      className="rounded-xl overflow-hidden flex-shrink-0 p-1 transition-all"
      style={{
        width: 68,
        height: 68,
        border: i === selected ? `2px solid ${accent}` : "1px solid var(--flip-card-border)",
        background: heroName ? "rgba(255,255,255,0.05)" : "var(--flip-bg)",
        outline: "none",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt={`${alt} view ${i + 1}`} className="w-full h-full object-contain" draggable={false} />
    </button>
  ));

  // ── Standard (no hero) ────────────────────────────────────────────────────────
  if (!heroName) {
    return (
      <div className="w-full flex flex-col gap-3">
        <div
          className="relative rounded-3xl border w-full overflow-hidden"
          style={{ background: "var(--flip-bg-card)", borderColor: "var(--flip-card-border)", aspectRatio: "1 / 1" }}
        >
          {hasMultiple && (
            <div className="hidden lg:flex absolute left-3 top-3 bottom-3 flex-col gap-2 overflow-y-auto z-10">
              {thumbs}
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={allImages[selected]}
            alt={alt}
            className={hasMultiple
              ? "absolute inset-0 w-full h-full object-contain p-8 lg:pt-10 lg:pr-10 lg:pb-10 lg:pl-24"
              : "absolute inset-0 w-full h-full object-contain p-8 lg:p-10"}
            style={{ transition: "opacity 0.12s ease" }}
          />
          {badge && (
            <span className="absolute bottom-4 left-1/2 -translate-x-1/2 badge badge-amber text-sm px-3 py-1 whitespace-nowrap">
              {badge}
            </span>
          )}
        </div>
        {hasMultiple && (
          <div className="lg:hidden flex flex-row gap-2 overflow-x-auto pb-1">{thumbs}</div>
        )}
      </div>
    );
  }

  // ── Hero (breakout) mode ──────────────────────────────────────────────────────
  //
  // HOW THE BREAKOUT WORKS:
  //   • The outer div uses paddingBottom: "100%" — this gives it an EXPLICIT height
  //     equal to its width (required for % heights on absolutely-positioned children).
  //   • The dark background card is position:absolute filling inset:0, so it fills
  //     the outer div exactly (square). It has overflow:hidden + border-radius for
  //     its own rounded corners, BUT it does NOT contain the product image.
  //   • The product image is a SIBLING of the background card inside the outer div.
  //     It is position:absolute with height:114% — which now resolves correctly to
  //     114% of the outer div's explicit height → the image is 14% taller than the
  //     background card and extends below it.
  //   • The outer div itself has NO overflow:hidden, so the image overflow is visible.
  //   • objectPosition:"center bottom" anchors the image content to the bottom of the
  //     img element, so the product's handle/base exits the card.
  //
  return (
    <div className="w-full flex flex-col gap-3">

      {/*
        Outer: paddingBottom creates explicit square height.
        position:relative → containing block for all absolute children.
        NO overflow:hidden → image is allowed to extend below.
      */}
      <div style={{ position: "relative", width: "100%", paddingBottom: "100%" }}>

        {/* ── Background card (sibling of the image, NOT its parent) ── */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 24,
            overflow: "hidden",
            background: "var(--flip-bg-card)",
            border: "1px solid var(--flip-card-border)",
            containerType: "inline-size",
          }}
        >
          {/* Product name at the very top — peeks above/behind the product */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              padding: "18px 22px 0",
              pointerEvents: "none",
              zIndex: 1,
            }}
          >
            <span
              style={{
                display: "block",
                // Shrinks so the longest word fits the card on one line
                fontSize: `min(clamp(50px, 14vw, 120px), calc(88cqw / ${(longestWord * 0.72).toFixed(2)}))`,
                fontWeight: 900,
                textTransform: "uppercase",
                letterSpacing: "-0.035em",
                color: "rgba(255,255,255,0.12)",
                lineHeight: 0.86,
                wordBreak: "break-word",
                userSelect: "none",
                fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
              }}
            >
              {heroName}
            </span>
          </div>

          {/* Soft light at the bottom */}
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: "40%",
              background: `linear-gradient(to bottom, transparent, rgba(255,255,255,0.05))`,
              pointerEvents: "none",
              zIndex: 2,
            }}
          />
        </div>

        {/* Desktop thumbnail strip — sibling of background, z above image */}
        {hasMultiple && (
          <div
            className="hidden lg:flex flex-col gap-2 overflow-y-auto"
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              bottom: 12,
              zIndex: 20,
            }}
          >
            {thumbs}
          </div>
        )}

        {/*
          Product image — sibling of the background card, NOT inside it.
          height:114% resolves to 114% of the outer div's explicit height.
          objectPosition:"center bottom" anchors the product to the img bottom,
          so when the img overflows the outer div, the product handle is what exits.
        */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={allImages[selected]}
          alt={alt}
          style={{
            position: "absolute",
            top: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: hasMultiple ? "78%" : "92%",
            height: "114%",
            objectFit: "contain",
            objectPosition: "center bottom",
            filter: `drop-shadow(0 32px 64px rgba(0,0,0,0.95)) drop-shadow(0 8px 24px rgba(0,0,0,0.7))`,
            transition: "opacity 0.12s ease",
            zIndex: 10,
          }}
        />

        {badge && (
          <span
            className="badge badge-amber text-sm px-3 py-1 whitespace-nowrap"
            style={{
              position: "absolute",
              bottom: "-10%",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 15,
            }}
          >
            {badge}
          </span>
        )}
      </div>

      {/* Mobile-only spacer: reserves room for the 14% image overflow so the
          content below the gallery is not hidden behind the product image. */}
      <div className="block lg:hidden" style={{ height: "14vw" }} />

      {/* Mobile thumbnail strip */}
      {hasMultiple && (
        <div className="lg:hidden flex flex-row gap-2 overflow-x-auto pb-1">
          {thumbs}
        </div>
      )}
    </div>
  );
}
