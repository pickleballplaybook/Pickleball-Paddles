import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowLeft, Tag, CheckCircle2, Zap } from "lucide-react";
import { siteConfig } from "@/config/site";
import { paddles as allPaddles } from "@/data/paddles";

const DISCOUNT_CODE = "PBLR";
const DISCOUNT_PCT = 15;

function withPBLR(url: string): string {
  try {
    const u = new URL(url);
    if (u.pathname.startsWith("/discount/")) {
      const redirect = u.searchParams.get("redirect") ?? "/";
      const scaRef = u.searchParams.get("sca_ref");
      const out = new URL(`https://lockerroompickleball.com/discount/${DISCOUNT_CODE}`);
      out.searchParams.set("redirect", redirect);
      if (scaRef) out.searchParams.set("sca_ref", scaRef);
      return out.toString();
    }
    const scaRef = u.searchParams.get("sca_ref");
    const out = new URL(`https://lockerroompickleball.com/discount/${DISCOUNT_CODE}`);
    out.searchParams.set("redirect", u.pathname);
    if (scaRef) out.searchParams.set("sca_ref", scaRef);
    return out.toString();
  } catch {
    return url;
  }
}

function isLockerRoomPaddle(p: (typeof allPaddles)[number]) {
  return !p.discontinued && (
    p.discountLink?.includes("lockerroompickleball.com") ||
    !!p.lockerRoomLink
  );
}

function calcDiscountedPrice(price: string): string | null {
  const base = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(base)) return null;
  return `$${(base * (1 - DISCOUNT_PCT / 100)).toFixed(2)}`;
}

