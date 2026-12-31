import type { Metadata } from "next";
import Image from "next/image";
import { Archivo } from "next/font/google";
import LandingViewBeacon from "../pbdrills/_components/LandingViewBeacon";
import ScreenshotCarousel from "./_components/ScreenshotCarousel";
import StickyCta from "./_components/StickyCta";

// Every "Get started" button on this page goes to the same smart link
// (opens the App Store on iPhone, Google Play on Android).
const GET_APP = "https://onelink.to/cyrk57";

const LIME = "#E6FF03";
const MINT = "#A8F0A0";

// Wide, heavy display face for headlines (the Ladder-style look).
const display = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-start-display",
});
const H = { fontFamily: "var(--font-start-display), Arial Black, sans-serif", fontStretch: "125%", fontWeight: 800 } as const;

export const metadata: Metadata = {
  title: "Pickleball Drills — Level Up With a Plan | Try It Free",
  description:
    "Guided pickleball drill sessions for every level, solo or with a partner. Get a plan, get coached through every drill, and track your progress. Try it free.",
  // Hidden from search engines while testing. Remove this line at launch.
  robots: { index: false, follow: false },
  alternates: { canonical: "https://pbdrills.com" },
  openGraph: {
    title: "Pickleball Drills — Level Up With a Plan",
    description: "Guided drill sessions for every level. No credit card to start.",
    url: "https://pbdrills.com",
    type: "website",
    images: [{ url: "https://playbookpaddles.com/images/start/shot-level-up.jpg", width: 780, height: 1690 }],
  },
};

const SHOTS: { src: string; alt: string }[] = [
  { src: "/images/start/shot-level-up.jpg", alt: "Pickleball Drills — level up with a plan" },
  { src: "/images/start/shot-plan.jpg", alt: "A plan for every drill session" },
  { src: "/images/start/shot-solo-partner.jpg", alt: "Solo and partner drills" },
  { src: "/images/start/shot-every-level.jpg", alt: "Drills for every level" },
  { src: "/images/start/shot-coached.jpg", alt: "Get coached through it all" },
  { src: "/images/start/shot-technique.jpg", alt: "Learn correct technique" },
  { src: "/images/start/shot-progress.jpg", alt: "Track your progress" },
];

const FEATURES: { title: string; body: string }[] = [
  { title: "A plan for every drill session", body: "Every day has a guided session: warm-up, hand-eye, then your main drills. Tap start and follow along." },
  { title: "Drills for every level", body: "Beginner, Intermediate and Advanced versions of every drill, so it always fits your game." },
  { title: "Get coached through it all", body: "A coach talks you through each drill with timers, video and step-by-step instructions." },
  { title: "Solo & partner drills", body: "Train alone, with a partner, against a wall or with a ball machine." },
  { title: "Learn correct technique", body: "Lessons and masterclasses on dinks, drops, drives, serves and more." },
  { title: "Track your progress", body: "Weekly streaks and session history keep you showing up." },
];

// Real App Store reviews (same ones used on playbookpaddles.com/pbdrills).
const REVIEWS: { quote: string; name: string; source: string }[] = [
  {
    quote: "The Pickleball drill app is a must have for beginners and pros alike. My drops dinks and drives have improved drastically. Within the week, my friends were all asking what I was doing to get better.",
    name: "BigApeCiervo",
    source: "App Store · Mar 2025",
  },
  {
    quote: "This app is effective for planning drill sessions… I have been implementing three sessions per week, and my performance has significantly improved.",
    name: "gbpickleball",
    source: "App Store · Mar 2025",
  },
  {
    quote: "With this App you are never running out of good drill ideas. No more boring warmups with just dinking back and forth.",
    name: "Sissy Picklestar",
    source: "App Store · Aug 2025",
  },
  {
    quote: "Very well made and easy to understand drills for all levels. This app takes the thinking out of drilling.",
    name: "cap10pete",
    source: "App Store · Feb 2025",
  },
];

