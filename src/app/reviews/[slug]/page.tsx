import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { getPaddleBySlug, paddles, reviewDates } from "@/data/paddles";
import { fetchPlaylistVideos, getVideoForPaddle, getReviewGroups, extractYouTubeId } from "@/lib/youtube";
import { getCatalogStats } from "@/lib/catalogStats";
import { siteConfig } from "@/config/site";
import SpecBar from "@/components/SpecBar";
import YouTubeEmbed from "@/components/YouTubeEmbed";
import WhoItsFor from "@/components/WhoItsFor";
import XraySlider from "@/components/XraySlider";
import SeriesFeelMap from "@/components/SeriesFeelMap";
import PaddleFeelMap from "@/components/PaddleFeelMap";
import AffiliateBuyButton from "@/components/AffiliateBuyButton";
import type { Paddle } from "@/types";

export const revalidate = 3600;

interface Props {
  params: { slug: string };
}

export async function generateStaticParams() {
  return paddles
    .filter((p) => p.reviewUrl || p.manualVideoId)
    .map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const paddle = getPaddleBySlug(params.slug);
  if (!paddle) return {};
  const title = `${paddle.brand} ${paddle.name} Review — Pickleball Playbook`;
  const description = paddle.description
    ? `${paddle.description} Full on-court review with lab specs.`
    : `Full in-depth review of the ${paddle.brand} ${paddle.name}. ${paddle.shape} shape, ${paddle.thickness}, ${paddle.weight}.`;
  return {
    title,
    description,
    alternates: { canonical: `${siteConfig.siteUrl}/reviews/${paddle.slug}` },
    openGraph: {
      title,
      description,
      url: `${siteConfig.siteUrl}/reviews/${paddle.slug}`,
      type: "article",
      siteName: siteConfig.name,
      ...(paddle.image ? { images: [{ url: `${siteConfig.siteUrl}${paddle.image}`, alt: `${paddle.brand} ${paddle.name}` }] } : {}),
    },
  };
}

const PLAY_STYLE_LABELS: Record<string, string> = {
  power: "Power",
  control: "Control",
  "all-court": "All-Court",
  spin: "Spin",
};

function calcDiscountedPrice(price: string | undefined, amountOff: string | undefined): string | null {
  if (!price || !amountOff || !amountOff.trim() || amountOff === "$0") return null;
  const priceNum = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(priceNum)) return null;
  if (amountOff.endsWith("%")) {
    const pct = parseFloat(amountOff) / 100;
    if (isNaN(pct) || pct <= 0) return null;
    return `$${(priceNum * (1 - pct)).toFixed(2)}`;
  }
  if (amountOff.startsWith("$")) {
    const off = parseFloat(amountOff.slice(1));
    if (isNaN(off) || off <= 0) return null;
    return `$${(priceNum - off).toFixed(2)}`;
  }
  return null;
}

function SpecRow({ label, value, last }: { label: string; value?: string | number; last?: boolean }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div
      className={`flex items-center justify-between py-3 ${last ? "" : "border-b"}`}
      style={{ borderColor: "rgba(255,255,255,0.06)" }}
    >
      <span className="text-sm" style={{ color: "var(--flip-text-muted)" }}>{label}</span>
      <span className="text-sm font-bold font-mono" style={{ color: "var(--flip-text-head)" }}>{value}</span>
    </div>
  );
}

function SectionHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="mb-6">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] mb-1" style={{ color: "var(--sk-a, rgb(90,157,249))" }}>
        {eyebrow}
      </p>
      <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--flip-text-head)" }}>
        {title}
      </h2>
      {description && (
        <p className="text-sm mt-1 leading-relaxed" style={{ color: "var(--flip-text-muted)" }}>
          {description}
        </p>
      )}
    </div>
  );
}

