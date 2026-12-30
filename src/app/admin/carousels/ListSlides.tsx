/* eslint-disable @next/next/no-img-element */
import { paddles } from "@/data/paddles";
import { getCode } from "@/components/TrendingCard";
import type { PaddleSlide } from "@/app/api/admin/carousels/generate-paddle/route";

// Slides for ranked-list carousels, in the site's lime-on-black look. Canvas is 270 x 337.5.

export type ListCoverSlide = Extract<PaddleSlide, { type: "paddle-list-cover" }>;
export type RankSlide = Extract<PaddleSlide, { type: "paddle-rank" }>;
export type ListCtaSlide = Extract<PaddleSlide, { type: "paddle-list-cta" }>;
export type ListSlide = ListCoverSlide | RankSlide | ListCtaSlide;

export function isListSlide(s: PaddleSlide | undefined): s is ListSlide {
  return s?.type === "paddle-list-cover" || s?.type === "paddle-rank" || s?.type === "paddle-list-cta";
}

const LIME = "#E6FF03";
const BG = "#0b0b0b";
const DISPLAY: React.CSSProperties = {
  fontFamily: "var(--font-archivo), sans-serif", fontWeight: 900, fontStretch: "125%",
  textTransform: "uppercase", letterSpacing: "-0.02em", color: "#fff",
};
const BODY: React.CSSProperties = { fontFamily: "var(--font-poppins), sans-serif" };

function salePrice(price?: string, amountOff?: string): string | undefined {
  const base = parseFloat((price ?? "").replace(/[^0-9.]/g, ""));
  const off = parseFloat((amountOff ?? "").replace(/[^0-9.]/g, ""));
  if (!base || !off) return undefined;
  const sale = amountOff!.includes("%") ? base * (1 - off / 100) : base - off;
  return sale > 0 ? `$${sale.toFixed(2)}` : undefined;
}

/** Everything a rank slide shows about a paddle, taken from the paddle database. */
export function paddleFields(slug: string): Omit<RankSlide, "type" | "rank" | "note"> | null {
  const p = paddles.find((x) => x.slug === slug);
  if (!p) return null;
  return {
    slug, imageUrl: p.image ?? "", paddleName: p.name, brand: p.brand,
    price: p.price, salePrice: salePrice(p.price, p.amountOff), code: getCode(p.brand, p.discountLink),
  };
}

function Logo() {
  return <img src="/images/Logo-volt.svg" alt="" style={{ width: "30px", height: "30px", flexShrink: 0 }} />;
}

function CodePill({ code, size = 9 }: { code: string; size?: number }) {
  return (
    <span style={{ ...BODY, display: "inline-block", background: LIME, color: "#000", fontSize: `${size}px`, fontWeight: 800, letterSpacing: "0.06em", borderRadius: "999px", padding: `${size * 0.4}px ${size * 1.1}px`, whiteSpace: "nowrap" }}>
      {code}
    </span>
  );
}

function ListCover({ slide, label }: { slide: ListCoverSlide; label?: string }) {
  const [first, second, third] = slide.images;
  const side = (src: string | undefined, dir: 1 | -1) => src && (
    <img src={src} alt="" style={{ position: "absolute", top: "6px", left: "50%", width: "150px", height: "150px", objectFit: "contain", transform: `translateX(-50%) translateX(${dir * 68}px) rotate(${dir * 14}deg)`, opacity: 0.75 }} />
  );
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: `radial-gradient(ellipse 75% 45% at 50% 34%, #2b2d12 0%, ${BG} 100%)`, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: "10px", left: 0, right: 0, height: "210px" }}>
        {side(second, -1)}
        {side(third, 1)}
        {first && <img src={first} alt="" style={{ position: "absolute", top: "-6px", left: "50%", width: "190px", height: "190px", objectFit: "contain", transform: "translateX(-50%)", filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.7))" }} />}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "176px", background: `linear-gradient(to bottom, rgba(11,11,11,0) 0%, ${BG} 22%)` }} />
      <div style={{ position: "absolute", top: "10px", right: "10px" }}><Logo /></div>
      <div style={{ position: "absolute", left: "16px", right: "16px", bottom: "14px" }}>
        {label && <p style={{ ...BODY, color: LIME, fontSize: "9px", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: "5px" }}>{label}</p>}
        <p style={{ ...DISPLAY, fontSize: "27px", lineHeight: 1, marginBottom: "7px" }}>{slide.title}</p>
        <p style={{ ...BODY, color: "rgba(255,255,255,0.78)", fontSize: "11px", lineHeight: 1.4, marginBottom: "10px" }}>{slide.tagline}</p>
        <div style={{ ...BODY, display: "flex", justifyContent: "space-between", fontSize: "8px", fontWeight: 700 }}>
          <span style={{ color: "rgba(255,255,255,0.5)" }}>playbookpaddles.com</span>
          <span style={{ color: LIME, letterSpacing: "0.1em" }}>SWIPE ›››</span>
        </div>
      </div>
    </div>
  );
}

