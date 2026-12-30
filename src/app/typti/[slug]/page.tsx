import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight, Check } from "lucide-react";
import { rackets, getRacketBySlug, getDiscountCode } from "@/data/rackets";
import { siteConfig } from "@/config/site";
import YouTubeEmbed from "@/components/YouTubeEmbed";
import type { Racket } from "@/types/racket";

interface Props {
  params: { slug: string };
}

export const revalidate = 3600;

export function generateStaticParams() {
  return rackets.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = getRacketBySlug(params.slug);
  if (!r) return {};

  const title = `${r.brand} ${r.name} Rally Racket Review`;
  const description =
    r.subtitle ||
    `${r.brand} ${r.name} Rally racket review — ${[r.headSize, r.weight, r.stringPattern].filter(Boolean).join(", ")}. Independently tested and reviewed.`;

  const url = `${siteConfig.siteUrl}/typti/${r.slug}`;
  return {
    title,
    description,
    keywords: ["rally racket", `${r.brand} rally`, `${r.brand} ${r.name} rally`, "typti", "typti racket"],
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "article",
      siteName: siteConfig.name,
      ...(r.image ? { images: [{ url: `${siteConfig.siteUrl}${r.image}`, alt: title }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

function getYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1);
    return u.searchParams.get("v");
  } catch { return null; }
}

function SpecRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between py-3 ${last ? "" : "border-b"}`}
      style={{ borderColor: "var(--border)" }}
    >
      <span className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>{label}</span>
      <span className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>{value}</span>
    </div>
  );
}

export default function TyptiRacketPage({ params }: Props) {
  const r = getRacketBySlug(params.slug);
  if (!r) notFound();

  const discountCode = getDiscountCode(r);
  const hasDiscount = r.amountOff && r.amountOff !== "" && r.amountOff !== "$0";
  const reviewVideoId = r.reviewUrl ? getYouTubeId(r.reviewUrl) : null;

  const specs: { label: string; value: string }[] = [
    r.weight         && { label: "Weight",                                                      value: r.weight },
    r.swingWeight    && { label: "Swing Weight",                                                value: String(r.swingWeight) },
    r.twistWeight    && { label: "Twist Weight",                                                value: String(r.twistWeight) },
    r.balancePoint   && { label: "Balance Point",                                               value: `${r.balancePoint} cm` },
    r.headSize       && { label: "Head Size",                                                   value: r.headSize },
    r.stringPattern  && { label: "String Pattern",                                              value: r.stringPattern },
    r.mains !== undefined && { label: "Mains (left → right)",                                  value: String(r.mains) },
    r.crosses !== undefined && { label: "Crosses (top → bottom)",                              value: String(r.crosses) },
    r.stringTension  && { label: "String Tension",                                             value: r.stringTension },
    r.length         && { label: "Length",                                                      value: r.length },
    r.material       && { label: "Material",                                                    value: r.material },
    r.construction   && { label: "Construction",                                                value: r.construction },
  ].filter((s): s is { label: string; value: string } => Boolean(s));

  // JSON-LD schemas
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${r.brand} ${r.name} Rally Racket`,
    brand: { "@type": "Brand", name: r.brand },
    description: r.subtitle || `${r.brand} ${r.name} Rally racket`,
    ...(r.image ? { image: `${siteConfig.siteUrl}${r.image}` } : {}),
    ...(r.price ? {
      offers: {
        "@type": "Offer",
        priceCurrency: "USD",
        price: parseFloat(r.price.replace(/[^0-9.]/g, "")).toFixed(2),
        availability: "https://schema.org/InStock",
        ...(r.discountLink ? { url: r.discountLink } : {}),
      },
    } : {}),
    review: {
      "@type": "Review",
      author: { "@type": "Person", name: "Austin Hardy" },
      publisher: { "@type": "Organization", name: siteConfig.name },
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home",          item: siteConfig.siteUrl },
      { "@type": "ListItem", position: 2, name: "Rally Rackets", item: `${siteConfig.siteUrl}/typti` },
      { "@type": "ListItem", position: 3, name: `${r.brand} ${r.name}`, item: `${siteConfig.siteUrl}/typti/${r.slug}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <div className="min-h-screen pt-[156px]" style={{ background: "var(--bg-page)" }}>
        <div className="container-xl py-10">

          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-8">
            <ol className="inline-flex flex-wrap items-center gap-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
              <li><Link href="/" className="transition-colors hover:text-brand-500">Home</Link></li>
              <li aria-hidden><ChevronRight className="w-3.5 h-3.5" /></li>
              <li>
                <Link href="/typti" className="inline-flex items-center gap-1 transition-colors hover:text-brand-500">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Rally Rackets
                </Link>
              </li>
              <li aria-hidden><ChevronRight className="w-3.5 h-3.5" /></li>
              <li aria-current="page" className="font-semibold" style={{ color: "var(--text-primary)" }}>
                {r.brand} {r.name}
              </li>
            </ol>
          </nav>

          {/* Top 2-col: image | header */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-8 items-start">

            {/* Image — same breakout structure as PaddleGallery heroName mode */}
            <div className="lg:sticky lg:top-[140px] self-start">
              {/* paddingBottom:"100%" gives explicit height so % heights on absolute
                  children resolve correctly. The image is a SIBLING of the background
                  card, not inside it, so its overflow is never clipped. */}
              <div style={{ position: "relative", width: "100%", paddingBottom: "100%" }}>

                {/* Background card — sibling of the image */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: 24,
                    overflow: "hidden",
                    background: "linear-gradient(170deg, var(--sk-ink, #0d2244) 0%, var(--sk-ink, #060e1f) 60%, var(--sk-ink, #030810) 100%)",
                    border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.18 * var(--sk-k, 1)))",
                    boxShadow: "0 24px 72px rgba(0,0,0,0.6)",
                  }}
                >
                  <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "18px 22px 0", pointerEvents: "none", zIndex: 1 }}>
                    <span style={{
                      display: "block",
                      fontSize: "clamp(50px, 14vw, 120px)",
                      fontWeight: 900,
                      textTransform: "uppercase",
                      letterSpacing: "-0.035em",
                      color: "rgba(255,255,255,0.12)",
                      lineHeight: 0.86,
                      wordBreak: "break-word",
                      userSelect: "none",
                      fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
                    }}>
                      {r.name}
                    </span>
                  </div>
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "30%", background: "linear-gradient(to bottom, transparent, rgba(var(--sk-ink-rgb, 3,8,16), 0.9))", pointerEvents: "none", zIndex: 2 }} />
                </div>

                {/* Racket image — sibling of background, height:114% breaks out below */}
                {r.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.image}
                    alt={`${r.brand} ${r.name} Typti Racket`}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: "50%",
                      transform: "translateX(-50%)",
                      width: "92%",
                      height: "114%",
                      objectFit: "contain",
                      objectPosition: "center bottom",
                      filter: "drop-shadow(0 32px 64px rgba(0,0,0,0.95)) drop-shadow(0 8px 24px rgba(0,0,0,0.7))",
                      zIndex: 10,
                    }}
                  />
                ) : (
                  <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, zIndex: 10 }}>
                    <div className="w-20 h-20 rounded-full flex items-center justify-center" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.15 * var(--sk-k, 1)))" }}>
                      <span className="text-4xl font-black" style={{ color: "var(--sk-a, #5a9df9)" }}>T</span>
                    </div>
                    <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>Image coming soon</p>
                  </div>
                )}
              </div>
            </div>

            {/* Product header */}
            <div className="flex flex-col">

              {/* Sport badge */}
              <span
                className="self-start text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-5"
                style={{
                  background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.20 * var(--sk-k, 1)))",
                  color: "var(--sk-a, #5a9df9)",
                  border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))",
                }}
              >
                Typti Racket
              </span>

              <p
                className="text-[11px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded self-start mb-2"
                style={{ border: "1px solid var(--border)", color: "var(--text-muted)" }}
              >
                {r.brand}
              </p>

              <h1
                className="font-extrabold tracking-tight leading-tight mb-3"
                style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "var(--text-primary)" }}
              >
                {r.name}
              </h1>

              {r.subtitle && (
                <p className="text-base leading-relaxed mb-5" style={{ color: "var(--text-muted)" }}>
                  {r.subtitle}
                </p>
              )}

              {/* Price */}
              {r.price && (
                <div className="flex items-baseline gap-3 mb-5">
                  <span className="text-3xl font-extrabold" style={{ color: "var(--text-primary)" }}>
                    {r.price}
                  </span>
                  {hasDiscount && (
                    <span
                      className="text-sm font-bold px-3 py-1 rounded-full"
                      style={{
                        background: "rgba(var(--sk-a-rgb, 34,197,94), calc(0.15 * var(--sk-k, 1)))",
                        color: "var(--sk-a, #4ade80)",
                        border: "1px solid rgba(var(--sk-a-rgb, 34,197,94), calc(0.3 * var(--sk-k, 1)))",
                      }}
                    >
                      {r.amountOff} off
                    </span>
                  )}
                </div>
              )}

              {/* Discount code */}
              {discountCode && (
                <div className="flex items-center gap-2 flex-wrap mb-5">
                  <span className="text-sm" style={{ color: "var(--text-muted)" }}>Use code</span>
                  <span
                    className="inline-block font-extrabold text-sm px-3 py-1 rounded-lg tracking-[0.14em] select-all"
                    style={{
                      background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.12 * var(--sk-k, 1)))",
                      color: "var(--sk-a, #5a9df9)",
                      border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.30 * var(--sk-k, 1)))",
                    }}
                  >
                    {discountCode}
                  </span>
                  <span className="text-sm" style={{ color: "var(--text-muted)" }}>at checkout</span>
                </div>
              )}

              {/* CTA */}
              {r.discountLink && (
                <div className="flex flex-wrap gap-3 mb-3">
                  <a
                    href={r.discountLink}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex items-center gap-2 font-bold text-base px-8 py-4 rounded-2xl text-white transition-all duration-200 active:scale-[0.97]"
                    style={{
                      background: "var(--sk-fill, #5a9df9)",
                      border: "2px solid #ffffff",
                      boxShadow: "0 0 0 1px var(--sk-a, #0a64bc), 0 0 32px rgba(var(--sk-glow-rgb, 10,100,188), 0.35), 0 4px 12px rgba(0,0,0,0.25)",
                    }}
                  >
                    Buy at {r.brand}
                    <ArrowRight className="w-5 h-5" strokeWidth={2.5} />
                  </a>
                </div>
              )}
              {r.discountLink && (
                <p className="text-[11px] mb-6" style={{ color: "var(--text-muted)" }}>
                  Affiliate link. We may earn a commission — it never affects our recommendations.
                </p>
              )}

              {/* Specs card */}
              {specs.length > 0 && (
                <div
                  className="rounded-2xl p-5"
                  style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
                >
                  <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--sk-a, #5a9df9)" }}>
                    Specifications
                  </p>
                  {specs.map((s, i) => (
                    <SpecRow key={s.label} label={s.label} value={s.value} last={i === specs.length - 1} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Content column */}
          <div className="max-w-2xl mt-12">

            {/* Buy reasons */}
            {r.buyReasons && r.buyReasons.length > 0 && (
              <div
                className="rounded-2xl p-5 mb-8"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
              >
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--sk-a, #5a9df9)" }}>
                  Who Should Buy This Typti Racket
                </p>
                <ul className="flex flex-col gap-3">
                  {r.buyReasons.map((reason, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: "var(--sk-a, #5a9df9)" }} />
                      <span className="text-sm leading-snug" style={{ color: "var(--text-secondary)" }}>
                        {reason}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Skip reason */}
            {r.skipReason && (
              <div
                className="rounded-2xl p-5 mb-8"
                style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}
              >
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#f87171" }}>
                  Who Should Skip This Racket
                </p>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  {r.skipReason}
                </p>
              </div>
            )}

            {/* Verdict */}
            {r.verdict && (
              <div
                className="rounded-2xl p-6 mb-8"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
              >
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--sk-a, #5a9df9)" }}>
                  Austin&apos;s Verdict
                </p>
                <p className="text-base leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {r.verdict}
                </p>
              </div>
            )}

            {/* Video review */}
            {reviewVideoId && (
              <div className="mb-8">
                <p className="text-xs font-bold uppercase tracking-widest mb-5" style={{ color: "var(--sk-a, #5a9df9)" }}>
                  Typti Racket Video Review
                </p>
                <YouTubeEmbed videoId={reviewVideoId} title={`${r.brand} ${r.name} Typti Racket Review`} />
              </div>
            )}

            {/* Additional video reviews */}
            {r.featuredReviewUrls && r.featuredReviewUrls.map((url, i) => {
              const vid = getYouTubeId(url);
              if (!vid) return null;
              return (
                <div key={i} className="mb-8">
                  <p className="text-xs font-bold uppercase tracking-widest mb-5" style={{ color: "var(--sk-a, #5a9df9)" }}>
                    Additional Review
                  </p>
                  <YouTubeEmbed videoId={vid} title={`${r.brand} ${r.name} Typti Review ${i + 2}`} />
                </div>
              );
            })}

            {/* Back link */}
            <div className="mt-10 pt-8" style={{ borderTop: "1px solid var(--border)" }}>
              <Link
                href="/typti"
                className="inline-flex items-center gap-2 font-semibold text-sm transition-colors hover:text-brand-500"
                style={{ color: "var(--text-muted)" }}
              >
                <ArrowLeft className="w-4 h-4" />
                Back to all Typti Rackets
              </Link>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}
