"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type Popup = {
  id: string;
  name: string;
  active: boolean;
  audience: string;
  frequency: string;
  startsAt: string | null;
  endsAt: string | null;
  eyebrow: string;
  strikePrice: string;
  price: string;
  body: string;
  imageUrl: string;
  badgeText: string;
  badgeImageUrl: string;
  ctaText: string;
  ctaUrl: string;
  finePrint: string;
  updated: string;
};

type Form = Omit<Popup, "id" | "updated">;

const EMPTY: Form = {
  name: "",
  active: false,
  audience: "both",
  frequency: "every_open",
  startsAt: "",
  endsAt: "",
  eyebrow: "Limited-time offer",
  strikePrice: "",
  price: "",
  body: "",
  imageUrl: "",
  badgeText: "",
  badgeImageUrl: "",
  ctaText: "Claim offer",
  ctaUrl: "",
  finePrint: "",
};

const input =
  "w-full rounded-lg bg-gray-900 border border-gray-800 px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-accent-500";
const label = "block text-xs text-gray-400 mb-1";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

// **bold** segments, same as the app.
function Bold({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, i) =>
        part ? (
          <span key={i} className={i % 2 ? "font-extrabold text-white" : ""}>
            {part}
          </span>
        ) : null
      )}
    </>
  );
}

function Preview({ f }: { f: Form }) {
  return (
    <div className="w-full max-w-[340px] rounded-[28px] bg-black border border-gray-700 p-4 mx-auto">
      <div className="flex justify-end mb-2">
        <div className="h-8 w-8 rounded-full bg-[#262626] text-center leading-8 text-gray-300">✕</div>
      </div>
      {f.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.imageUrl} alt="" className="w-full rounded-2xl" />
      )}
      <div className="text-center mt-4">
        {f.eyebrow && (
          <div className="text-[11px] font-extrabold tracking-[0.25em] text-[#E6FF03] uppercase">{f.eyebrow}</div>
        )}
        {f.strikePrice && (
          <div className="text-3xl font-black text-gray-500 line-through decoration-gray-300 decoration-[3px] mt-2">
            {f.strikePrice}
          </div>
        )}
        {f.price && <div className="text-5xl font-black text-white leading-tight">{f.price}</div>}
        {f.body && <p className="text-sm text-gray-300 mt-3 leading-relaxed">{f.body}</p>}
      </div>
      {f.badgeText && (
        <div className="mt-4 flex items-center gap-3 rounded-full bg-[#161616] px-3 py-2.5">
          {f.badgeImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.badgeImageUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
          )}
          <span className="text-xs text-gray-300">
            <Bold text={f.badgeText} />
          </span>
        </div>
      )}
      <div className="mt-4 rounded-full bg-[#E6FF03] py-3 text-center text-sm font-black tracking-wider text-black uppercase">
        {f.ctaText || "Claim offer"}
      </div>
      {f.finePrint && <p className="text-[10px] text-gray-500 text-center mt-3">{f.finePrint}</p>}
    </div>
  );
}

