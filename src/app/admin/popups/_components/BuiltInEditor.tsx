"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type Builtin = {
  enabled: boolean;
  endsAt: string; // ISO
  headline: string;
  banner: string;
  strikePrice: string;
  price: string;
  priceNote: string;
  body: string;
  ctaText: string;
  finePrint: string;
};

const input =
  "w-full rounded-lg bg-gray-900 border border-gray-800 px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-gray-600";
const label = "block text-xs text-gray-400 mb-1";

function toLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function BuiltInEditor({ initial }: { initial: Builtin }) {
  const router = useRouter();
  const [f, setF] = useState<Builtin>({ ...initial, endsAt: toLocal(initial.endsAt) });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (k: keyof Builtin, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const num = (s: string) => parseFloat(s.replace(/[^0-9.]/g, ""));
  const a = num(f.strikePrice);
  const b = num(f.price);
  const percent = a > 0 && b > 0 && b < a ? Math.round(((a - b) / a) * 100) : 0;

  async function save() {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/admin/popups/builtin", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : "" }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(j.error || "Could not save.");
    setMsg("Saved. People see the new version the next time they open the app.");
    router.refresh();
  }

  async function reset() {
    if (!confirm("Go back to the original wording and the Feb 1 end date?")) return;
    setBusy(true);
    await fetch("/api/admin/popups/builtin", { method: "DELETE" });
    setBusy(false);
    router.refresh();
    setMsg("Reset. Reload the page to see the original values.");
  }

  const field = (k: keyof Builtin, name: string, area = false) => (
    <div>
      <label className={label}>{name}</label>
      {area ? (
        <textarea className={input} rows={3} value={f[k] as string} onChange={(e) => set(k, e.target.value)} />
      ) : (
        <input className={input} value={f[k] as string} onChange={(e) => set(k, e.target.value)} />
      )}
    </div>
  );

  return (
    <div className="rounded-xl border border-gray-800 p-4 text-sm space-y-3">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={f.enabled} onChange={(e) => set("enabled", e.target.checked)} />
        <span>
          <b>On.</b> Turn off to stop showing this offer.
        </span>
      </label>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className={label}>Ends (Mountain Time shown if your computer is in it)</label>
          <input type="datetime-local" className={input} value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
        </div>
        {field("headline", "Big headline on the photo")}
        {field("banner", "Yellow banner text")}
        {field("priceNote", "Under the price (e.g. first year)")}
        {field("strikePrice", "Crossed-out price (display only)")}
        {field("price", "Price people pay")}
        {field("ctaText", "Button text")}
        <div className="flex items-end text-sm text-gray-300 pb-2">
          Saves <b className="mx-1 text-[#defa32]">{percent}%</b> (worked out from the two prices)
        </div>
      </div>
      {field("body", "Description", true)}
      {field("finePrint", "Fine print under the button", true)}
      <div className="rounded-lg bg-gray-900 border border-gray-800 px-3 py-2 text-xs text-gray-300">
        <b>The price here is the price people are charged.</b> Checkout uses it automatically (a new Stripe price is
        created for the amount behind the scenes), so you never touch Stripe. In the text you can type{" "}
        <code className="text-[#defa32]">{"{percent}"}</code>, <code className="text-[#defa32]">{"{price}"}</code> and{" "}
        <code className="text-[#defa32]">{"{strike}"}</code> and they fill in from the prices. The renewal price after the
        first year ($179.99) is separate and unchanged.
      </div>
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={busy} className="rounded-lg bg-[#defa32] text-black font-semibold px-4 py-2 disabled:opacity-50">
          {busy ? "Saving…" : "Save changes"}
        </button>
        <button onClick={reset} disabled={busy} className="text-gray-400 hover:text-white text-xs underline">
          Reset to original
        </button>
        {msg && <span className="text-gray-300 text-xs">{msg}</span>}
      </div>
    </div>
  );
}
