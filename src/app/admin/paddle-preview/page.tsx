import { AdminNav } from "../_components/AdminNav";

const PB_BLUE = "#0a64bc";
const PB_NAVY = "#0a0d1a";

const IMG_MAIN  = "/images/paddles/Joola-Pro-V-Hyperion-16mm.png";
const IMG_PERF1 = "/images/paddles/Gearbox-GBX-Power-V2-feature-2.webp";
const IMG_PERF2 = "/images/paddles/Gearbox-GBX-Power-V2-feature-4.webp";
const IMG_PERF3 = "/images/paddles/Selkirk-Boomstik-ST-Widebody-shark1.webp";
const IMG_PERF4 = "/images/paddles/Gearbox-GBX-Power-V2-feature-6.webp";

// ── Sample data (Joola Pro V Hyperion 16mm) ───────────────────────────────────

const SPECS = [
  { label: "STATIC WT",  value: "7.9 oz" },
  { label: "SWING WT",   value: "118" },
  { label: "TWIST WT",   value: "6.3" },
  { label: "THICKNESS",  value: "16mm" },
];
const PADDLE_DIMS = { width: '7.5"', length: '16.5"', handle: '5.5"' };
// Balance point: 24.4 cm from butt. Length 16.5" = 41.91 cm → 58.2% from bottom
const BALANCE_PT = 24.4;

// Dense+Stiff quadrant: X=-0.4 (dense), Y=0.5 (stiff)
const FEEL = { feelX: -0.4, feelY: 0.5, feelLabel: "Crisp and Dense", feelDetail: "Firm off the face with a tight, controlled response at every contact point." };

const PERFORMANCE = [
  { category: "POWER & SPIN", imageUrl: IMG_PERF1, headline: "DRIVES THAT DEMAND RESPECT", subtext: "Dense face drives through contact with authority.", points: [] },
  { category: "CONTROL",      imageUrl: IMG_PERF2, headline: "KITCHEN PLAY HOLDS UP",      subtext: "Firm response demands active hands in the kitchen.", points: [] },
  { category: "HAND SPEED",   imageUrl: IMG_PERF3, headline: "HEAD WEIGHT SLOWS HANDS",    subtext: "High swing weight makes quick resets tougher.", points: [] },
  { category: "PLAY TEST",    imageUrl: IMG_PERF4, headline: "BEST FROM THE BASELINE",     subtext: "Built for grinders who play methodically.", points: [] },
];

// ── Reusable atoms ─────────────────────────────────────────────────────────────

function UrlBadge() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
      <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: PB_BLUE, flexShrink: 0 }} />
      <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "6.5px", fontWeight: 700, letterSpacing: "0.08em" }}>playbookpaddles.com</span>
    </div>
  );
}

function LabelChip({ label }: { label: string }) {
  return (
    <div style={{ display: "inline-block", background: "rgba(10,100,188,0.18)", border: `1px solid ${PB_BLUE}`, borderRadius: "4px", padding: "2px 7px", alignSelf: "flex-start" }}>
      <span style={{ color: PB_BLUE, fontSize: "7px", fontWeight: 800, textTransform: "uppercase" as const, letterSpacing: "0.12em" }}>{label}</span>
    </div>
  );
}

// ── Slide components ───────────────────────────────────────────────────────────

function CoverSlide() {
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: "#111", overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={IMG_MAIN} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.6) 60%, rgba(0,0,0,0.95) 100%)" }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <div style={{ width: "5px", height: "5px", borderRadius: "50%", background: PB_BLUE }} />
          <span style={{ color: "rgba(255,255,255,0.75)", fontSize: "7px", fontWeight: 700, letterSpacing: "0.08em" }}>playbookpaddles.com</span>
        </div>
        <div style={{ display: "inline-block", background: PB_BLUE, borderRadius: "3px", padding: "2px 6px" }}>
          <span style={{ color: "#fff", fontSize: "6.5px", fontWeight: 800, textTransform: "uppercase" as const, letterSpacing: "0.1em" }}>JOOLA</span>
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "0 16px 16px" }}>
        <p style={{ color: PB_BLUE, fontWeight: 800, fontSize: "8px", textTransform: "uppercase" as const, letterSpacing: "0.14em", marginBottom: "5px" }}>NEW REVIEW OUT</p>
        <p style={{ color: "#fff", fontWeight: 900, fontSize: "24px", lineHeight: 1.1, marginBottom: "5px", letterSpacing: "-0.02em", textTransform: "uppercase" as const }}>Hyperion CFS 16</p>
        <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "11.5px", lineHeight: 1.4, marginBottom: "12px" }}>Dense, stiff, built for baseline dominance.</p>
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <span style={{ color: "rgba(255,255,255,0.35)", fontSize: "7.5px", fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em" }}>SWIPE</span>
          <span style={{ color: PB_BLUE, fontSize: "10px", fontWeight: 900 }}>›› ›</span>
        </div>
      </div>
    </div>
  );
}

