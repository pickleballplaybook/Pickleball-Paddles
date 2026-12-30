import { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, ChevronRight } from "lucide-react";
import { getPaddleBySlug } from "@/data/paddles";
import { siteConfig } from "@/config/site";
import { buyAtLabel } from "@/lib/buyAtLabel";
import YouTubeEmbed from "@/components/YouTubeEmbed";
import type { Paddle } from "@/types";

export const metadata: Metadata = {
  title: "Best Pickleball Paddles — November 2026 | Top 10 Ranked",
  description:
    "The top 10 best pickleball paddles for November 2026 as voted by real players — ranked by views, likes, and star ratings. Expert breakdowns on spin, power, control, pop, and playability.",
  alternates: { canonical: `${siteConfig.siteUrl}/best-pickleball-paddles/november-2026` },
  openGraph: {
    title: "Best Pickleball Paddles — November 2026",
    description: "Top 10 ranked by real player votes: spin, power, control, and who each paddle is right for.",
    url: `${siteConfig.siteUrl}/best-pickleball-paddles/november-2026`,
    type: "website",
    siteName: siteConfig.name,
  },
};

// ── Editorial list ─────────────────────────────────────────────────────────────

interface RankedEntry {
  rank: number;
  slug: string;
  verdict: string;
  bestFor: string;
  austinPick?: string;
}