function Apple({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff" aria-hidden>
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

function Stars({ size = 18 }: { size?: number }) {
  return (
    <span aria-label="5 out of 5 stars" style={{ color: LIME, fontSize: size, letterSpacing: 2, lineHeight: 1 }}>
      ★★★★★
    </span>
  );
}

// A laurel wreath half, drawn from leaves along an arc.
function Laurel({ flip }: { flip?: boolean }) {
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const x = 34 - 20 * Math.sin(t * 1.5);
    const y = 8 + t * 74;
    const rot = -35 + t * 70;
    return { x, y, rot };
  });
  return (
    <svg width="32" height="70" viewBox="0 0 44 96" fill="none" style={{ transform: flip ? "scaleX(-1)" : undefined }} aria-hidden>
      {leaves.map((l, i) => (
        <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.rot})`}>
          <ellipse cx="-6" cy="0" rx="8" ry="3.4" fill="#fff" opacity="0.85" />
          <ellipse cx="7" cy="-2" rx="6" ry="2.6" fill="#fff" opacity="0.6" />
        </g>
      ))}
    </svg>
  );
}

function Badge({ big, small }: { big: string; small: string }) {
  return (
    <div className="flex items-center justify-center gap-1">
      <Laurel />
      <div className="text-center w-[96px]">
        <p className="text-[11px] text-white/70 leading-tight">{small}</p>
        <p className="text-[15px] leading-[1.15] text-white mt-0.5" style={{ ...H, fontWeight: 700, fontStretch: "100%", textTransform: "none" }}>
          {big}
        </p>
        <p className="mt-1" aria-hidden style={{ color: LIME, fontSize: 11, letterSpacing: 1 }}>★★★★★</p>
      </div>
      <Laurel flip />
    </div>
  );
}

function CtaButton({ id, label = "Get started for free" }: { id?: string; label?: string }) {
  return (
    <a
      id={id}
      href={GET_APP}
      className="block w-full text-center rounded-full py-[18px] text-[19px] uppercase tracking-tight text-black"
      style={{ background: LIME, fontFamily: "var(--font-inter), system-ui, sans-serif", fontWeight: 800 }}
    >
      {label}
    </a>
  );
}

export default function StartLandingPage() {
  return (
    <div
      className={`${display.variable} fixed inset-0 z-[300] overflow-y-auto text-white`}
      style={{ background: "#0f0f0f", fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      <LandingViewBeacon page="start" />

      {/* Top strip */}
      <div className="text-center text-[15px] py-3 border-b border-white/10" style={{ color: MINT, background: "#0f0f0f" }}>
        Try it free for 7 days <span aria-hidden>✓</span> Solo &amp; partner drills
      </div>

      {/* Sticky brand header */}
      <header className="sticky top-0 z-[310]" style={{ background: "linear-gradient(to bottom, #0f0f0f 70%, rgba(15,15,15,0.85))", backdropFilter: "blur(10px)" }}>
        <div className="mx-auto max-w-[520px] lg:max-w-[1120px] px-5 lg:px-8 h-[72px] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image src="/images/start/icon.png" alt="" width={36} height={36} className="rounded-[9px]" />
            <span className="text-[23px] font-bold tracking-tight">Pickleball Drills</span>
          </div>
          <div className="flex items-center gap-2">
            <Apple size={30} />
            <div className="leading-tight">
              <Stars size={13} />
              <p className="text-[13px] font-semibold mt-0.5">20,000+ players</p>
            </div>
          </div>
        </div>
      </header>

      {/* Desktop hero: big landscape photo, headline left, QR code */}
      <section className="hidden lg:block relative overflow-hidden" style={{ height: "min(78vh, 760px)", minHeight: 560 }}>
        <Image src="/images/start/hero-wide-5.jpg" alt="Pickleball Drills coaches Jack, Austin and Judit" fill priority sizes="100vw" className="object-cover object-right" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to right, rgba(15,15,15,0.5) 0%, rgba(15,15,15,0.25) 36%, rgba(15,15,15,0) 55%), linear-gradient(to top, #0f0f0f 0%, rgba(15,15,15,0) 14%)" }} />
        <div className="relative mx-auto max-w-[1120px] h-full px-8 flex flex-col justify-center">
          <h1 className="text-[60px] leading-[1.03] uppercase max-w-[640px]" style={H}>
            Level up
            <br />
            with a plan
          </h1>
          <p className="text-[22px] leading-snug text-white/75 mt-6 max-w-[540px]">
            Your weekly plan of guided pickleball drills for every level. Solo or with a partner, with a coach talking you through every drill.
          </p>
          <div id="hero-qr" className="mt-8 w-[330px] text-center">
            <div className="rounded-2xl bg-white p-3 w-[180px] h-[180px] mx-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/start/qr.svg" alt="QR code to get the Pickleball Drills app" width={156} height={156} className="w-full h-full" />
            </div>
            <p className="mt-4 text-[17px] font-bold uppercase" style={{ color: LIME }}>
              Scan now to try for free
            </p>
            <p className="mt-1 text-[15px] text-white/90">No Credit Card To Start • 100% Risk-Free</p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[520px] lg:max-w-[1120px] lg:px-8">
        {/* Mobile hero */}
        <section className="relative lg:hidden">
          <div className="relative w-full aspect-[4/5.2]">
            <Image src="/images/start/hero-3.jpg" alt="Coach Austin with a paddle and ball" fill priority sizes="520px" className="object-cover object-top" />
            <div className="absolute inset-0" style={{ background: "linear-gradient(to top, #0f0f0f 4%, rgba(15,15,15,0.55) 38%, rgba(15,15,15,0) 62%)" }} />
            <div className="absolute inset-x-0 bottom-0 px-5 text-center">
              <h1 className="text-[44px] leading-[1.02] uppercase" style={H}>
                Level up
                <br />
                with a plan
              </h1>
            </div>
          </div>
          <div className="px-6 text-center">
            <p className="text-[19px] leading-snug text-white/70 mt-4">
              Your weekly plan of guided pickleball drills for every level. Solo or with a partner, with a coach talking you through every drill.
            </p>
            <div className="mt-8">
              <CtaButton id="hero-cta" />
              <p className="text-[15px] mt-4" style={{ color: MINT }}>
                No Credit Card To Start • 100% Risk-Free
              </p>
            </div>
          </div>
        </section>

        {/* Badges */}
        <section className="mt-16 px-2 flex items-center justify-center gap-1 lg:gap-10 lg:mt-24">
          <Badge small="Pickleball Drills" big="#1 Pickleball Training App" />
          <Badge small="Trusted by" big="20,000+ Players" />
        </section>

        {/* How it works */}
        <section className="mt-12">
          <h2 className="text-center text-[34px] lg:text-[48px] leading-[1.05] uppercase px-8" style={H}>
            How Pickleball Drills works
          </h2>
          {/* Phones: screenshots stack straight down the page. Desktop: side-to-side carousel. */}
          <div className="hidden lg:block mt-8">
            <ScreenshotCarousel shots={SHOTS} />
          </div>
          <div className="lg:hidden mt-8 px-5 mx-auto max-w-[440px] space-y-5">
            {SHOTS.map((s, i) => (
              <div key={s.src} className="rounded-[28px] overflow-hidden bg-white">
                <Image
                  src={s.src}
                  alt={s.alt}
                  width={780}
                  height={1690}
                  sizes="440px"
                  priority={i < 1}
                  className="w-full h-auto block"
                />
              </div>
            ))}
          </div>
        </section>

        {/* About */}
        <section className="mt-20 px-5 text-center lg:px-0 lg:mt-28 lg:grid lg:grid-cols-2 lg:gap-16 lg:items-center lg:text-left">
          <div className="lg:flex lg:flex-col lg:items-start">
          <div className="mx-auto lg:mx-0 w-[250px] h-[250px] rounded-full overflow-hidden border-2 border-white/80">
            <Image src="/images/start/austin.jpg" alt="Coach Austin" width={500} height={500} className="w-full h-full object-cover" />
          </div>
          <h2 className="text-[44px] leading-none uppercase mt-8" style={H}>
            Pickleball Drills
          </h2>
          <p className="text-[21px] font-semibold mt-4">by Coach Austin</p>
          <p className="text-[19px] leading-relaxed text-white/70 mt-5 px-1 lg:px-0">
            Hundreds of drills built by APP &amp; PPA pros. Every shot, every level, in your pocket.
          </p>
          </div>

          <div className="mt-7 lg:mt-0 rounded-[22px] text-left px-6 py-6" style={{ background: "#181818" }}>
            <p className="text-[18px] leading-relaxed">
              Stop guessing what to practice. Pickleball Drills gives you a plan for every session, with video for each drill and a coach guiding you through it.
              <br />
              <br />
              In about 30 minutes a day, you&rsquo;ll sharpen your dinks, drops, drives, serves and more, so you play with more confidence on the court.
            </p>
            {[
              { k: "Skill Level", v: "All levels — Beginner, Intermediate, Advanced" },
              { k: "Avg. Length", v: "30 minutes" },
              { k: "Suggested Equipment", v: "Paddle & balls (ball machine and wall optional)" },
              { k: "Ways to Train", v: "Solo • Partner • Wall • Ball machine" },
            ].map((r) => (
              <div key={r.k} className="border-t border-white/10 mt-5 pt-5">
                <p className="text-[19px] font-bold">{r.k}</p>
                <p className="text-[18px] text-white/55 mt-1">{r.v}</p>
              </div>
            ))}
          </div>
        </section>

        {/* What you get */}
        <section className="mt-20 px-5 lg:px-0 lg:mt-28">
          <h2 className="text-center text-[34px] lg:text-[48px] leading-[1.05] uppercase px-4" style={H}>
            Everything you need to improve
          </h2>
          <div className="mt-8 space-y-3 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-[22px] px-6 py-5 flex gap-4" style={{ background: "#181818" }}>
                <span
                  className="shrink-0 mt-0.5 w-7 h-7 rounded-full flex items-center justify-center text-black text-[15px] font-black"
                  style={{ background: LIME }}
                  aria-hidden
                >
                  ✓
                </span>
                <div>
                  <p className="text-[19px] font-bold leading-snug">{f.title}</p>
                  <p className="text-[16px] leading-relaxed text-white/60 mt-1">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Reviews */}
        <section className="mt-20 px-5 lg:px-0 lg:mt-28">
          <h2 className="text-center text-[34px] lg:text-[48px] leading-[1.05] uppercase px-4" style={H}>
            Players love it
          </h2>
          <div className="mt-8 space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4">
            {REVIEWS.map((r) => (
              <figure key={r.name} className="rounded-[22px] px-6 py-6" style={{ background: "#181818" }}>
                <Stars size={16} />
                <blockquote className="text-[17px] leading-relaxed mt-3 text-white/90">&ldquo;{r.quote}&rdquo;</blockquote>
                <figcaption className="text-[14px] text-white/50 mt-3">
                  {r.name} · {r.source}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mt-20 px-6 text-center lg:mt-28">
          <h2 className="text-[34px] lg:text-[48px] leading-[1.05] uppercase" style={H}>
            Start your first session today
          </h2>
          <div className="mt-8 lg:max-w-[440px] lg:mx-auto">
            <CtaButton label="Get started for free" />
            <p className="text-[15px] mt-4" style={{ color: MINT }}>
              No Credit Card To Start • 100% Risk-Free
            </p>
          </div>
        </section>

        <footer className="mt-16 px-6 pb-44 text-center text-[13px] text-white/40">
          <p>© Pickleball Playbook LLC</p>
          <p className="mt-2 space-x-4">
            <a href="https://playbookpaddles.com/privacy-policy" className="underline">Privacy</a>
            <a href="https://playbookpaddles.com/terms-of-service" className="underline">Terms</a>
          </p>
        </footer>
      </div>

      <StickyCta href={GET_APP} watchId="hero-cta,hero-qr" label="Get started for free" note="No Credit Card To Start • 100% Risk-Free" />
    </div>
  );
}
