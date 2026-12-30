import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Tag, CheckCircle2, Zap, Star } from "lucide-react";
import { siteConfig } from "@/config/site";
import { paddles as allPaddles } from "@/data/paddles";

const PAGE_URL = `${siteConfig.siteUrl}/pickleball-central`;

export const metadata: Metadata = {
  title: "Shop Pickleball Paddles at Pickleball Central — 10% Off Code PLAYBOOK",
  description:
    "Shop the best pickleball paddles at Pickleball Central with code PLAYBOOK for 10% off at checkout. Franklin WHIP, Anna Leigh Waters edition, and more — links auto-apply the code.",
  keywords: [
    "pickleball central discount code",
    "pickleball central PLAYBOOK",
    "pickleball central 10% off",
    "Franklin WHIP pickleball paddle",
    "Anna Leigh Waters pickleball paddle",
    "pickleball central coupon",
  ],
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: "Shop Pickleball Central — 10% Off Code PLAYBOOK",
    description:
      "Every link on this page auto-applies code PLAYBOOK for 10% off at Pickleball Central checkout. Shop Franklin WHIP paddles and more.",
    url: PAGE_URL,
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: "Shop Pickleball Central — 10% Off Code PLAYBOOK",
    description: "Auto-apply code PLAYBOOK for 10% off at Pickleball Central checkout.",
  },
};

function calcDiscountedPrice(price: string, amountOff: string): string | null {
  if (!price || !amountOff || amountOff === "$0" || amountOff === "") return null;
  const base = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(base)) return null;
  let discounted: number;
  if (amountOff.endsWith("%")) {
    discounted = base * (1 - parseFloat(amountOff) / 100);
  } else {
    discounted = base - parseFloat(amountOff.replace(/[^0-9.]/g, ""));
  }
  return `$${discounted.toFixed(2)}`;
}

// Dynamically pull every Pickleball Central paddle from the master paddle list.
// Any future paddle added to paddles.ts with a pickleballcentral.com discountLink
// will automatically appear here.
const pcPaddles = allPaddles.filter((p) =>
  p.discountLink?.includes("pickleballcentral.com")
);

