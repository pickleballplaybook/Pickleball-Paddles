import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Tag, CheckCircle2, Zap } from "lucide-react";
import { siteConfig } from "@/config/site";
import { paddles as allPaddles } from "@/data/paddles";

const PAGE_URL = `${siteConfig.siteUrl}/locker-room`;
const DISCOUNT_CODE = "PBLR";
const DISCOUNT_PCT = 15;

// Rewrites any lockerroompickleball.com link to auto-apply PBLR at checkout.
// Handles both direct /products/... URLs and existing /discount/CODE?redirect=... URLs.
function withPBLR(url: string): string {
  try {
    const u = new URL(url);
    if (u.pathname.startsWith("/discount/")) {
      // Already discount-format — swap the code, preserve everything else
      const redirect = u.searchParams.get("redirect") ?? "/";
      const scaRef = u.searchParams.get("sca_ref");
      const out = new URL(`https://lockerroompickleball.com/discount/${DISCOUNT_CODE}`);
      out.searchParams.set("redirect", redirect);
      if (scaRef) out.searchParams.set("sca_ref", scaRef);
      return out.toString();
    }
    // Direct product URL — wrap in discount format
    const scaRef = u.searchParams.get("sca_ref");
    const out = new URL(`https://lockerroompickleball.com/discount/${DISCOUNT_CODE}`);
    out.searchParams.set("redirect", u.pathname);
    if (scaRef) out.searchParams.set("sca_ref", scaRef);
    return out.toString();
  } catch {
    return url;
  }
}

export const metadata: Metadata = {
  title: "Shop Locker Room Pickleball — 15% Off Code PBLR",
  description:
    "Shop the best pickleball paddles at Locker Room Pickleball with code PBLR for 15% off at checkout. Every link on this page is connected to Locker Room's full paddle selection.",
  keywords: [
    "locker room pickleball discount code",
    "locker room pickleball PBLR",
    "locker room pickleball 15% off",
    "locker room pickleball paddles",
    "locker room pickleball coupon",
  ],
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: "Shop Locker Room Pickleball — 15% Off Code PBLR",
    description: "Use code PBLR for 15% off at Locker Room Pickleball. Shop the full paddle selection with your discount already applied.",
    url: PAGE_URL,
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: "Shop Locker Room Pickleball — 15% Off Code PBLR",
    description: "Use code PBLR for 15% off at Locker Room Pickleball.",
  },
};

function calcDiscountedPrice(price: string): string | null {
  const base = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(base)) return null;
  return `$${(base * (1 - DISCOUNT_PCT / 100)).toFixed(2)}`;
}

// Newest additions go at the TOP — prepend new slugs here when adding a paddle
const LR_ORDER = [
  "six-zero-coral-pro-flat-top-blackout-elongated",
  "six-zero-coral-pro-flat-top-whiteout-elongated",
  "bread-and-butter-loco-2-hybrid",
  "bread-and-butter-loco-2-elongated",
  "selkirk-boomstik-st-widebody",
  "selkirk-boomstik-st-elongated",
  "honolulu-j6cr-m105-crystal-blue-elongated",
  "friday-aura-pro-elongated",
];