function Rank({ slide }: { slide: RankSlide }) {
  const nameSize = slide.paddleName.length > 26 ? 13 : slide.paddleName.length > 16 ? 17 : 21;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: BG, overflow: "hidden", display: "flex", flexDirection: "column", padding: "10px 12px 12px" }}>
      <div style={{ position: "relative", height: "196px", flexShrink: 0, borderRadius: "14px", border: "1px solid #242424", background: "radial-gradient(ellipse 70% 70% at 50% 45%, #333 0%, #161616 100%)", overflow: "hidden" }}>
        {slide.imageUrl
          ? <img src={slide.imageUrl} alt="" style={{ position: "absolute", width: "212px", height: "212px", left: "50%", top: "50%", transform: "translate(-50%, -50%)", objectFit: "contain", maxWidth: "none" }} />
          : <p style={{ ...BODY, position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.5)", fontSize: "10px" }}>Image coming soon</p>}
        <p style={{ ...DISPLAY, position: "absolute", top: "9px", left: "11px", color: LIME, fontSize: "34px", lineHeight: 1 }}>
          <span style={{ fontSize: "18px", verticalAlign: "top" }}>#</span>{slide.rank}
        </p>
        <div style={{ position: "absolute", top: "7px", right: "8px" }}><Logo /></div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", padding: "9px 4px 0" }}>
        <p style={{ ...BODY, color: LIME, fontSize: "8px", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: "2px" }}>{slide.brand}</p>
        <p style={{ ...DISPLAY, fontSize: `${nameSize}px`, lineHeight: 1.05, marginBottom: "5px" }}>{slide.paddleName}</p>
        <p style={{ ...BODY, color: "rgba(255,255,255,0.78)", fontSize: "10px", lineHeight: 1.35 }}>{slide.note}</p>
        <div style={{ ...BODY, display: "flex", alignItems: "center", gap: "6px", marginTop: "auto" }}>
          {(slide.salePrice || slide.price) && <span style={{ color: "#fff", fontSize: "15px", fontWeight: 800 }}>{slide.salePrice || slide.price}</span>}
          {slide.salePrice && slide.price && <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "10px", textDecoration: "line-through" }}>{slide.price}</span>}
          <span style={{ marginLeft: "auto" }}>{slide.code && <CodePill code={slide.code} />}</span>
        </div>
      </div>
    </div>
  );
}

function ListCta({ slide }: { slide: ListCtaSlide }) {
  return (
    <div style={{ width: "100%", height: "100%", background: `radial-gradient(ellipse 80% 50% at 50% 50%, #2b2d12 0%, ${BG} 100%)`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "20px" }}>
      <img src="/images/Logo-volt.svg" alt="" style={{ width: "72px", height: "72px", marginBottom: "12px" }} />
      <p style={{ ...DISPLAY, fontSize: "25px", lineHeight: 1.02, marginBottom: "10px" }}>{slide.title}</p>
      <p style={{ ...BODY, color: "rgba(255,255,255,0.78)", fontSize: "11.5px", lineHeight: 1.45, marginBottom: "16px" }}>{slide.tagline}</p>
      {slide.code && <CodePill code={slide.code} size={16} />}
      <p style={{ ...BODY, color: "rgba(255,255,255,0.55)", fontSize: "9px", fontWeight: 700, marginTop: "18px" }}>playbookpaddles.com</p>
    </div>
  );
}