export default function PickleballCentralPage() {
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.siteUrl },
      { "@type": "ListItem", position: 2, name: "Pickleball Central", item: PAGE_URL },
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
              <li style={{ color: "var(--text-primary)" }}>Pickleball Central</li>
            </ol>
          </nav>

          {/* Hero */}
          <div className="mb-14 max-w-3xl">
            <div className="flex items-center gap-2 mb-4">
              <Tag className="w-4 h-4" style={{ color: "var(--sk-a, #60a5fa)" }} />
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--sk-a, #60a5fa)" }}>
                Shop Pickleball Central
              </p>
            </div>
            <h1
              className="text-4xl md:text-5xl font-extrabold tracking-tight mb-5 leading-tight"
              style={{ color: "var(--text-primary)" }}
            >
              10% Off at<br />Pickleball Central
            </h1>
            <p className="text-lg leading-relaxed mb-6" style={{ color: "var(--text-muted)" }}>
              Every link on this page automatically applies code{" "}
              <code
                className="font-mono font-bold px-2 py-0.5 rounded"
                style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))", color: "var(--sk-a, #60a5fa)" }}
              >
                PLAYBOOK
              </code>{" "}
              for <strong style={{ color: "var(--text-primary)" }}>10% off</strong> at Pickleball Central checkout — no copy-paste needed. Just click any paddle below and your discount is already applied.
            </p>

            {/* Code callout */}
            <div
              className="inline-flex items-center gap-3 px-5 py-3.5 rounded-2xl mb-6"
              style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.15 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.4 * var(--sk-k, 1)))" }}
            >
              <Zap className="w-5 h-5 flex-shrink-0" style={{ color: "var(--sk-a, #60a5fa)" }} />
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--sk-a, #60a5fa)" }}>
                  10% off — code auto-applied at checkout
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Click any paddle link → 10% discount loads automatically via{" "}
                  <span className="font-mono font-semibold">PLAYBOOK</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              {["10% Off Auto-Applied", "Free Shipping Available", "Huge Paddle Selection"].map((t) => (
                <div key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: "var(--sk-a, #60a5fa)" }} />
                  <span className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Paddle cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
            {pcPaddles.map((paddle) => {
              const discountedPrice = calcDiscountedPrice(paddle.price ?? "", paddle.amountOff ?? "");
              const proPlayer = paddle.proPlayers?.[0];
              const badges: string[] = [];
              if (proPlayer) badges.push("Pro Signature", proPlayer);
              else if (paddle.shape) badges.push(paddle.shape);
              if (paddle.coreType) badges.push(paddle.coreType.split(" ")[0]);

              const specs = [
                { label: "Shape",     value: paddle.shape },
                { label: "Thickness", value: paddle.thickness },
                { label: "Length",    value: paddle.paddleLength ?? "—" },
                { label: "Width",     value: paddle.paddleWidth ?? "—" },
                { label: "Handle",    value: paddle.handleLength ?? "—" },
                { label: "Surface",   value: paddle.surface ?? "—" },
              ].filter((s) => s.value && s.value !== "—");

              return (
                <div
                  key={paddle.id}
                  className="rounded-2xl overflow-hidden flex flex-col"
                  style={{ background: "var(--bg-card)", border: "1px solid rgba(255,255,255,0.08)" }}
                >
                  {/* Image */}
                  <div
                    className="relative flex items-center justify-center p-8"
                    style={{ background: "rgba(255,255,255,0.03)", minHeight: "280px" }}
                  >
                    {/* Badges */}
                    <div className="absolute top-4 left-4 flex flex-wrap gap-1.5">
                      {badges.slice(0, 2).map((badge) => (
                        <span
                          key={badge}
                          className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg"
                          style={
                            badge === "Pro Signature" || badge === proPlayer
                              ? { background: "rgba(234, 179, 8, 0.2)", color: "var(--sk-a, #fbbf24)" }
                              : { background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.30 * var(--sk-k, 1)))", color: "var(--sk-a, #60a5fa)" }
                          }
                        >
                          {badge}
                        </span>
                      ))}
                    </div>

                    {proPlayer && (
                      <div
                        className="absolute top-4 right-4 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl"
                        style={{ background: "rgba(234, 179, 8, 0.15)", border: "1px solid rgba(234, 179, 8, 0.3)" }}
                      >
                        <Star className="w-3.5 h-3.5" style={{ color: "var(--sk-a, #fbbf24)" }} />
                        <span className="text-[10px] font-bold" style={{ color: "var(--sk-a, #fbbf24)" }}>
                          {proPlayer} — Pro
                        </span>
                      </div>
                    )}

                    <Image
                      src={paddle.image ?? "/images/paddles/placeholder.png"}
                      alt={`${paddle.brand} ${paddle.name}`}
                      width={280}
                      height={280}
                      className="object-contain"
                      style={{ maxHeight: "240px", width: "auto" }}
                    />
                  </div>

                  {/* Info */}
                  <div className="p-6 flex flex-col flex-1">
                    <div className="mb-4">
                      <h2 className="text-xl font-extrabold mb-1" style={{ color: "var(--text-primary)" }}>
                        {paddle.brand} {paddle.name}
                      </h2>
                      <p className="text-sm font-medium mb-3" style={{ color: "var(--text-muted)" }}>
                        {paddle.shape} — {paddle.thickness}
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                        {paddle.description}
                      </p>
                    </div>

                    {/* Specs grid */}
                    {specs.length > 0 && (
                      <div
                        className="grid grid-cols-3 gap-2 mb-5 p-4 rounded-xl"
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

                    {/* Price + CTA */}
                    <div className="mt-auto">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider mb-0.5" style={{ color: "var(--text-muted)" }}>
                            Price at Pickleball Central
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
                          style={{ background: "rgba(var(--sk-a-rgb, 10,100,188), calc(0.20 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 10,100,188), calc(0.3 * var(--sk-k, 1)))" }}
                        >
                          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--sk-a, #60a5fa)" }}>
                            10% OFF
                          </p>
                        </div>
                      </div>

                      <a
                        href={paddle.discountLink}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className="w-full inline-flex items-center justify-center gap-2 font-bold text-sm py-3.5 rounded-xl text-white transition-all hover:scale-[1.01]"
                        style={{ background: "var(--sk-fill, #0a64bc)" }}
                      >
                        Shop at Pickleball Central <ArrowRight className="w-4 h-4" />
                      </a>
                      <p className="text-[11px] text-center mt-2" style={{ color: "var(--text-muted)" }}>
                        Code <span className="font-mono font-semibold">PLAYBOOK</span> auto-applied — 10% off
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer note */}
          <div
            className="rounded-2xl p-6 max-w-3xl"
            style={{ background: "var(--bg-card)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <h2 className="text-base font-extrabold mb-2" style={{ color: "var(--text-primary)" }}>
              How the discount works
            </h2>
            <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--text-muted)" }}>
              Pickleball Central supports coupon codes via their URL — clicking any link on this page opens the
              product with <span className="font-mono font-semibold" style={{ color: "var(--sk-a, #60a5fa)" }}>PLAYBOOK</span> already
              attached for <strong style={{ color: "var(--text-primary)" }}>10% off</strong>. The discount will appear automatically in your cart at checkout. No copy-paste required.
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Links on this page are affiliate links. If you make a purchase, Playbook Reviews may earn a small
              commission at no extra cost to you. This never affects our reviews or recommendations.
            </p>
          </div>

          {/* Nav links */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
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
              style={{ background: "var(--sk-fill, #0a64bc)" }}
            >
              Browse all paddles <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </div>
    </>
  );
}