const lrPaddles = allPaddles
  .filter(
    (p) => !p.discontinued && (
      p.discountLink?.includes("lockerroompickleball.com") ||
      !!p.lockerRoomLink
    )
  )
  .sort((a, b) => {
    const ai = LR_ORDER.indexOf(a.slug);
    const bi = LR_ORDER.indexOf(b.slug);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

export default function LockerRoomPage() {
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.siteUrl },
      { "@type": "ListItem", position: 2, name: "Locker Room Pickleball", item: PAGE_URL },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <div className="min-h-screen pt-[156px] pb-24" style={{ background: "var(--bg-page)" }}>
        <div className="container-xl py-12">

          {/* Breadcrumbs */}
          <nav className="mb-6" aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
              <li>
                <Link href="/" className="transition-colors hover:text-brand-400" style={{ color: "var(--text-muted)" }}>
                  Home
                </Link>
              </li>
              <span style={{ color: "var(--text-muted)" }}>/</span>
              <li style={{ color: "var(--text-primary)" }}>Locker Room Pickleball</li>
            </ol>
          </nav>

          {/* Hero */}
          <div className="mb-14 max-w-3xl">
            <div className="flex items-center gap-2 mb-4">
              <Tag className="w-4 h-4" style={{ color: "var(--sk-a, #EF4444)" }} />
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #EF4444)" }}>
                Shop Locker Room Pickleball
              </p>
            </div>
            <h1
              className="text-4xl md:text-5xl font-extrabold tracking-tight mb-5 leading-tight"
              style={{ color: "var(--text-primary)" }}
            >
              15% Off at<br />Locker Room Pickleball
            </h1>
            <p className="text-lg leading-relaxed mb-6" style={{ color: "var(--text-muted)" }}>
              Use code{" "}
              <code
                className="font-mono font-bold px-2 py-0.5 rounded"
                style={{ background: "rgba(var(--sk-a-rgb, 239,68,68), calc(0.15 * var(--sk-k, 1)))", color: "var(--sk-a, #EF4444)" }}
              >
                {DISCOUNT_CODE}
              </code>{" "}
              at checkout on{" "}
              <a
                href="https://lockerroompickleball.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
                style={{ color: "var(--sk-a, #EF4444)" }}
              >
                lockerroompickleball.com
              </a>{" "}
              for <strong style={{ color: "var(--text-primary)" }}>15% off</strong> any paddle in their catalog.
            </p>

            {/* Code callout */}
            <div
              className="inline-flex items-center gap-3 px-5 py-3.5 rounded-2xl mb-6"
              style={{ background: "rgba(var(--sk-a-rgb, 239,68,68), calc(0.1 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 239,68,68), calc(0.35 * var(--sk-k, 1)))" }}
            >
              <Zap className="w-5 h-5 flex-shrink-0" style={{ color: "var(--sk-a, #EF4444)" }} />
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--sk-a, #EF4444)" }}>
                  15% off — enter code at checkout
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Copy{" "}
                  <span className="font-mono font-semibold">{DISCOUNT_CODE}</span>
                  {" "}and paste it into the discount field at Locker Room checkout
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              {["15% Off Any Paddle", "Huge Brand Selection", "Free Shipping Available"].map((t) => (
                <div key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: "var(--sk-a, #EF4444)" }} />
                  <span className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Paddle cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
            {lrPaddles.map((paddle) => {
              const discountedPrice = paddle.price ? calcDiscountedPrice(paddle.price) : null;

              const specs = [
                { label: "Shape",     value: paddle.shape },
                { label: "Thickness", value: paddle.thickness },
                { label: "SW",        value: paddle.swingWeight ? String(paddle.swingWeight) : "—" },
                { label: "TW",        value: paddle.twistWeight ? String(paddle.twistWeight) : "—" },
                { label: "Weight",    value: paddle.weight ?? "—" },
                { label: "Surface",   value: paddle.surface ?? "—" },
              ].filter((s) => s.value && s.value !== "—");

              return (
                <div
                  key={paddle.id}
                  className="rounded-2xl overflow-hidden flex flex-col"
                  style={{ background: "var(--bg-card)", border: "1px solid rgba(255,255,255,0.08)" }}
                >
                  {/* Image */}
                  <Link href={`/locker-room/${paddle.slug}`}>
                    <div
                      className="relative flex items-center justify-center p-8 transition-opacity hover:opacity-90"
                      style={{ background: "rgba(255,255,255,0.03)", minHeight: "280px" }}
                    >
                      <Image
                        src={paddle.image ?? "/images/paddles/placeholder.png"}
                        alt={`${paddle.brand} ${paddle.name}`}
                        width={280}
                        height={280}
                        className="object-contain"
                        style={{ maxHeight: "240px", width: "auto" }}
                      />
                    </div>
                  </Link>

                  {/* Info */}
                  <div className="p-6 flex flex-col flex-1">
                    <div className="mb-4">
                      <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--sk-a, #EF4444)" }}>
                        {paddle.brand}
                      </p>
                      <Link href={`/locker-room/${paddle.slug}`} className="hover:underline underline-offset-2">
                        <h2 className="text-xl font-extrabold mb-1" style={{ color: "var(--text-primary)" }}>
                          {paddle.name}
                        </h2>
                      </Link>
                      <p className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
                        {paddle.shape} — {paddle.thickness}
                      </p>
                    </div>

                    {/* Specs grid */}
                    {specs.length > 0 && (
                      <div
                        className="grid grid-cols-3 gap-2 mb-5 p-4 rounded-xl"
                        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
                      >
                        {specs.slice(0, 6).map((spec) => (
                          <div key={spec.label} className="text-center">
                            <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--text-muted)" }}>
                              {spec.label}
                            </p>
                            <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                              {spec.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Price + CTA */}
                    <div className="mt-auto">
                      {paddle.price && (
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider mb-0.5" style={{ color: "var(--text-muted)" }}>
                              Price at Locker Room
                            </p>
                            <div className="flex items-baseline gap-2">
                              {discountedPrice && (
                                <p className="text-2xl font-extrabold" style={{ color: "var(--text-primary)" }}>
                                  {discountedPrice}
                                </p>
                              )}
                              <p
                                className={discountedPrice ? "text-base font-semibold line-through" : "text-2xl font-extrabold"}
                                style={{ color: discountedPrice ? "var(--text-muted)" : "var(--text-primary)" }}
                              >
                                {paddle.price}
                              </p>
                            </div>
                          </div>
                          <div
                            className="px-3 py-1.5 rounded-xl"
                            style={{ background: "rgba(var(--sk-a-rgb, 239,68,68), calc(0.15 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 239,68,68), calc(0.3 * var(--sk-k, 1)))" }}
                          >
                            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--sk-a, #EF4444)" }}>
                              {DISCOUNT_PCT}% OFF
                            </p>
                          </div>
                        </div>
                      )}

                      <a
                        href={withPBLR(paddle.lockerRoomLink ?? paddle.discountLink!)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className="w-full inline-flex items-center justify-center gap-2 font-bold text-sm py-3.5 rounded-xl text-white transition-all hover:scale-[1.01]"
                        style={{ background: "var(--sk-fill, #DC2626)" }}
                      >
                        Shop at Locker Room <ArrowRight className="w-4 h-4" />
                      </a>
                      <p className="text-[11px] text-center mt-2" style={{ color: "var(--text-muted)" }}>
                        Enter code <span className="font-mono font-semibold">{DISCOUNT_CODE}</span> at checkout — {DISCOUNT_PCT}% off
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* How it works */}
          <div
            className="rounded-2xl p-6 max-w-3xl mb-10"
            style={{ background: "var(--bg-card)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <h2 className="text-base font-extrabold mb-2" style={{ color: "var(--text-primary)" }}>
              How the discount works
            </h2>
            <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--text-muted)" }}>
              Click any paddle above to go to Locker Room Pickleball, then enter code{" "}
              <span className="font-mono font-semibold" style={{ color: "var(--sk-a, #EF4444)" }}>{DISCOUNT_CODE}</span> at checkout
              for <strong style={{ color: "var(--text-primary)" }}>{DISCOUNT_PCT}% off</strong>. The code works on any paddle
              in their catalog — not just the ones listed here.
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Links on this page are affiliate links. If you make a purchase, Playbook Reviews may earn a small
              commission at no extra cost to you. This never affects our reviews or recommendations.
            </p>
          </div>

          {/* Nav links */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/discount-codes"
              className="inline-flex items-center gap-2 font-bold text-sm px-6 py-3 rounded-xl transition-all hover:scale-[1.02]"
              style={{ border: "1px solid rgba(255,255,255,0.15)", color: "var(--text-primary)" }}
            >
              All discount codes
            </Link>
            <Link
              href="/paddles"
              className="inline-flex items-center gap-2 font-bold text-sm px-6 py-3 rounded-xl text-white transition-all hover:scale-[1.02]"
              style={{ background: "var(--sk-fill, #DC2626)" }}
            >
              Browse all paddles <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </div>
    </>
  );
}
