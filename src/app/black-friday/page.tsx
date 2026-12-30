import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { paddles as allPaddles } from "@/data/paddles";
import { siteConfig } from "@/config/site";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Black Friday Pickleball Paddle Deals 2026 — Every Sale, Updated Live",
  description:
    "The best Black Friday pickleball paddle deals for 2026. Lab-tested paddles from Selkirk, 11SIX24, Six Zero, Thrive, Holbrook, Engage, Aireo, Warping Point, and more — all BF prices confirmed.",
  keywords: [
    "black friday pickleball paddle deals",
    "black friday pickleball deals 2026",
    "pickleball paddle sale",
    "best pickleball paddle deals",
  ],
  openGraph: {
    title: "Black Friday Pickleball Deals 2026",
    description: "Every confirmed Black Friday pickleball paddle sale — updated live.",
    url: `${siteConfig.siteUrl}/black-friday`,
  },
};

type BFItem = {
  slug: string;
  was: string;
};

type BFBrand = {
  brand: string;
  headline: string;
  code?: string;
  codeDesc?: string;
  noCode?: boolean;
  link: string;
  note?: string;
  items: BFItem[];
};

const BF_BRANDS: BFBrand[] = [
  {
    brand: "Selkirk",
    headline: "Up to 70% off — Power Air, LABS 007, Halo, Amped & more",
    noCode: true,
    link: "https://selkirk.com/?circle_aff=inf-playbook",
    note: "Sale live Nov 2 – Dec 6. Amped Pro Air drops to $50 BF weekend (Nov 27–29) only.",
    items: [
      { slug: "selkirk-project-007-invikta-elongated",   was: "$333" },
      { slug: "selkirk-power-air-epic-hybrid",           was: "$250" },
      { slug: "selkirk-power-air-invikta-elongated",     was: "$250" },
      { slug: "selkirk-amped-pro-air-invikta-elongated", was: "$200" },
      { slug: "selkirk-amped-control-invikta-elongated", was: "$160" },
      { slug: "slk-halo-pro-elongated",                  was: "$150" },
      { slug: "slk-halo-control-elongated",              was: "$100" },
      { slug: "selkirk-luxx-elongated",                  was: "$280" },
      { slug: "selkirk-boomstik-elongated",              was: "$333" },
      { slug: "slk-evo-control-xl-elongated",            was: "$100" },
      { slug: "slk-evo-power-xl-elongated",              was: "$100" },
      { slug: "slk-latitude-max-elongated",              was: "$70" },
    ],
  },
  {
    brand: "11SIX24",
    headline: "Up to 53% off — Power 2 Series",
    code: "PLAYBOOK",
    codeDesc: "saves an extra $10",
    link: "https://11six24.com/discount/PLAYBOOK",
    items: [
      { slug: "11six24-vapor-power-2-hybrid",        was: "$209.99" },
      { slug: "11six24-hurache-power-2-elongated",   was: "$209.99" },
      { slug: "11six24-pegasus-power-2-widebody",    was: "$209.99" },
      { slug: "11six24-ultre-power-2-hybrid",        was: "$209.99" },
    ],
  },
  {
    brand: "Six Zero",
    headline: "Up to 32% off — Coral, Coral Pro & Boulder Opal",
    noCode: true,
    link: "https://us.sixzeropickleball.com",
    items: [
      { slug: "6-0-coral-hybrid",        was: "$200.00" },
      { slug: "6-0-coral-elongated",     was: "$200.00" },
      { slug: "6-0-coral-pro-hybrid",    was: "$220" },
      { slug: "six-zero-boulder-opal-hybrid", was: "$220.00" },
    ],
  },
  {
    brand: "Engage",
    headline: "25% off — All Paddles",
    code: "PLAYBOOK",
    codeDesc: "stacks for extra 10% off",
    note: "Sale live Nov 23 – Dec 4. No code needed for 25% off.",
    link: "https://www.engagepickleball.com/PLAYBOOK",
    items: [
      { slug: "engage-alpha-pro-hybrid",              was: "$199.99" },
      { slug: "engage-x2-elongated",                  was: "$259.99" },
      { slug: "engage-pursuit-pro-2-widebody",        was: "$129.99" },
      { slug: "engage-pursuit-pro-2-elongated",       was: "$129.99" },
    ],
  },
  {
    brand: "Thrive",
    headline: "25% off — Ignite Line",
    code: "PLAYBOOK",
    codeDesc: "saves an extra 10%",
    link: "https://thrivepb.com/discount/PLAYBOOK",
    items: [
      { slug: "thrive-ignite-elongated",           was: "$219.99" },
      { slug: "thrive-ignite-arc-elongated",       was: "$219.99" },
      { slug: "thrive-ignite-pro-series-hybrid",   was: "$219.99" },
    ],
  },
  {
    brand: "Holbrook",
    headline: "$100 off Arma & Aero",
    code: "PLAYBOOK",
    codeDesc: "saves an extra 15%",
    link: "https://holbrookpickleball.com/?sca_ref=7538133.2fMoiC3Vz2",
    items: [
      { slug: "holbrook-arma-t-elongated",        was: "$199.99" },
      { slug: "holbrook-arma-metallic-elongated", was: "$199.99" },
      { slug: "holbrook-aero-elongated",          was: "$199.99" },
    ],
  },
  {
    brand: "Warping Point",
    headline: "20% off — Neon, Sophon & Nightblade",
    noCode: true,
    link: "https://warpingpoint.com",
    items: [
      { slug: "warping-point-neon-hybrid",           was: "$99.99" },
      { slug: "warping-point-sophon-elongated",      was: "$149.99" },
      { slug: "warping-point-nightblade-001-hybrid", was: "$149.99" },
      { slug: "warping-point-nightblade-002-hybrid", was: "$149.99" },
    ],
  },
  {
    brand: "Aireo",
    headline: "25% off — All Cyclone Models",
    code: "PLAYBOOK",
    codeDesc: "saves an extra 1%",
    link: "https://www.aireo-sports.com/discount/PLAYBOOK?redirect=/?sca_ref=11106871.iVssdtBF6PakUq4Q",
    items: [
      { slug: "aireo-cyclone-elongated",              was: "$199.00" },
      { slug: "aireo-cyclone-usap-hybrid",            was: "$199.00" },
      { slug: "aireo-cyclone-upa-hybrid",             was: "$199.00" },
      { slug: "aireo-cyclone-flower-of-life-hybrid",  was: "$199.00" },
      { slug: "aireo-cyclone-frozen-elongated",       was: "$199.00" },
    ],
  },
];