export default async function ReviewPage({ params }: Props) {
  const paddle = getPaddleBySlug(params.slug);
  if (!paddle) notFound();

  const playlistVideos = await fetchPlaylistVideos();
  const resolved = await getVideoForPaddle(paddle, playlistVideos);
  if (!resolved.videoId) notFound();

  const videoId = resolved.videoId;

  // All paddles in the same series
  const seriesPaddles: Paddle[] = paddle.seriesSlug
    ? paddles.filter((p) => p.seriesSlug === paddle.seriesSlug)
    : [paddle];

  // Other paddles in the same review video (share videoId)
  const reviewGroups = await getReviewGroups(paddles, reviewDates);
  const thisGroup = reviewGroups.find((g) => g.videoId === videoId);
  const reviewedPaddles: Paddle[] = thisGroup
    ? thisGroup.paddles
        .map((rp) => paddles.find((p) => p.slug === rp.slug))
        .filter((p): p is Paddle => Boolean(p))
    : [paddle];

  const catalogStats = getCatalogStats();

  const hasXray = Boolean(paddle.xrayImage);
  const hasConstruction = Boolean(paddle.coreType || paddle.surface || paddle.manufacturing || hasXray);
  const seriesFeel = seriesPaddles.filter((p) => p.feelX !== undefined && p.feelY !== undefined);
  const hasWho = Boolean(paddle.buyReasons?.length || paddle.skipReason);

  // Shapes that appear more than once in this series — those rows need the paddle name shown
  const duplicatedShapes = new Set(
    seriesPaddles.map((sp) => sp.shape).filter((s, i, arr) => arr.indexOf(s) !== i)
  );

  const discountCode = siteConfig.discountCode;

  return (
    <div className="min-h-screen pt-[156px]" style={{ background: "var(--bg-page)" }}>

      {/* ── Breadcrumb ─────────────────────────────────────────────────────── */}
      <div className="container-xl pt-8 pb-0">
        <nav className="flex items-center gap-1.5 text-xs mb-6" style={{ color: "var(--flip-text-muted)" }}>
          <Link href="/" className="hover:underline">Home</Link>
          <ChevronRight className="w-3 h-3 opacity-50" />
          <Link href="/reviews" className="hover:underline">Paddle Reviews</Link>
          <ChevronRight className="w-3 h-3 opacity-50" />
          <span style={{ color: "var(--flip-text-head)" }}>{paddle.brand} {paddle.name}</span>
        </nav>
      </div>

      {/* ── Video — shown first ────────────────────────────────────────────── */}
      <div className="container-xl pb-10">
        <div className={paddle.featuredReviewUrls?.length ? "grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl" : "max-w-3xl"}>
          {/* Main review video */}
          <div>
            <YouTubeEmbed videoId={videoId} title={`${paddle.brand} ${paddle.name} Review`} />
            {reviewedPaddles.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-2 items-center">
                <span className="text-xs" style={{ color: "var(--flip-text-muted)" }}>Also reviewed:</span>
                {reviewedPaddles
                  .filter((rp) => rp.slug !== paddle.slug)
                  .map((rp) => (
                    <Link
                      key={rp.slug}
                      href={`/reviews/${rp.slug}`}
                      className="text-xs font-semibold hover:underline"
                      style={{ color: "var(--sk-a, rgb(90,157,249))" }}
                    >
                      {rp.name}
                    </Link>
                  ))}
              </div>
            )}
          </div>

          {/* Featured / Top 10 videos */}
          {paddle.featuredReviewUrls?.map((url) => {
            const fvid = extractYouTubeId(url);
            if (!fvid) return null;
            return (
              <div key={fvid}>
                <p className="text-[10px] font-extrabold uppercase tracking-widest mb-2" style={{ color: "var(--flip-text-muted)" }}>
                  Also Featured In
                </p>
                <YouTubeEmbed videoId={fvid} title="Top 10 Best Pickleball Paddles for November" />
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <div className="container-xl pb-12">
        <div className="flex flex-col md:flex-row gap-8 md:gap-14 items-start">

          {/* Paddle image */}
          {paddle.image && (
            <div className="flex-shrink-0 flex items-center justify-center md:w-[36%]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={paddle.image}
                alt={`${paddle.brand} ${paddle.name}`}
                className="w-full h-auto object-contain"
                style={{ maxHeight: 400, filter: "drop-shadow(0 24px 56px rgba(0,0,0,0.70))" }}
              />
            </div>
          )}

          {/* Title + tags + buy */}
          <div className="flex-1 flex flex-col justify-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] mb-2" style={{ color: "var(--sk-a, rgb(90,157,249))" }}>
              {paddle.brand}
            </p>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-3 leading-tight" style={{ color: "var(--flip-text-head)" }}>
              {paddle.name}
            </h1>

            {/* Tags row */}
            <div className="flex flex-wrap gap-2 mb-4">
              {paddle.shape && (
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                  style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.12 * var(--sk-k, 1)))", color: "var(--sk-a, rgb(90,157,249))" }}>
                  {paddle.shape}
                </span>
              )}
              {paddle.thickness && (
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                  style={{ background: "rgba(255,255,255,0.07)", color: "var(--flip-text-muted)" }}>
                  {paddle.thickness}
                </span>
              )}
              {paddle.playStyle && (
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                  style={{
                    background: paddle.playStyle === "power" ? "var(--sk-chip-bg, rgba(var(--sk-a-rgb, 251,146,60), calc(0.12 * var(--sk-k, 1))))" : paddle.playStyle === "control" ? "var(--sk-chip-bg, rgba(99,102,241,0.12))" : "var(--sk-chip-bg, rgba(var(--sk-a-rgb, 34,197,94), calc(0.12 * var(--sk-k, 1))))",
                    color: paddle.playStyle === "power" ? "var(--sk-chip-text, #fb923c)" : paddle.playStyle === "control" ? "var(--sk-chip-text, #818cf8)" : "var(--sk-chip-text, #4ade80)",
                  }}>
                  {PLAY_STYLE_LABELS[paddle.playStyle] ?? paddle.playStyle}
                </span>
              )}
              {paddle.usapApproved && (
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
                  style={{ background: "rgba(var(--sk-a-rgb, 34,197,94), calc(0.12 * var(--sk-k, 1)))", color: "var(--sk-a, #4ade80)" }}>
                  USAP Approved
                </span>
              )}
            </div>

            {paddle.description && (
              <p className="text-base leading-relaxed mb-6" style={{ color: "var(--flip-text-body, rgba(255,255,255,0.65))" }}>
                {paddle.description}
              </p>
            )}

            {/* Key specs inline */}
            <div className="flex flex-wrap gap-4 mb-6">
              {paddle.swingWeight > 0 && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--flip-text-muted)" }}>Swing Weight</p>
                  <p className="text-xl font-extrabold tabular-nums" style={{ color: "var(--flip-text-head)" }}>{paddle.swingWeight}</p>
                </div>
              )}
              {paddle.twistWeight > 0 && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--flip-text-muted)" }}>Twist Weight</p>
                  <p className="text-xl font-extrabold tabular-nums" style={{ color: "var(--flip-text-head)" }}>{paddle.twistWeight}</p>
                </div>
              )}
              {paddle.weight && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--flip-text-muted)" }}>Weight</p>
                  <p className="text-xl font-extrabold tabular-nums" style={{ color: "var(--flip-text-head)" }}>{paddle.weight}</p>
                </div>
              )}
              {paddle.price && (() => {
                const discounted = calcDiscountedPrice(paddle.price, paddle.amountOff);
                return (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--flip-text-muted)" }}>Price</p>
                  {discounted ? (
                    <>
                      <div className="flex items-baseline gap-2">
                        <p className="text-xl font-extrabold tabular-nums" style={{ color: "var(--sk-a, rgb(90,157,249))" }}>{discounted}</p>
                        <p className="text-sm tabular-nums line-through" style={{ color: "var(--flip-text-faint)" }}>{paddle.price}</p>
                      </div>
                      <p className="text-[10px] font-bold mt-0.5" style={{ color: "var(--flip-text-muted)" }}>
                        code <span className="font-mono font-extrabold tracking-wider" style={{ color: "var(--flip-text-head)" }}>{discountCode}</span>
                      </p>
                    </>
                  ) : (
                    <p className="text-xl font-extrabold tabular-nums" style={{ color: "var(--flip-text-head)" }}>{paddle.price}</p>
                  )}
                </div>
                );
              })()}
            </div>

            {/* Buy button */}
            {paddle.discountLink && (
              <div className="flex flex-wrap gap-3 items-center">
                <AffiliateBuyButton
                  href={paddle.discountLink}
                  code={discountCode}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all"
                  style={{ background: "var(--sk-a, rgb(90,157,249))", color: "#fff" }}
                >
                  Buy Now
                  <ExternalLink className="w-3.5 h-3.5" />
                </AffiliateBuyButton>
                <Link
                  href={`/paddles/${paddle.slug}`}
                  className="inline-flex items-center gap-1 text-sm font-semibold transition-colors hover:underline"
                  style={{ color: "var(--flip-text-muted)" }}
                >
                  Full specs page →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Divider ────────────────────────────────────────────────────────── */}
      <div className="border-t" style={{ borderColor: "var(--flip-divider)" }} />

      {/* ── Main content — two-column on desktop ─────────────────────────── */}
      <div className="container-xl py-16">
        <div className="flex flex-col lg:flex-row gap-10 lg:gap-14">

          {/* ── Left / main column ─────────────────────────────────────────── */}
          <div className="flex-1 min-w-0 space-y-14">

            {/* CONSTRUCTION & BUILD */}
            {hasConstruction && (
              <section>
                <SectionHeader
                  eyebrow="Construction & Build"
                  title="What's Inside"
                  description="Materials, core technology, and manufacturing process."
                />
                {hasXray && paddle.image && (
                  <div className="mb-8">
                    <XraySlider
                      compact
                      exteriorImage={paddle.image}
                      xrayImage={paddle.xrayImage!}
                      alt={`${paddle.brand} ${paddle.name}`}
                      exteriorScale={paddle.xrayExteriorScale ?? 1.9}
                    />
                  </div>
                )}
                <div
                  className="rounded-2xl p-6"
                  style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                >
                  <SpecRow label="Core Type" value={paddle.coreType} />
                  <SpecRow label="Surface" value={paddle.surface} />
                  <SpecRow label="Manufacturing" value={paddle.manufacturing} />
                  <SpecRow label="Deflection" value={paddle.deflection} />
                  <SpecRow label="Thickness" value={paddle.thickness} />
                  <SpecRow label="Shape" value={paddle.shape} last />
                </div>
              </section>
            )}

            {/* SPECS & SHAPES */}
            <section>
              <SectionHeader
                eyebrow="Specs & Shapes"
                title={seriesPaddles.length > 1 ? `All ${seriesPaddles.length} Shapes in This Series` : "Full Specifications"}
                description={seriesPaddles.length > 1 ? "Compare every shape side by side." : undefined}
              />

              {seriesPaddles.length > 1 ? (
                /* Series comparison table */
                <div
                  className="rounded-2xl overflow-hidden"
                  style={{ border: "1px solid var(--flip-card-border)" }}
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm" style={{ background: "var(--flip-bg-card)" }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--flip-divider)", background: "rgba(255,255,255,0.03)" }}>
                          <th className="text-left px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider" style={{ color: "var(--flip-text-muted)" }}>Shape</th>
                          <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-right" style={{ color: "var(--flip-text-muted)" }}>Swing Wt</th>
                          <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-right" style={{ color: "var(--flip-text-muted)" }}>Twist Wt</th>
                          <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-right" style={{ color: "var(--flip-text-muted)" }}>Weight</th>
                          <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-right" style={{ color: "var(--flip-text-muted)" }}>Thickness</th>
                          <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-wider text-right" style={{ color: "var(--flip-text-muted)" }}>Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {seriesPaddles.map((sp, i) => (
                          <tr
                            key={sp.slug}
                            style={{
                              borderBottom: i < seriesPaddles.length - 1 ? "1px solid var(--flip-divider)" : undefined,
                              background: sp.slug === paddle.slug ? "rgba(var(--sk-a-rgb, 90,157,249), calc(0.06 * var(--sk-k, 1)))" : undefined,
                            }}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Link href={`/reviews/${sp.slug}`} className="font-semibold hover:underline" style={{ color: sp.slug === paddle.slug ? "var(--sk-a, rgb(90,157,249))" : "var(--flip-text-head)" }}>
                                  {sp.shape}
                                </Link>
                                {sp.slug === paddle.slug && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.15 * var(--sk-k, 1)))", color: "var(--sk-a, rgb(90,157,249))" }}>
                                    This
                                  </span>
                                )}
                              </div>
                              {duplicatedShapes.has(sp.shape) && (
                                <p className="text-[11px] mt-0.5" style={{ color: "var(--flip-text-muted)" }}>
                                  {sp.name}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold" style={{ color: "var(--flip-text-head)" }}>{sp.swingWeight || "—"}</td>
                            <td className="px-4 py-3 text-right font-mono font-bold" style={{ color: "var(--flip-text-head)" }}>{sp.twistWeight || "—"}</td>
                            <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--flip-text-muted)" }}>{sp.weight || "—"}</td>
                            <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--flip-text-muted)" }}>{sp.thickness || "—"}</td>
                            <td className="px-4 py-3 text-right font-mono" style={{ color: "var(--flip-text-muted)" }}>{sp.price || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* Single paddle spec table */
                <div
                  className="rounded-2xl p-6"
                  style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                >
                  <SpecRow label="Shape" value={paddle.shape} />
                  <SpecRow label="Thickness" value={paddle.thickness} />
                  <SpecRow label="Weight" value={paddle.weight} />
                  <SpecRow label="Swing Weight" value={paddle.swingWeight || undefined} />
                  <SpecRow label="Twist Weight" value={paddle.twistWeight || undefined} />
                  <SpecRow label="Paddle Length" value={paddle.paddleLength} />
                  <SpecRow label="Paddle Width" value={paddle.paddleWidth} />
                  <SpecRow label="Handle Length" value={paddle.handleLength} />
                  <SpecRow label="Grip Size" value={paddle.gripSize} last />
                </div>
              )}
            </section>

            {/* FEEL */}
            {seriesFeel.length > 0 && (
              <section>
                <SectionHeader
                  eyebrow="Feel"
                  title={seriesFeel.length > 1 ? "Feel Map — All Shapes" : "Feel Map"}
                  description="Contact sensation mapped across the dense↔hollow and soft↔stiff axes."
                />
                {seriesFeel.length > 1 ? (
                  <SeriesFeelMap
                    paddles={seriesFeel.map((sp) => ({
                      name: sp.name,
                      shape: sp.shape,
                      feelX: sp.feelX!,
                      feelY: sp.feelY!,
                      isHighlighted: sp.slug === paddle.slug,
                    }))}
                  />
                ) : (
                  <PaddleFeelMap
                    feelX={seriesFeel[0].feelX!}
                    feelY={seriesFeel[0].feelY!}
                    paddleName={paddle.name}
                  />
                )}
              </section>
            )}

            {/* HOW IT PLAYS ON COURT */}
            {paddle.courtNotes && (
              <section>
                <SectionHeader
                  eyebrow="On-Court Performance"
                  title="How It Plays"
                  description="Taken directly from on-court testing — dinks, drives, serves, and resets."
                />
                <div
                  className="rounded-2xl p-6 space-y-4"
                  style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                >
                  {paddle.courtNotes.split("\n\n").map((para, i) => (
                    <p key={i} className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                      {para}
                    </p>
                  ))}
                </div>
              </section>
            )}

            {/* FINAL VERDICT */}
            {paddle.finalVerdict && (
              <section>
                <SectionHeader
                  eyebrow="Final Thoughts"
                  title="The Verdict"
                />
                <div
                  className="rounded-2xl p-6 space-y-4"
                  style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                >
                  {paddle.finalVerdict.split("\n\n").map((para, i) => (
                    <p key={i} className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                      {para}
                    </p>
                  ))}
                </div>
              </section>
            )}

            {/* WHO IT'S FOR */}
            {hasWho && (
              <section>
                <SectionHeader
                  eyebrow="Verdict"
                  title="Who It's For"
                />
                <WhoItsFor paddle={paddle} />
              </section>
            )}

            {/* ALSO FEATURED IN — e.g. monthly top 10 compilations */}
            {paddle.featuredReviewUrls && paddle.featuredReviewUrls.length > 0 && (
              <section>
                <SectionHeader
                  eyebrow="Also Featured In"
                  title="Monthly Top 10"
                  description={`The ${paddle.brand} ${paddle.name} was ranked in the monthly top 10 — watch the full roundup.`}
                />
                <div className="space-y-6">
                  {paddle.featuredReviewUrls.map((url) => {
                    const fvid = extractYouTubeId(url);
                    if (!fvid) return null;
                    return <YouTubeEmbed key={fvid} videoId={fvid} title={`${paddle.brand} ${paddle.name} — Monthly Top 10`} />;
                  })}
                </div>
              </section>
            )}

          </div>

          {/* ── Right / sidebar ────────────────────────────────────────────── */}
          <aside className="lg:w-80 flex-shrink-0 space-y-6">

            {/* Lab Measurements */}
            {(paddle.swingWeight > 0 || paddle.twistWeight > 0 || parseFloat(paddle.weight) > 0) && (
              <div
                className="rounded-2xl p-6"
                style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
              >
                <h3 className="text-sm font-extrabold uppercase tracking-wider mb-4" style={{ color: "var(--flip-text-muted)" }}>
                  Lab Measurements
                </h3>
                {paddle.swingWeight > 0 && (
                  <SpecBar
                    compact
                    showDescription
                    label="Swing Weight"
                    kind="swing-weight"
                    value={paddle.swingWeight}
                    min={catalogStats.swingWeight.min}
                    max={catalogStats.swingWeight.max}
                    avg={catalogStats.swingWeight.avg}
                  />
                )}
                {paddle.twistWeight > 0 && (
                  <SpecBar
                    compact
                    showDescription
                    label="Twist Weight"
                    kind="twist-weight"
                    value={paddle.twistWeight}
                    min={catalogStats.twistWeight.min}
                    max={catalogStats.twistWeight.max}
                    avg={catalogStats.twistWeight.avg}
                  />
                )}
                {parseFloat(paddle.weight) > 0 && (
                  <SpecBar
                    compact
                    showDescription
                    label="Static Weight"
                    kind="static-weight"
                    value={parseFloat(paddle.weight)}
                    unit="oz"
                    min={catalogStats.weight.min}
                    max={catalogStats.weight.max}
                    avg={catalogStats.weight.avg}
                  />
                )}
              </div>
            )}

            {/* Full specs link */}
            <div
              className="rounded-2xl p-5 flex flex-col gap-3"
              style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
            >
              <p className="text-sm font-extrabold" style={{ color: "var(--flip-text-head)" }}>
                See Full Specs
              </p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--flip-text-muted)" }}>
                Community ratings, comparison tools, discount code, and all specs on the paddle detail page.
              </p>
              <Link
                href={`/paddles/${paddle.slug}`}
                className="text-xs font-bold hover:underline"
                style={{ color: "var(--sk-a, rgb(90,157,249))" }}
              >
                View {paddle.name} specs →
              </Link>
            </div>

            {/* Buy widget */}
            {paddle.discountLink && (
              <div
                className="rounded-2xl p-5 flex flex-col gap-3"
                style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.06 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.20 * var(--sk-k, 1)))" }}
              >
                <p className="text-sm font-extrabold" style={{ color: "var(--flip-text-head)" }}>
                  Ready to Buy?
                </p>
                {paddle.price && (() => {
                  const discounted = calcDiscountedPrice(paddle.price, paddle.amountOff);
                  return discounted ? (
                    <div>
                      <p className="text-sm tabular-nums line-through mb-0.5" style={{ color: "var(--flip-text-faint)" }}>{paddle.price}</p>
                      <p className="text-2xl font-extrabold tabular-nums" style={{ color: "var(--sk-a, rgb(90,157,249))" }}>{discounted}</p>
                    </div>
                  ) : (
                    <p className="text-2xl font-extrabold tabular-nums" style={{ color: "var(--sk-a, rgb(90,157,249))" }}>{paddle.price}</p>
                  );
                })()}
                <p className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
                  Use code <span className="font-mono font-bold" style={{ color: "var(--flip-text-head)" }}>{discountCode}</span> at checkout.
                </p>
                <AffiliateBuyButton
                  href={paddle.discountLink}
                  code={discountCode}
                  className="inline-flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-bold transition-all"
                  style={{ background: "var(--sk-a, rgb(90,157,249))", color: "#fff" }}
                >
                  Buy Now
                  <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                </AffiliateBuyButton>
              </div>
            )}

          </aside>
        </div>
      </div>

    </div>
  );
}