function SpecsSlide() {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: PB_NAVY, overflow: "hidden" }}>
      <div style={{ padding: "8px 14px 4px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <LabelChip label="THE NUMBERS" />
        <UrlBadge />
      </div>
      {/* Paddle + balance point visualization */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden", minHeight: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG_MAIN} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        {/* Balance point line + dot + badge */}
        <div style={{ position: "absolute", bottom: `${(BALANCE_PT / (parseFloat(PADDLE_DIMS.length) * 2.54)) * 100}%`, left: 0, right: 0, height: "2px", background: PB_BLUE }} />
        <div style={{ position: "absolute", bottom: `${(BALANCE_PT / (parseFloat(PADDLE_DIMS.length) * 2.54)) * 100}%`, left: "50%", transform: "translate(-50%, 50%)", width: "10px", height: "10px", borderRadius: "50%", background: PB_BLUE, border: "2px solid rgba(255,255,255,0.85)" }} />
        <div style={{ position: "absolute", bottom: `${(BALANCE_PT / (parseFloat(PADDLE_DIMS.length) * 2.54)) * 100}%`, right: "8px", transform: "translateY(50%)", background: "rgba(4,12,38,0.94)", border: `1px solid ${PB_BLUE}`, borderRadius: "5px", padding: "2px 7px" }}>
          <span style={{ color: "#fff", fontSize: "9px", fontWeight: 700 }}>{BALANCE_PT} cm</span>
        </div>
        {/* Center line (dotted) + badge */}
        <div style={{ position: "absolute", bottom: "50%", left: 0, right: 0, height: "1px", backgroundImage: "repeating-linear-gradient(to right, rgba(255,255,255,0.28) 0, rgba(255,255,255,0.28) 4px, transparent 4px, transparent 9px)" }} />
        <div style={{ position: "absolute", bottom: "50%", right: "8px", transform: "translateY(50%)", background: "rgba(18,22,38,0.88)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "4px", padding: "2px 6px" }}>
          <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "6.5px", fontWeight: 800, letterSpacing: "0.14em" }}>CENTER</span>
        </div>
      </div>
      {/* Dimension text row */}
      <div style={{ padding: "4px 12px 2px", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", flexShrink: 0 }}>
        <span style={{ color: "rgba(255,255,255,0.32)", fontSize: "6.5px", fontWeight: 700 }}>{PADDLE_DIMS.length} length</span>
        <span style={{ color: "rgba(255,255,255,0.14)", fontSize: "6px" }}>·</span>
        <span style={{ color: "rgba(255,255,255,0.32)", fontSize: "6.5px", fontWeight: 700 }}>{PADDLE_DIMS.width} width</span>
        <span style={{ color: "rgba(255,255,255,0.14)", fontSize: "6px" }}>·</span>
        <span style={{ color: "rgba(255,255,255,0.32)", fontSize: "6.5px", fontWeight: 700 }}>{PADDLE_DIMS.handle} handle</span>
      </div>
      {/* Written specs row */}
      <div style={{ display: "flex", borderTop: "1px solid rgba(255,255,255,0.07)", padding: "5px 10px 10px", flexShrink: 0 }}>
        {SPECS.map((spec, i) => (
          <div key={i} style={{ flex: 1, textAlign: "center" as const, padding: "0 2px", borderRight: i < SPECS.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none" }}>
            <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "5.5px", fontWeight: 800, textTransform: "uppercase" as const, letterSpacing: "0.1em", marginBottom: "2px" }}>{spec.label}</p>
            <p style={{ color: "#fff", fontSize: "14px", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>{spec.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FeelSlide() {
  const { feelX, feelY, feelLabel, feelDetail } = FEEL;
  const dotLeft = `${10 + ((feelX + 1) / 2) * 80}%`;
  const dotTop  = `${10 + ((1 - feelY) / 2) * 80}%`;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: PB_NAVY, overflow: "hidden" }}>
      <div style={{ padding: "12px 16px 8px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <LabelChip label="FEEL MAP" />
        <UrlBadge />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 20px 4px" }}>
        <div style={{ position: "relative", width: "100%", height: "152px" }}>
          <div style={{ position: "absolute", inset: 0, border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px" }} />
          <div style={{ position: "absolute", top: "50%", left: "10%", right: "10%", height: "1px", background: "rgba(255,255,255,0.1)" }} />
          <div style={{ position: "absolute", left: "50%", top: "10%", bottom: "10%", width: "1px", background: "rgba(255,255,255,0.1)" }} />
          <span style={{ position: "absolute", left: "6px", top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.3)", fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>DENSE</span>
          <span style={{ position: "absolute", right: "6px", top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.3)", fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>HOLLOW</span>
          <span style={{ position: "absolute", top: "4px", left: "50%", transform: "translateX(-50%)", color: "rgba(255,255,255,0.3)", fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>STIFF</span>
          <span style={{ position: "absolute", bottom: "4px", left: "50%", transform: "translateX(-50%)", color: "rgba(255,255,255,0.3)", fontSize: "5.5px", fontWeight: 800, letterSpacing: "0.1em" }}>SOFT</span>
          <div style={{ position: "absolute", left: dotLeft, top: dotTop, transform: "translate(-50%,-50%)", width: "14px", height: "14px", borderRadius: "50%", background: PB_BLUE, border: "2px solid #fff", boxShadow: `0 0 10px ${PB_BLUE}, 0 0 20px ${PB_BLUE}60`, zIndex: 1 }} />
        </div>
        <div style={{ marginTop: "12px", textAlign: "center", padding: "0 4px" }}>
          <p style={{ color: "#fff", fontWeight: 900, fontSize: "15px", letterSpacing: "-0.01em", marginBottom: "4px", textTransform: "uppercase" as const }}>{feelLabel}</p>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "10px", lineHeight: 1.5 }}>{feelDetail}</p>
        </div>
      </div>
      <div style={{ padding: "7px 16px 10px", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
        <UrlBadge />
      </div>
    </div>
  );
}

const PREVIEW_OBJ_POS: Record<string, string> = {
  "POWER & SPIN": "center 15%",
  "CONTROL":      "center 40%",
  "HAND SPEED":   "center 72%",
  "PLAY TEST":    "center 50%",
};

function PerformanceSlide({ category, imageUrl, headline, subtext }: { category: string; imageUrl: string; headline: string; subtext?: string; points: string[] }) {
  const showChip = category === "POWER & SPIN" || category === "HAND SPEED";
  const chipRight = category === "HAND SPEED";
  const objPos = PREVIEW_OBJ_POS[category] ?? "center 50%";
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: "#000", overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: objPos }} />
      {/* Light bottom-only gradient — lets cool backgrounds breathe */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 42%, rgba(0,0,0,0.65) 65%, rgba(0,0,0,0.95) 100%)" }} />
      {showChip ? (
        <div style={{ position: "absolute", top: "12px", left: "14px", right: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {chipRight ? <UrlBadge /> : <LabelChip label={category} />}
          {chipRight ? <LabelChip label={category} /> : <UrlBadge />}
        </div>
      ) : (
        <div style={{ position: "absolute", top: "12px", left: "14px" }}>
          <UrlBadge />
        </div>
      )}
      {/* Headline + brief subtitle */}
      <div style={{ position: "absolute", bottom: "14px", left: "16px", right: "16px" }}>
        <p style={{ color: "#fff", fontWeight: 900, fontSize: "20px", lineHeight: 1.1, marginBottom: "5px", letterSpacing: "-0.01em", textTransform: "uppercase" as const }}>{headline}</p>
        {subtext && <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "10px", lineHeight: 1.4, marginBottom: "9px" }}>{subtext}</p>}
        {!subtext && <div style={{ marginBottom: "9px" }} />}
        <UrlBadge />
      </div>
    </div>
  );
}

function YouTubeSlide() {
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: "#0a0a0f", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.1) 25%, rgba(0,0,0,0.65) 55%, rgba(0,0,0,0.97) 100%)" }} />
      <div style={{ position: "absolute", top: "12px", left: "14px" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#FF0000", borderRadius: "5px", padding: "3px 8px" }}>
          <svg width="8" height="8" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>
          <span style={{ color: "#fff", fontSize: "7px", fontWeight: 800, textTransform: "uppercase" as const, letterSpacing: "0.1em" }}>FULL REVIEW</span>
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "0 16px 14px", textAlign: "center" as const }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", marginBottom: "3px" }}>
          <span style={{ color: "#fff", fontSize: "13px", fontWeight: 900 }}>Watch on YouTube</span>
          <span style={{ color: "#FF0000", fontSize: "14px", fontWeight: 900 }}>→</span>
        </div>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "8px", fontWeight: 700, letterSpacing: "0.06em", marginBottom: "12px" }}>@pickleballplaybook</p>
        <div style={{ display: "inline-block", border: "1px solid rgba(255,255,255,0.22)", borderRadius: "10px", padding: "6px 14px", background: "rgba(255,255,255,0.07)", textAlign: "center" as const }}>
          <p style={{ color: "rgba(255,255,255,0.65)", fontSize: "9px", lineHeight: 1.4, fontWeight: 500 }}>
            comment <span style={{ color: "#fff", fontWeight: 900, letterSpacing: "0.04em" }}>YOUTUBE</span>
          </p>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "8px", lineHeight: 1.3 }}>and we&apos;ll send you the link</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", marginTop: "8px" }}>
          <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: PB_BLUE }} />
          <span style={{ color: "rgba(255,255,255,0.25)", fontSize: "6.5px", fontWeight: 700, letterSpacing: "0.08em" }}>playbookpaddles.com</span>
        </div>
      </div>
    </div>
  );
}

function SlideFrame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-2xl overflow-hidden" style={{ width: "270px", height: "337.5px", background: "#000", boxShadow: "0 24px 64px rgba(0,0,0,0.6)" }}>
        {children}
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "rgba(255,255,255,0.3)", maxWidth: "270px" }}>{label}</span>
    </div>
  );
}

export default function PaddlePreviewPage() {
  return (
    <main className="min-h-screen bg-black text-white px-8 py-10">
      <AdminNav />

      <div className="max-w-6xl mb-10">
        <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 rounded-full text-xs font-bold" style={{ background: "rgba(10,100,188,0.15)", border: `1px solid ${PB_BLUE}`, color: PB_BLUE }}>
          MOCKUP — JOOLA Pro V Hyperion 16mm
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight mb-2">Paddle Carousel Preview</h1>
        <p className="text-sm max-w-xl" style={{ color: "rgba(255,255,255,0.4)" }}>
          Full 8-slide carousel using real Hyperion data. Generate from the Paddle Reviews tab to get Claude copy + live transcript.
        </p>
      </div>

      <div className="flex flex-wrap gap-8 mb-16">
        <SlideFrame label="Slide 1 — Cover">
          <CoverSlide />
        </SlideFrame>

        <SlideFrame label="Slide 2 — The Numbers">
          <SpecsSlide />
        </SlideFrame>

        <SlideFrame label="Slide 3 — Feel Map">
          <FeelSlide />
        </SlideFrame>

        {PERFORMANCE.map((p, i) => (
          <SlideFrame key={i} label={`Slide ${i + 4} — ${p.category}`}>
            <PerformanceSlide {...p} />
          </SlideFrame>
        ))}

        <SlideFrame label="Slide 8 — YouTube Invite">
          <YouTubeSlide />
        </SlideFrame>
      </div>

      <div className="max-w-5xl rounded-2xl p-6" style={{ background: "#0a0a0a", border: "1px solid rgba(255,255,255,0.07)" }}>
        <h2 className="text-sm font-bold text-white mb-4">Slide breakdown</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
          <div>
            <p className="font-bold mb-1" style={{ color: "rgba(255,255,255,0.8)" }}>1 · Cover</p>
            <ul className="space-y-1"><li>· Full-bleed paddle photo</li><li>· Editable "NEW REVIEW OUT" label</li><li>· Brand chip + swipe prompt</li></ul>
          </div>
          <div>
            <p className="font-bold mb-1" style={{ color: "rgba(255,255,255,0.8)" }}>2 · The Numbers</p>
            <ul className="space-y-1"><li>· Paddle image with measurement lines</li><li>· Width, length, handle annotations</li><li>· Static, swing, twist, balance, thickness</li></ul>
          </div>
          <div>
            <p className="font-bold mb-1" style={{ color: "rgba(255,255,255,0.8)" }}>3 · Feel Map</p>
            <ul className="space-y-1"><li>· 2D grid: Dense↔Hollow × Soft↔Stiff</li><li>· Dot auto-positioned from feelX/Y</li><li>· Feel label + one-line description</li></ul>
          </div>
          <div>
            <p className="font-bold mb-1" style={{ color: "rgba(255,255,255,0.8)" }}>4–7 · Performance</p>
            <ul className="space-y-1"><li>· Power & Spin</li><li>· Control (drops, resets, dinks)</li><li>· Hand Speed</li><li>· Play Test (skinny singles)</li></ul>
          </div>
        </div>
        <div className="mt-5 pt-5 border-t text-xs" style={{ borderColor: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.4)" }}>
          <strong className="text-white">Slides 4–7</strong> are generated from the YouTube transcript when available, falling back to your editorial notes. <strong className="text-white">Slide 8</strong> only appears when a review URL is set.
        </div>
      </div>
    </main>
  );
}