export function PopupsClient({ initial }: { initial: Popup[] }) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((p) => ({ ...p, [k]: v }));

  const edit = (p: Popup) => {
    const { id, updated, ...rest } = p;
    void updated;
    setEditingId(id);
    setForm({ ...rest, startsAt: toLocalInput(p.startsAt), endsAt: toLocalInput(p.endsAt) });
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reset = () => {
    setEditingId(null);
    setForm(EMPTY);
    setError(null);
  };

  const upload = async (field: "imageUrl" | "badgeImageUrl", file: File) => {
    setUploading(field);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/popups/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed.");
      set(field, data.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload = {
        ...form,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : "",
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : "",
      };
      const res = await fetch(editingId ? `/api/admin/popups/${editingId}` : "/api/admin/popups", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed.");
      reset();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (p: Popup) => {
    await fetch(`/api/admin/popups/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !p.active }),
    });
    router.refresh();
  };

  const remove = async (p: Popup) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    await fetch(`/api/admin/popups/${p.id}`, { method: "DELETE" });
    if (editingId === p.id) reset();
    router.refresh();
  };

  const field = (k: keyof Form, l: string, ph = "", max = 200) => (
    <div>
      <label className={label}>{l}</label>
      <input className={input} value={form[k] as string} maxLength={max} placeholder={ph}
        onChange={(e) => set(k, e.target.value as never)} />
    </div>
  );

  const photo = (k: "imageUrl" | "badgeImageUrl", l: string) => (
    <div>
      <label className={label}>{l}</label>
      <div className="flex gap-2 items-center">
        <input className={input} value={form[k]} placeholder="https://… or upload →"
          onChange={(e) => set(k, e.target.value)} />
        <label className="shrink-0 cursor-pointer rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-300 hover:border-accent-500">
          {uploading === k ? "Uploading…" : "Upload"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={(e) => e.target.files?.[0] && upload(k, e.target.files[0])} />
        </label>
      </div>
    </div>
  );

  return (
    <div className="space-y-10">
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">{editingId ? "Edit pop-up" : "New pop-up"}</h2>
          {field("name", "Name (only you see this)", "New Year offer", 80)}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Who sees it</label>
              <select className={input} value={form.audience} onChange={(e) => set("audience", e.target.value)}>
                <option value="both">Free trial + non-members</option>
                <option value="trial">Free trial only</option>
                <option value="nonsubscribed">Non-members only (trial over / never joined)</option>
              </select>
            </div>
            <div>
              <label className={label}>How often</label>
              <select className={input} value={form.frequency} onChange={(e) => set("frequency", e.target.value)}>
                <option value="every_open">Every time they open the app</option>
                <option value="daily">At most once a day</option>
                <option value="once">Only once, ever</option>
              </select>
            </div>
            <div>
              <label className={label}>Starts (optional)</label>
              <input type="datetime-local" className={input} value={form.startsAt ?? ""}
                onChange={(e) => set("startsAt", e.target.value)} />
            </div>
            <div>
              <label className={label}>Ends (optional)</label>
              <input type="datetime-local" className={input} value={form.endsAt ?? ""}
                onChange={(e) => set("endsAt", e.target.value)} />
            </div>
          </div>
          {photo("imageUrl", "Top image")}
          {field("eyebrow", "Small yellow heading", "Limited-time offer", 60)}
          <div className="grid grid-cols-2 gap-3">
            {field("strikePrice", "Crossed-out price (optional)", "$299", 40)}
            {field("price", "Price", "$99", 40)}
          </div>
          <div>
            <label className={label}>Text under the price</label>
            <textarea className={input} rows={3} maxLength={600} value={form.body}
              onChange={(e) => set("body", e.target.value)} />
          </div>
          {photo("badgeImageUrl", "Small round photo in the grey bar (optional)")}
          {field("badgeText", "Grey bar text (optional; wrap words in **double stars** for bold)", "**Team Vantage** starts Reset January 4", 200)}
          <div className="grid grid-cols-2 gap-3">
            {field("ctaText", "Button text", "Claim offer", 30)}
            {field("ctaUrl", "Button link (https://… or / for a screen in the app)", "https://pickleball-playbook.web.app/new-year", 2000)}
          </div>
          {field("finePrint", "Small print (optional)", "Not valid for current active members. Terms apply.", 400)}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
            Live (people see it now)
          </label>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex gap-3">
            <button onClick={save} disabled={busy}
              className="rounded-lg bg-accent-500 text-black px-5 py-2.5 text-sm font-bold disabled:opacity-40">
              {busy ? "Saving…" : editingId ? "Save changes" : "Create pop-up"}
            </button>
            {editingId && (
              <button onClick={reset} className="rounded-lg border border-gray-700 px-4 py-2.5 text-sm text-gray-300">
                Cancel
              </button>
            )}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500 mb-2 text-center">Preview (close to what the app shows)</div>
          <Preview f={form} />
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold mb-3">Your pop-ups</h2>
        {initial.length === 0 ? (
          <p className="text-sm text-gray-500">None yet.</p>
        ) : (
          <div className="space-y-2">
            {initial.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-800 p-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {p.name || "(no name)"}{" "}
                    <span className={`ml-2 rounded px-2 py-0.5 text-xs ${p.active ? "bg-green-900 text-green-300" : "bg-gray-800 text-gray-400"}`}>
                      {p.active ? "LIVE" : "off"}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 truncate">
                    {p.price || p.body.slice(0, 50)} · {p.audience === "both" ? "trial + non-members" : p.audience === "trial" ? "trial only" : "non-members only"} · {p.frequency.replace("_", " ")}
                    {p.endsAt ? ` · ends ${new Date(p.endsAt).toLocaleDateString()}` : ""}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0 text-sm">
                  <button onClick={() => toggle(p)} className="rounded border border-gray-700 px-3 py-1.5 text-gray-300">
                    {p.active ? "Turn off" : "Turn on"}
                  </button>
                  <button onClick={() => edit(p)} className="rounded border border-gray-700 px-3 py-1.5 text-gray-300">Edit</button>
                  <button onClick={() => remove(p)} className="rounded border border-red-900 px-3 py-1.5 text-red-400">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