export function ListSlideView({ slide, label }: { slide: ListSlide; label?: string }) {
  if (slide.type === "paddle-list-cover") return <ListCover slide={slide} label={label} />;
  if (slide.type === "paddle-rank") return <Rank slide={slide} />;
  return <ListCta slide={slide} />;
}

// ── Editor ────────────────────────────────────────────────────────────────────

function Field({ label, value, onChange, multiline }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean }) {
  const cls = "w-full text-sm rounded-lg px-3 py-2 bg-transparent text-white outline-none";
  const style = { border: "1px solid rgba(255,255,255,0.15)" };
  return (
    <label className="block">
      <span className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.45)" }}>{label}</span>
      {multiline
        ? <textarea rows={2} value={value} onChange={(e) => onChange(e.target.value)} className={cls} style={style} />
        : <input value={value} onChange={(e) => onChange(e.target.value)} className={cls} style={style} />}
    </label>
  );
}

const PADDLE_OPTIONS = [...paddles]
  .map((p) => ({ slug: p.slug, label: `${p.brand} ${p.name} (${p.shape}, ${p.thickness})` }))
  .sort((a, b) => a.label.localeCompare(b.label));

export function ListSlideEditor({ slide, onChange }: { slide: ListSlide; onChange: (s: ListSlide) => void }) {
  if (slide.type !== "paddle-rank") {
    return (<>
      <Field label="Title" value={slide.title} onChange={(title) => onChange({ ...slide, title })} />
      <Field label="Text" multiline value={slide.tagline} onChange={(tagline) => onChange({ ...slide, tagline })} />
      {slide.type === "paddle-list-cta" && <Field label="Code" value={slide.code} onChange={(code) => onChange({ ...slide, code })} />}
    </>);
  }
  return (<>
    <label className="block">
      <span className="text-[10px] font-bold uppercase tracking-widest block mb-1.5" style={{ color: "rgba(255,255,255,0.45)" }}>Paddle (fills in photo, name, price and code)</span>
      <select
        value={slide.slug}
        onChange={(e) => {
          const fields = paddleFields(e.target.value);
          if (fields) onChange({ ...slide, ...fields, note: "" });
        }}
        className="w-full text-sm rounded-lg px-3 py-2 text-white outline-none"
        style={{ border: "1px solid rgba(255,255,255,0.15)", background: "#0a0a0a" }}
      >
        {PADDLE_OPTIONS.map((o) => <option key={o.slug} value={o.slug}>{o.label}</option>)}
      </select>
    </label>
    <div className="grid grid-cols-[72px_1fr] gap-3">
      <Field label="Rank" value={String(slide.rank || "")} onChange={(v) => onChange({ ...slide, rank: parseInt(v.replace(/\D/g, ""), 10) || 0 })} />
      <Field label="Brand" value={slide.brand} onChange={(brand) => onChange({ ...slide, brand })} />
    </div>
    <Field label="Name" value={slide.paddleName} onChange={(paddleName) => onChange({ ...slide, paddleName })} />
    <Field label="Text" multiline value={slide.note} onChange={(note) => onChange({ ...slide, note })} />
    <div className="grid grid-cols-3 gap-3">
      <Field label="Sale price" value={slide.salePrice ?? ""} onChange={(salePrice) => onChange({ ...slide, salePrice })} />
      <Field label="Full price" value={slide.price ?? ""} onChange={(price) => onChange({ ...slide, price })} />
      <Field label="Code" value={slide.code} onChange={(code) => onChange({ ...slide, code })} />
    </div>
  </>);
}