const RANKINGS: RankedEntry[] = [
  {
    rank: 1,
    slug: "honolulu-j6cr-m105-crystal-blue-elongated",
    verdict:
      "Absolutely unbelievable. If you want more control without sacrificing power, this is it. Sweet spot is so big you can hit the frame and the ball goes in where you were aiming. Solves the original J6CR's soft-shot problem — dinks stay down, drops stay short.",
    bestFor: "4.0+ players who want elite control at the kitchen while still finishing from the baseline.",
    austinPick: "Austin's #1 of November.",
  },
  {
    rank: 2,
    slug: "selkirk-boomstik-st-elongated",
    verdict:
      "One of the sickest-looking paddles out there, and the most polarizing. The shark tooth groove pockets the ball and launches it like a string bed. Removable MOI weights at 4 and 8 o'clock shore up mis-hits and keep soft shots in. At $350 it's hard to justify unless you come from tennis — but those players love it.",
    bestFor: "Tennis players, singles specialists, and bangers who can commit to full confident swings.",
  },
  {
    rank: 3,
    slug: "bread-and-butter-loco-2-hybrid",
    verdict:
      "One of the biggest sweet spots in pickleball — shank it and it still goes where you aimed. Same powerful core as the original Loco but now with Space Dust Grit that actually lasts. The hybrid shape is Austin's pick: big sweet spot, aerodynamic, and the ball never flies long.",
    bestFor: "Advanced players wanting massive sweet spot + serious power. Austin's likely next main.",
    austinPick: "Hybrid shape recommended.",
  },
  {
    rank: 4,
    slug: "11six24-ultre-power-2-hybrid",
    verdict:
      "Austin has been gaming this paddle for 4–5 months. Stiff and hollow feel, insane power, stable as a rock — and somehow still controllable enough that soft shots work. Hex grit keeps its bite. The only knock: speed-ups off the bounce require taking significant pace off or the ball sails long.",
    bestFor: "Power players who drive the ball constantly and can handle a pop-heavy paddle.",
  },
  {
    rank: 5,
    slug: "luzz-cannon-xpp-elongated",
    verdict:
      "The most aggressive grit of any paddle tested. Plush and full on contact (the opposite of the original Cannon's deflated feel). Play it out of the bag — zero adjustment needed. Resets stay in, transitions are effortless, and when someone speeds up at you the put-away is easy.",
    bestFor: "All-court players who want control without giving up pop. Easy recommendation for any level.",
  },
  {
    rank: 6,
    slug: "6-0-coral-pro-hybrid",
    verdict:
      "Been in the top 10 since it launched. Soft and dense feel — polarizing in a world of stiff and hollow paddles. Double Diamond Grit delivers serious spin, but the ball launches at a lower angle than you're used to, so plan on a brief recalibration. The hybrid shape is heads and tails above the elongated.",
    bestFor: "Advanced players who want a unique soft-dense feel and massive spin output. Plan on a few sessions to adjust.",
    austinPick: "Hybrid shape only.",
  },
  {
    rank: 7,
    slug: "gherkin-draco-op-widebody",
    verdict:
      "One of the most powerful paddles on the market — and the OP texture actually solved the original Draco's soft-shot problem. Dinks and drops are noticeably better than the original. Chalky durable grit unlike anything else out there. All three shapes have corner cutoffs for fast hand speed.",
    bestFor: "4.5+ players who want maximum power and can manage the pop. Comparable feel to the Loco 2.",
    austinPick: "Widebody is Austin's favorite shape, followed by elongated.",
  },
  {
    rank: 8,
    slug: "gruvn-muvn-16hd-pro-hybrid",
    verdict:
      "One of the biggest sweet spots in pickleball — consistent edge to edge. Same powerful core as the Gruvn Lazr 16HD with a more buttery feel and a tier-1 grit that grades out remarkably for $169. Arrow-cut top makes it fast in hands battles. No real weaknesses at this price point.",
    bestFor: "Any level looking for elite sweet spot and power at a budget price. Buy two for the cost of a normal paddle.",
  },
  {
    rank: 9,
    slug: "gruvn-bruzn-16x-full-foam-elongated",
    verdict:
      "The power sibling of the MUVN. Same full foam buttery core but longer — 5 extra units of swing weight means drives and put-aways hit harder. At $169 this is one of the best performance-per-dollar elongated paddles on the market. Full foam absorbs speed-ups so soft shots stay in even with the extra pop.",
    bestFor: "4.0+ players who drive constantly from the baseline and want reach at the net. Elite power without paying elite prices.",
  },
  {
    rank: 10,
    slug: "pickle-poppers-pop-n-rush-elongated",
    verdict:
      "An absolute rocket. Magma Grit (tier-1) looks as good as it performs. When opponents drive at you or pop the ball up, the point is instantly over — it fires back harder than it arrives. The only weak point is a sweet spot that dies off near the edge guard. Takes a couple games to dial in soft shots.",
    bestFor: "Aggressive 5.0+ players who live at the baseline and want maximum counter-attack pop.",
  },
  {
    rank: 11,
    slug: "enhance-echo-elongated",
    verdict:
      "Just launched (Nov 20), so expect this to climb fast. MPPP foam core gives airy power without sending the ball long. Tier-1 Armor Grit Plus is as durable as it gets. Massive sweet spot — shank it and it still goes in. Austin's pick is the elongated; grabs the ball better and doesn't need the extra width.",
    bestFor: "4.0+ players wanting lighter swing weight, lasting grit, and serious power. Any shape works — elongated is Austin's rec.",
    austinPick: "Elongated is Austin's favorite shape.",
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function getCode(brand: string, discountLink?: string): string {
  if (brand === "Selkirk" || brand === "SLK") {
    if (discountLink?.includes("lockerroompickleball.com")) return siteConfig.discountCode;
    return "INF-PLAYBOOK";
  }
  return siteConfig.discountCode;
}

function calcDiscounted(price: string, amountOff: string): string | null {
  const base = parseFloat(price.replace(/[^0-9.]/g, ""));
  if (isNaN(base) || base <= 0) return null;
  let d: number;
  if (amountOff.endsWith("%")) {
    d = base * (1 - parseFloat(amountOff) / 100);
  } else {
    d = base - parseFloat(amountOff.replace(/[^0-9.]/g, ""));
  }
  return d > 0 ? `$${d.toFixed(0)}` : null;
}

// ── Rank badge colours ────────────────────────────────────────────────────────

function rankColor(rank: number): string {
  if (rank === 1) return "var(--sk-a, #f59e0b)"; // gold
  if (rank === 2) return "#94a3b8"; // silver
  if (rank === 3) return "#c27c40"; // bronze
  return "var(--sk-a, #5a9df9)";
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function November2026Page() {
  const entries = RANKINGS.map((r) => ({
    ...r,
    paddle: getPaddleBySlug(r.slug) as Paddle | undefined,
  })).filter((e) => e.paddle);

  return (
    <div className="min-h-screen pt-[156px] pb-24" style={{ background: "var(--flip-bg)" }}>

      {/* Breadcrumbs */}
      <nav className="container-xl pt-6 pb-4" aria-label="Breadcrumb">
        <ol className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider flex-wrap">
          <li>
            <Link href="/best-pickleball-paddles" className="transition-colors hover:text-brand-400" style={{ color: "var(--flip-text-muted)" }}>
              Best Paddles
            </Link>
          </li>
          <ChevronRight className="w-3 h-3" style={{ color: "var(--flip-text-muted)" }} />
          <li style={{ color: "var(--flip-text-head)" }}>November 2026</li>
        </ol>
      </nav>

      {/* Header */}
      <section className="container-xl pb-10">
        <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--sk-a, #60a5fa)" }}>
          Monthly Roundup &middot; November 2026
        </p>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-[1.05] mb-4" style={{ color: "var(--flip-text-head)" }}>
          Best Pickleball Paddles — November 2026
        </h1>
        <p className="text-base max-w-2xl mb-2" style={{ color: "var(--flip-text-body)" }}>
          The top 10 pickleball paddles for November, ranked by real player votes — views, likes, and star ratings from the Playbook community. Austin Hardy breaks down the spin, power, control, pop, hand speed, and playability of each paddle.
        </p>
        <p className="text-sm" style={{ color: "var(--flip-text-muted)" }}>
          Use code{" "}
          <span className="font-mono font-bold" style={{ color: "var(--sk-a, #60a5fa)" }}>PLAYBOOK</span>
          {" "}at checkout to save on most paddles below.
        </p>
      </section>

      {/* Video */}
      <section className="container-xl pb-12">
        <div className="max-w-3xl">
          <YouTubeEmbed videoId="d0CUbPa1sJQ" title="Top 10 Best Pickleball Paddles — November 2026" />
        </div>
      </section>

      {/* Ranked list */}
      <section className="container-xl">
        <div className="flex flex-col gap-8">
          {entries.map(({ rank, paddle, verdict, bestFor, austinPick }) => {
            if (!paddle) return null;
            const code = getCode(paddle.brand, paddle.discountLink);
            const discounted = paddle.price && paddle.amountOff && paddle.amountOff !== "$0" && paddle.amountOff !== ""
              ? calcDiscounted(paddle.price, paddle.amountOff)
              : null;
            const isGiftCard = (paddle.brand === "Selkirk" || paddle.brand === "SLK") && !paddle.discountLink?.includes("lockerroompickleball.com");

            return (
              <div
                key={paddle.id}
                className="rounded-2xl overflow-hidden"
                style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
              >
                <div className="flex flex-col md:flex-row">

                  {/* Rank + image */}
                  <div className="flex-shrink-0 relative">
                    <Link href={`/paddles/${paddle.slug}`} className="block">
                      <div
                        className="relative flex items-center justify-center p-6"
                        style={{ background: "var(--flip-bg)", width: "100%", minWidth: 180, aspectRatio: "4/5" }}
                      >
                        {paddle.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={paddle.image} alt={`${paddle.brand} ${paddle.name}`} className="w-full h-full object-contain" />
                        )}
                        {/* Rank badge */}
                        <div
                          className="absolute top-3 left-3 w-10 h-10 rounded-full flex items-center justify-center text-black font-extrabold text-base"
                          style={{ background: rankColor(rank) }}
                        >
                          #{rank}
                        </div>
                      </div>
                    </Link>
                  </div>

                  {/* Content */}
                  <div className="p-6 flex-1 flex flex-col">

                    {/* Name + shape */}
                    <Link href={`/paddles/${paddle.slug}`} className="group mb-3">
                      <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--sk-a, #60a5fa)" }}>
                        {paddle.brand}
                      </p>
                      <h2 className="text-xl font-extrabold group-hover:text-[var(--sk-a,#5a9df9)] transition-colors" style={{ color: "var(--flip-text-head)" }}>
                        {paddle.name}
                      </h2>
                      <p className="text-sm mt-0.5" style={{ color: "var(--flip-text-muted)" }}>
                        {paddle.shape} &middot; {paddle.thickness} &middot; {paddle.weight}
                      </p>
                    </Link>

                    {/* Austin's pick callout */}
                    {austinPick && (
                      <div
                        className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full mb-3 self-start"
                        style={{ background: "rgba(var(--sk-a-rgb, 90,157,249), calc(0.15 * var(--sk-k, 1)))", color: "var(--sk-a, #5a9df9)", border: "1px solid rgba(var(--sk-a-rgb, 90,157,249), calc(0.3 * var(--sk-k, 1)))" }}
                      >
                        {austinPick}
                      </div>
                    )}

                    {/* Verdict */}
                    <p className="text-sm mb-4 flex-1" style={{ color: "var(--flip-text-body)", lineHeight: 1.65 }}>
                      {verdict}
                    </p>

                    {/* Best for */}
                    <div
                      className="text-xs rounded-xl px-4 py-3 mb-4"
                      style={{ background: "rgba(var(--sk-a-rgb, 74,222,128), calc(0.07 * var(--sk-k, 1)))", border: "1px solid rgba(var(--sk-a-rgb, 74,222,128), calc(0.2 * var(--sk-k, 1)))", color: "var(--sk-a, #4ade80)" }}
                    >
                      <span className="font-bold">Best for: </span>
                      {bestFor}
                    </div>

                    {/* Price + buy */}
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-baseline gap-2">
                        {discounted ? (
                          <>
                            <span className="text-lg font-semibold line-through" style={{ color: "var(--flip-text-muted)" }}>
                              {paddle.price}
                            </span>
                            <span className="text-2xl font-extrabold" style={{ color: "var(--sk-a, #60a5fa)" }}>
                              {discounted}
                            </span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded font-mono" style={{ background: "var(--sk-fill, #fff800)", color: "#000" }}>
                              {code}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-2xl font-extrabold" style={{ color: "var(--flip-text-head)" }}>
                              {paddle.price}
                            </span>
                            {isGiftCard && (
                              <span className="text-xs font-bold px-2 py-0.5 rounded font-mono" style={{ background: "var(--sk-fill, #fff800)", color: "#000" }}>
                                {code}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {paddle.discountLink && (
                          <a
                            href={paddle.discountLink}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            className="inline-flex items-center gap-1.5 font-bold text-sm px-4 py-2.5 rounded-xl transition-all active:scale-[0.98]"
                            style={{ background: "var(--btn-buy-bg)", color: "var(--btn-buy-text)", border: "var(--btn-buy-border)" }}
                          >
                            {buyAtLabel(paddle.brand)} <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <Link
                          href={`/paddles/${paddle.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-sm px-4 py-2.5 rounded-xl border transition-colors hover:border-[var(--sk-a,#5a9df9)]"
                          style={{ borderColor: "var(--flip-card-border)", color: "var(--flip-text-head)" }}
                        >
                          Full Review
                        </Link>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Second video */}
      <section className="container-xl pt-16">
        <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--flip-text-muted)" }}>
          Also Watch
        </p>
        <div className="max-w-3xl">
          <YouTubeEmbed videoId="kOONExGr-s0" title="Best Pickleball Paddle of 2026" />
        </div>
      </section>

      {/* CTA */}
      <section className="container-xl pt-16">
        <div
          className="rounded-2xl p-8 text-center"
          style={{ background: "var(--flip-bg-card)", border: "1px solid var(--flip-card-border)" }}
        >
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--sk-a, #60a5fa)" }}>
            Vote for December
          </p>
          <h2 className="text-2xl font-extrabold mb-3" style={{ color: "var(--flip-text-head)" }}>
            Help Shape Next Month&apos;s Rankings
          </h2>
          <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: "var(--flip-text-body)" }}>
            Go to the Paddles tab, find any paddle you love, and leave a thumbs up. Your votes determine December&apos;s top 10.
          </p>
          <Link
            href="/paddles"
            className="inline-flex items-center gap-2 font-bold text-sm px-8 py-3 rounded-xl text-white transition-all hover:scale-[1.02]"
            style={{ background: "var(--sk-fill, #5a9df9)" }}
          >
            Browse All Paddles →
          </Link>
        </div>
      </section>

    </div>
  );
}
