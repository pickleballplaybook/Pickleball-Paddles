import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { paddles } from "@/data/paddles";
import { siteConfig } from "@/config/site";
import { PRO_PLAYER_IMAGES } from "@/data/proPlayers";
import type { Paddle } from "@/types";

function nameToSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

function slugToName(slug: string): string {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function getPlayerPaddles(playerName: string): Paddle[] {
  return paddles.filter((p) => p.proPlayers?.includes(playerName));
}

function getAllProNames(): string[] {
  const all = new Set<string>();
  for (const p of paddles) {
    for (const name of p.proPlayers ?? []) {
      all.add(name);
    }
  }
  return Array.from(all);
}

export function generateStaticParams() {
  return getAllProNames().map((name) => ({ player: nameToSlug(name) }));
}

interface Props {
  params: { player: string };
}

export function generateMetadata({ params }: Props): Metadata {
  const name = slugToName(params.player);
  const playerPaddles = getPlayerPaddles(name);
  if (playerPaddles.length === 0) return {};

  const current = playerPaddles[0];
  const url = `${siteConfig.siteUrl}/pros/${params.player}`;
  const title = `What Paddle Does ${name} Use? (${current.brand} ${current.name})`;
  const description = `${name} currently plays with the ${current.brand} ${current.name} — ${current.shape.toLowerCase()}, ${current.thickness} core${current.swingWeight ? `, SW ${current.swingWeight}` : ""}. See full review, specs, and discount code.`;
  const imageUrl = current.image ? `${siteConfig.siteUrl}${current.image}` : undefined;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "article",
      siteName: siteConfig.name,
      ...(imageUrl ? { images: [{ url: imageUrl, alt: `${current.brand} ${current.name}` }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

export default function PlayerPage({ params }: Props) {
  const name = slugToName(params.player);
  const playerPaddles = getPlayerPaddles(name);
  if (playerPaddles.length === 0) notFound();

  const proImage = PRO_PLAYER_IMAGES[name];
  const current = playerPaddles[0];
  const url = `${siteConfig.siteUrl}/pros/${params.player}`;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.siteUrl },
      { "@type": "ListItem", position: 2, name: "Pro Players", item: `${siteConfig.siteUrl}/pros` },
      { "@type": "ListItem", position: 3, name: name, item: url },
    ],
  };

  const personSchema = {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    url,
    ...(proImage ? { image: `${siteConfig.siteUrl}${proImage}` } : {}),
    jobTitle: "Professional Pickleball Player",
    knowsAbout: ["Pickleball", "Professional Pickleball"],
    sponsor: {
      "@type": "Organization",
      name: current.brand,
    },
  };

  const faqItems = [
    {
      q: `What paddle does ${name} use?`,
      a: `${name} currently uses the ${current.brand} ${current.name} — a ${current.shape.toLowerCase()} ${current.thickness} paddle${current.swingWeight ? ` with a swing weight of ${current.swingWeight}` : ""}.`,
    },
    {
      q: `What brand does ${name} play for?`,
      a: `${name} is sponsored by ${current.brand}. Their current paddle is the ${current.brand} ${current.name}.`,
    },
    ...(current.swingWeight > 0
      ? [
          {
            q: `What is the swing weight of ${name}'s paddle?`,
            a: `The ${current.brand} ${current.name} used by ${name} has a lab-measured swing weight of ${current.swingWeight}.`,
          },
        ]
      : []),
    ...(current.price
      ? [
          {
            q: `How much does ${name}'s paddle cost?`,
            a: `The ${current.brand} ${current.name} retails for ${current.price}${current.amountOff && current.amountOff !== "$0" ? `. Use code PLAYBOOK to save ${current.amountOff} at checkout.` : "."}`,
          },
        ]
      : []),
    {
      q: `What shape paddle does ${name} use?`,
      a: `${name} uses a ${current.shape.toLowerCase()} shape paddle — the ${current.brand} ${current.name}. ${current.shape === "Elongated" ? "Elongated paddles offer extra reach and leverage, favored by baseline-heavy players." : current.shape === "Widebody" ? "Widebody paddles offer a larger sweet spot and more forgiveness." : "Hybrid paddles balance reach and sweet-spot size for versatile all-court play."}`,
    },
  ];

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };

  const specs = [
    current.shape && { label: "Shape", value: current.shape },
    current.thickness && { label: "Core Thickness", value: current.thickness },
    current.weight && { label: "Weight", value: current.weight },
    current.swingWeight > 0 && { label: "Swing Weight", value: String(current.swingWeight) },
    current.twistWeight > 0 && { label: "Twist Weight", value: String(current.twistWeight) },
    current.price && { label: "Price", value: current.price },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <div className="min-h-screen pt-[156px] pb-24" style={{ background: "var(--flip-bg)" }}>
        <div className="container-xl py-12">

          {/* Breadcrumbs */}
          <nav className="mb-8" aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider flex-wrap">
              <li>
                <Link href="/" className="transition-colors hover:text-brand-400" style={{ color: "var(--flip-text-muted)" }}>
                  Home
                </Link>
              </li>
              <ChevronRight className="w-3 h-3 flex-shrink-0" style={{ color: "var(--flip-text-muted)" }} />
              <li>
                <Link href="/pros" className="transition-colors hover:text-brand-400" style={{ color: "var(--flip-text-muted)" }}>
                  Pro Players
                </Link>
              </li>
              <ChevronRight className="w-3 h-3 flex-shrink-0" style={{ color: "var(--flip-text-muted)" }} />
              <li style={{ color: "var(--flip-text-head)" }}>{name}</li>
            </ol>
          </nav>

          <div className="max-w-3xl">

            {/* Hero */}
            <div className="flex items-start gap-6 mb-10">
              {proImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={proImage}
                  alt={name}
                  className="w-20 h-20 rounded-full object-cover flex-shrink-0"
                  style={{ border: "2px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.4 * var(--sk-k, 1)))" }}
                />
              )}
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--sk-a, #60a5fa)" }}>
                  Professional Pickleball Player
                </p>
                <h1
                  className="text-3xl md:text-4xl font-extrabold tracking-tight mb-3 leading-tight"
                  style={{ color: "var(--flip-text-head)" }}
                >
                  What Paddle Does {name} Use?
                </h1>
                <p className="text-base leading-relaxed" style={{ color: "var(--flip-text-muted)" }}>
                  {name} plays with the{" "}
                  <Link
                    href={`/paddles/${current.slug}`}
                    className="font-bold transition-colors hover:text-[var(--sk-a,#5a9df9)]"
                    style={{ color: "var(--sk-a, #60a5fa)" }}
                  >
                    {current.brand} {current.name}
                  </Link>
                  {" "}— a {current.shape.toLowerCase()} {current.thickness} paddle
                  {current.swingWeight > 0 ? ` with a swing weight of ${current.swingWeight}` : ""}.
                </p>
              </div>
            </div>

            {/* Current Paddle Card */}
            <div
              className="rounded-2xl p-6 mb-10"
              style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-5" style={{ color: "var(--flip-text-muted)" }}>
                Current Paddle
              </p>
              <div className="flex items-start gap-6 flex-wrap">
                {current.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={current.image}
                    alt={`${current.brand} ${current.name}`}
                    className="w-32 h-32 object-contain flex-shrink-0"
                    style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.3))" }}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--sk-a, #60a5fa)" }}>
                    {current.brand}
                  </p>
                  <h2 className="text-2xl font-extrabold mb-3" style={{ color: "var(--flip-text-head)" }}>
                    {current.name}
                  </h2>

                  {/* Spec grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-5">
                    {specs.map(({ label, value }) => (
                      <div
                        key={label}
                        className="rounded-lg px-3 py-2"
                        style={{ background: "var(--flip-bg)", border: "1px solid var(--flip-card-border)" }}
                      >
                        <p className="text-[9px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--flip-text-muted)" }}>
                          {label}
                        </p>
                        <p className="text-sm font-bold font-mono" style={{ color: "var(--flip-text-head)" }}>
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      href={`/paddles/${current.slug}`}
                      className="inline-flex items-center gap-1.5 font-bold text-sm px-5 py-2.5 rounded-xl text-white transition-all hover:scale-[1.02]"
                      style={{ background: "var(--sk-fill, #0a64bc)" }}
                    >
                      See Full Review & Discount Code →
                    </Link>
                    {current.discountLink && (
                      <a
                        href={current.discountLink}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className="inline-flex items-center gap-1.5 font-semibold text-sm px-5 py-2.5 rounded-xl transition-all hover:scale-[1.02]"
                        style={{ border: "1px solid var(--flip-card-border)", color: "var(--flip-text-head)" }}
                      >
                        Buy Now
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* More paddles from same player */}
            {playerPaddles.length > 1 && (
              <div className="mb-10">
                <h2 className="text-xl font-extrabold mb-4" style={{ color: "var(--flip-text-head)" }}>
                  Other Paddles {name} Has Used
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {playerPaddles.slice(1).map((p) => (
                    <Link
                      key={p.slug}
                      href={`/paddles/${p.slug}`}
                      className="flex items-center gap-4 p-4 rounded-xl transition hover:scale-[1.01]"
                      style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                    >
                      {p.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.image} alt={p.name} className="w-14 h-14 object-contain flex-shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold" style={{ color: "var(--sk-a, #60a5fa)" }}>{p.brand}</p>
                        <p className="text-sm font-bold truncate" style={{ color: "var(--flip-text-head)" }}>{p.name}</p>
                        <p className="text-xs" style={{ color: "var(--flip-text-muted)" }}>
                          {p.shape} · {p.thickness}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* FAQ */}
            <div className="mb-10">
              <h2 className="text-2xl font-extrabold mb-6" style={{ color: "var(--flip-text-head)" }}>
                Frequently Asked Questions
              </h2>
              <div className="space-y-4">
                {faqItems.map(({ q, a }) => (
                  <div
                    key={q}
                    className="rounded-2xl p-5"
                    style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
                  >
                    <h3 className="text-base font-bold mb-2" style={{ color: "var(--flip-text-head)" }}>
                      {q}
                    </h3>
                    <p className="text-sm leading-relaxed" style={{ color: "var(--flip-text-body)" }}>
                      {a}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Back link */}
            <Link
              href="/pros"
              className="inline-flex items-center gap-1.5 text-sm font-semibold transition-colors hover:text-[var(--sk-a,#5a9df9)]"
              style={{ color: "var(--sk-a, #60a5fa)" }}
            >
              ← See all pro player paddles
            </Link>

          </div>
        </div>
      </div>
    </>
  );
}