function pctSaved(was: string, now: string): number {
  const w = parseFloat(was.replace(/[^0-9.]/g, ""));
  const n = parseFloat(now.replace(/[^0-9.]/g, ""));
  if (!w || !n) return 0;
  return Math.round(((w - n) / w) * 100);
}

export default function BlackFridayPage() {
  const paddleMap = new Map(allPaddles.map((p) => [p.slug, p]));

  const brands = BF_BRANDS.map((b) => ({
    ...b,
    resolved: b.items.flatMap((item) => {
      const p = paddleMap.get(item.slug);
      if (!p) return [];
      return [{ paddle: p, was: item.was, pct: pctSaved(item.was, p.price ?? "") }];
    }),
  })).filter((b) => b.resolved.length > 0);

  return (
    <main style={{ background: "var(--bg-page)", color: "var(--lab-text-primary)", minHeight: "100vh" }}>

      {/* Hero */}
      <section
        className="w-full px-4 text-center"
        style={{
          paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--topbar-h, 40px) + 64px + 2.5rem)",
          paddingBottom: "3rem",
          background: [
            "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(var(--sk-a-rgb, 239,68,68), calc(0.07 * var(--sk-k, 1))) 0%, transparent 65%)",
            "var(--bg-page)",
          ].join(", "),
          borderBottom: "1px solid var(--lab-border)",
        }}
      >
        <div className="max-w-2xl mx-auto">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold tracking-widest mb-5"
            style={{
              background: "rgba(var(--sk-a-rgb, 239,68,68), calc(0.1 * var(--sk-k, 1)))",
              color: "var(--sk-a, #f87171)",
              border: "1px solid rgba(var(--sk-a-rgb, 239,68,68), calc(0.25 * var(--sk-k, 1)))",
              letterSpacing: "0.15em",
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full inline-block"
              style={{ background: "var(--sk-a, #ef4444)", boxShadow: "0 0 6px var(--sk-a, #ef4444)" }}
            />
            BLACK FRIDAY 2026
          </div>

          <h1
            className="font-black mb-3"
            style={{
              fontSize: "clamp(2rem, 5vw, 3.5rem)",
              color: "var(--lab-text-primary)",
              letterSpacing: "-0.025em",
              lineHeight: 1.1,
            }}
          >
            Pickleball Paddle Deals
          </h1>

          <p
            className="mb-2"
            style={{
              fontSize: "clamp(0.9rem, 2vw, 1.05rem)",
              color: "var(--lab-text-body)",
              lineHeight: 1.6,
            }}
          >
            Every confirmed sale — lab-tested paddles only. Updated as deals go live.
          </p>

          <p
            className="text-sm"
            style={{ color: "var(--lab-text-muted)" }}
          >
            Nov 24 – Dec 2, 2026 &nbsp;·&nbsp; Code{" "}
            <span style={{ color: "var(--sk-a, #4ade80)", fontWeight: 700 }}>PLAYBOOK</span>{" "}
            stacks on select brands — noted below
          </p>
        </div>
      </section>

      {/* Deals */}
      <section className="max-w-6xl mx-auto px-4 py-14 space-y-16">
        {brands.map((b) => (
          <div key={b.brand}>
            {/* Brand header */}
            <div
              className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6 pb-5"
              style={{ borderBottom: "1px solid var(--lab-border)" }}
            >
              <div>
                <h2
                  className="text-2xl font-black"
                  style={{ color: "var(--lab-text-primary)", letterSpacing: "-0.02em" }}
                >
                  {b.brand}
                </h2>
                <p className="text-sm mt-0.5" style={{ color: "var(--lab-text-muted)" }}>
                  {b.headline}
                </p>
                {b.note && (
                  <p className="text-xs mt-1.5" style={{ color: "var(--sk-a, #fff800)" }}>
                    {b.note}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {b.code && (
                  <div
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm"
                    style={{
                      background: "rgba(var(--sk-a-rgb, 74,222,128), calc(0.06 * var(--sk-k, 1)))",
                      border: "1px solid rgba(var(--sk-a-rgb, 74,222,128), calc(0.18 * var(--sk-k, 1)))",
                    }}
                  >
                    <span style={{ color: "var(--lab-text-muted)", fontSize: "0.75rem" }}>Code</span>
                    <span style={{ color: "var(--sk-a, #4ade80)", fontWeight: 700, letterSpacing: "0.06em" }}>
                      {b.code}
                    </span>
                    <span style={{ color: "var(--lab-text-muted)", fontSize: "0.72rem" }}>
                      {b.codeDesc}
                    </span>
                  </div>
                )}
                {b.noCode && (
                  <div
                    className="flex items-center px-3 py-1.5 rounded-lg text-sm"
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid var(--lab-border)",
                    }}
                  >
                    <span style={{ color: "var(--lab-text-muted)", fontSize: "0.72rem" }}>
                      No code needed — sale price auto-applies
                    </span>
                  </div>
                )}
                <a
                  href={b.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-80"
                  style={{ background: "var(--sk-fill, #dc2626)", color: "#fff" }}
                >
                  Shop All &rarr;
                </a>
              </div>
            </div>

            {/* Paddle cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {b.resolved.map(({ paddle: p, was, pct }) => (
                <Link
                  key={p.slug}
                  href={`/paddles/${p.slug}`}
                  className="group rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
                  style={{
                    background: "var(--lab-surface)",
                    border: "1px solid var(--lab-border)",
                    textDecoration: "none",
                  }}
                >
                  {/* Image area */}
                  <div
                    className="relative w-full"
                    style={{
                      aspectRatio: "1/1",
                      background: "rgba(255,255,255,0.02)",
                    }}
                  >
                    {p.image && (
                      <Image
                        src={p.image}
                        alt={`${p.brand} ${p.name}`}
                        fill
                        className="object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]"
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      />
                    )}
                    {pct > 0 && (
                      <div
                        className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-xs font-black"
                        style={{ background: "var(--sk-fill, #dc2626)", color: "#fff", letterSpacing: "0.02em" }}
                      >
                        -{pct}%
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div
                    className="p-3"
                    style={{ borderTop: "1px solid var(--lab-border)" }}
                  >
                    <p
                      className="text-xs mb-0.5 truncate uppercase"
                      style={{ color: "var(--lab-text-muted)", letterSpacing: "0.06em", fontSize: "0.68rem" }}
                    >
                      {p.shape}
                    </p>
                    <p
                      className="text-sm font-semibold leading-tight truncate"
                      style={{ color: "var(--lab-text-primary)" }}
                    >
                      {p.name}
                    </p>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-base font-black" style={{ color: "var(--sk-a, #4ade80)" }}>
                        {p.price}
                      </span>
                      <span
                        className="text-xs line-through"
                        style={{ color: "var(--lab-text-muted)" }}
                      >
                        {was}
                      </span>
                    </div>
                    {!b.noCode && p.amountOff && p.amountOff !== "$0" && p.amountOff !== "" && (
                      <p className="text-xs mt-1" style={{ color: "var(--sk-a, #fff800)" }}>
                        +{p.amountOff} off with code
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* More deals banner */}
      <section className="max-w-6xl mx-auto px-4 pb-16">
        <div
          className="rounded-2xl p-8 text-center"
          style={{
            background: "var(--lab-surface)",
            border: "1px solid var(--lab-border)",
          }}
        >
          <h3
            className="text-xl font-bold mb-2"
            style={{ color: "var(--lab-text-primary)" }}
          >
            More brands going live soon
          </h3>
          <p className="text-sm mb-5" style={{ color: "var(--lab-text-body)" }}>
            CRBN (10% off Nov 23), Gearbox (36% off), Vatic Pro (up to 50% off), and others are adding deals every day.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/discount-codes"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-opacity hover:opacity-80"
              style={{
                background: "rgba(255,255,255,0.05)",
                color: "var(--lab-text-primary)",
                border: "1px solid var(--lab-border)",
              }}
            >
              All Discount Codes
            </Link>
            <Link
              href="/paddles"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-opacity hover:opacity-80"
              style={{
                background: "rgba(var(--sk-a-rgb, 74,222,128), calc(0.08 * var(--sk-k, 1)))",
                color: "var(--sk-a, #4ade80)",
                border: "1px solid rgba(var(--sk-a-rgb, 74,222,128), calc(0.2 * var(--sk-k, 1)))",
              }}
            >
              Browse All Paddles
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