export async function generateStaticParams() {
  return allPaddles
    .filter(isLockerRoomPaddle)
    .map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const paddle = allPaddles.find((p) => p.slug === params.slug);
  if (!paddle || !isLockerRoomPaddle(paddle)) return {};
  const title = `${paddle.brand} ${paddle.name} — 15% Off at Locker Room Pickleball`;
  const description = `Shop the ${paddle.brand} ${paddle.name} at Locker Room Pickleball with code ${DISCOUNT_CODE} for ${DISCOUNT_PCT}% off. ${paddle.tagline ?? ""}`.trim();
  const url = `${siteConfig.siteUrl}/locker-room/${params.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: siteConfig.name },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function LockerRoomPaddlePage({
  params,
}: {
  params: { slug: string };
}) {
  const paddle = allPaddles.find((p) => p.slug === params.slug);
  if (!paddle || !isLockerRoomPaddle(paddle)) notFound();

  const buyUrl = withPBLR(paddle.lockerRoomLink ?? paddle.discountLink!);
  const discountedPrice = paddle.price ? calcDiscountedPrice(paddle.price) : null;

  const specs = [
    { label: "Shape",        value: paddle.shape },
    { label: "Thickness",    value: paddle.thickness },
    { label: "Swing Weight", value: paddle.swingWeight ? String(paddle.swingWeight) : null },
    { label: "Twist Weight", value: paddle.twistWeight ? String(paddle.twistWeight) : null },
    { label: "Weight",       value: paddle.weight ?? null },
    { label: "Surface",      value: paddle.surface ?? null },
    { label: "Length",       value: paddle.paddleLength ?? null },
    { label: "Width",        value: paddle.paddleWidth ?? null },
    { label: "Handle",       value: paddle.handleLength ?? null },
  ].filter((s): s is { label: string; value: string } => !!s.value);

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.siteUrl },
      { "@type": "ListItem", position: 2, name: "Locker Room Pickleball", item: `${siteConfig.siteUrl}/locker-room` },
      { "@type": "ListItem", position: 3, name: `${paddle.brand} ${paddle.name}`, item: `${siteConfig.siteUrl}/locker-room/${params.slug}` },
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
            <ol className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider flex-wrap">
              <li>
                <Link href="/" className="transition-colors hover:text-brand-400" style={{ color: "var(--text-muted)" }}>
                  Home
                </Link>
              </li>
              <span style={{ color: "var(--text-muted)" }}>/</span>
              <li>
                <Link href="/locker-room" className="transition-colors hover:text-brand-400" style={{ color: "var(--text-muted)" }}>
                  Locker Room Pickleball
                </Link>
              </li>
              <span style={{ color: "var(--text-muted)" }}>/</span>
              <li style={{ color: "var(--text-primary)" }}>{paddle.brand} {paddle.name}</li>
            </ol>
          </nav>

          {/* Back link */}
          <Link
            href="/locker-room"
            className="inline-flex items-center gap-1.5 text-sm font-semibold mb-10 transition-colors hover:text-brand-400"
            style={{ color: "var(--text-muted)" }}
          >
            <ArrowLeft className="w-4 h-4" />
            All Locker Room Paddles
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start max-w-5xl">

            {/* Left — image */}
            <div
              className="rounded-2xl flex items-center justify-center p-10"
              style={{ background: "var(--bg-card)", border: "1px solid rgba(255,255,255,0.08)", minHeight: "380px" }}
            >
              <Image
                src={paddle.image ?? "/images/paddles/placeholder.png"}
                alt={`${paddle.brand} ${paddle.name}`}
                width={360}
                height={360}
                className="object-contain"
                style={{ maxHeight: "320px", width: "auto" }}
                priority
              />
            </div>

            {/* Right — info */}
            <div className="flex flex-col gap-6">

              {/* Header */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Tag className="w-3.5 h-3.5" style={{ color: "var(--sk-a, #EF4444)" }} />
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #EF4444)" }}>
                    {paddle.brand} · Locker Room Pickleball
                  </p>
                </div>
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-1" style={{ color: "var(--text-primary)" }}>
                  {paddle.name}
                </h1>
                <p className="text-base font-medium" style={{ color: "var(--text-muted)" }}>
                  {paddle.shape} — {paddle.thickness}
                </p>
                {paddle.tagline && (
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {paddle.tagline}
                  </p>
                )}
              </div>

              {/* Specs */}
              {specs.length > 0 && (
                <div
                  className="grid grid-cols-3 gap-2 p-4 rounded-xl"
                  style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
                >
                  {specs.map((spec) => (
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

              {/* Discount callout */}
              <div
                className="flex items-center gap-3 px-4 py-3 rounded-xl"
                style={{ background: "rgba(var(--sk-a-rgb, 239,68,68), calc(0.1 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 239,68,68), calc(0.3 * var(--sk-k, 1)))" }}
              >
                <Zap className="w-4 h-4 flex-shrink-0" style={{ color: "var(--sk-a, #EF4444)" }} />
                <p className="text-sm font-semibold" style={{ color: "var(--sk-a, #EF4444)" }}>
                  {DISCOUNT_PCT}% off — use code{" "}
                  <span className="font-mono font-bold">{DISCOUNT_CODE}</span> at checkout
                </p>
              </div>

              {/* Price + CTA */}
              {paddle.price && (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-0.5" style={{ color: "var(--text-muted)" }}>
                      Price at Locker Room
                    </p>
                    <div className="flex items-baseline gap-2">
                      {discountedPrice && (
                        <p className="text-3xl font-extrabold" style={{ color: "var(--text-primary)" }}>
                          {discountedPrice}
                        </p>
                      )}
                      <p
                        className={discountedPrice ? "text-lg font-semibold line-through" : "text-3xl font-extrabold"}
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
                    <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--sk-a, #EF4444)" }}>
                      {DISCOUNT_PCT}% OFF
                    </p>
                  </div>
                </div>
              )}

              <a
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="w-full inline-flex items-center justify-center gap-2 font-bold text-sm py-4 rounded-xl text-white transition-all hover:scale-[1.01]"
                style={{ background: "var(--sk-fill, #DC2626)", fontSize: "1rem" }}
              >
                Shop at Locker Room — {DISCOUNT_PCT}% Off <ArrowRight className="w-4 h-4" />
              </a>
              <p className="text-xs text-center -mt-3" style={{ color: "var(--text-muted)" }}>
                Enter code <span className="font-mono font-semibold">{DISCOUNT_CODE}</span> at checkout
              </p>

              {/* Full review link */}
              <div className="flex gap-3">
                <Link
                  href={`/paddles/${paddle.slug}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 font-semibold text-sm py-3 rounded-xl transition-all hover:scale-[1.01]"
                  style={{ border: "1px solid rgba(255,255,255,0.15)", color: "var(--text-primary)" }}
                >
                  Read Full Review
                </Link>
                <Link
                  href="/locker-room"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 font-semibold text-sm py-3 rounded-xl transition-all hover:scale-[1.01]"
                  style={{ border: "1px solid rgba(255,255,255,0.15)", color: "var(--text-muted)" }}
                >
                  All LR Paddles
                </Link>
              </div>
            </div>
          </div>

          {/* Court notes */}
          {paddle.courtNotes && (
            <div
              className="mt-14 max-w-3xl rounded-2xl p-7"
              style={{ background: "var(--bg-card)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <h2 className="text-base font-extrabold mb-3" style={{ color: "var(--text-primary)" }}>
                On-Court Performance
              </h2>
              <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: "var(--text-muted)" }}>
                {paddle.courtNotes}
              </p>
            </div>
          )}

          {/* Final verdict */}
          {paddle.finalVerdict && (
            <div
              className="mt-6 max-w-3xl rounded-2xl p-7"
              style={{ background: "var(--bg-card)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <h2 className="text-base font-extrabold mb-3" style={{ color: "var(--text-primary)" }}>
                Final Verdict
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                {paddle.finalVerdict}
              </p>
            </div>
          )}

          {/* Buy reasons */}
          {paddle.buyReasons && paddle.buyReasons.length > 0 && (
            <div className="mt-6 max-w-3xl">
              <h2 className="text-base font-extrabold mb-4" style={{ color: "var(--text-primary)" }}>
                Buy if...
              </h2>
              <div className="flex flex-col gap-2">
                {paddle.buyReasons.map((reason, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "var(--sk-a, #EF4444)" }} />
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>{reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom CTA */}
          <div className="mt-14 max-w-3xl">
            <a
              href={buyUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="w-full inline-flex items-center justify-center gap-2 font-bold py-4 rounded-xl text-white transition-all hover:scale-[1.01]"
              style={{ background: "var(--sk-fill, #DC2626)" }}
            >
              Shop {paddle.brand} {paddle.name} at Locker Room <ArrowRight className="w-4 h-4" />
            </a>
            <p className="text-xs text-center mt-2" style={{ color: "var(--text-muted)" }}>
              Use code <span className="font-mono font-semibold">{DISCOUNT_CODE}</span> at checkout for {DISCOUNT_PCT}% off ·{" "}
              <span style={{ color: "var(--text-muted)" }}>Affiliate link</span>
            </p>
          </div>

        </div>
      </div>
    </>
  );
}
