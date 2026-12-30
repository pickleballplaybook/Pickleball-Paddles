"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type Ticket = {
  id: string;
  name: string;
  email: string;
  category: string;
  status: string;
  updatedAt: string | null;
  messages: { role: "user" | "ai" | "team"; text: string; at: string }[];
};

const LABEL: Record<string, string> = {
  needs_human: "Needs you",
  open: "Open",
  ai_answered: "AI answered",
  resolved: "Resolved",
};

export function SupportClient({ initial }: { initial: Ticket[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"needs_human" | "all">("needs_human");
  const [openId, setOpenId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const list = initial.filter((t) => (filter === "all" ? true : t.status === "needs_human" || t.status === "open"));

  async function act(id: string, body: { reply?: string; resolve?: boolean }) {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...body }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Failed");
      setReply("");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex gap-2">
        {(["needs_human", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              filter === f ? "bg-[#defa32] text-black" : "bg-white/10 text-white"
            }`}
          >
            {f === "all" ? "All tickets" : "Needs you"}
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="text-gray-400">Nothing here.</p>}
      <div className="space-y-3">
        {list.map((t) => (
          <div key={t.id} className="rounded-2xl border border-white/10 bg-white/5">
            <button className="flex w-full items-center justify-between px-5 py-4 text-left" onClick={() => setOpenId(openId === t.id ? null : t.id)}>
              <div>
                <div className="font-semibold">
                  {t.name || "Customer"} <span className="font-normal text-gray-400">· {t.email}</span>
                </div>
                <div className="mt-0.5 text-xs text-gray-400">
                  {t.category} · {t.updatedAt ? new Date(t.updatedAt).toLocaleString() : ""}
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  t.status === "needs_human" ? "bg-[#defa32] text-black" : "bg-white/10 text-gray-300"
                }`}
              >
                {LABEL[t.status] ?? t.status}
              </span>
            </button>
            {openId === t.id && (
              <div className="border-t border-white/10 px-5 py-4">
                <div className="space-y-2">
                  {t.messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === "user" ? "justify-start" : "justify-end"}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                          m.role === "user" ? "bg-white/10" : m.role === "team" ? "bg-[#defa32] text-black" : "bg-blue-500/20"
                        }`}
                      >
                        <div className="mb-0.5 text-[10px] uppercase tracking-wide opacity-60">
                          {m.role === "user" ? "Customer" : m.role === "team" ? "You" : "AI"}
                        </div>
                        {m.text}
                      </div>
                    </div>
                  ))}
                </div>
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply. It shows up in the customer's Drill Support chat."
                  className="mt-4 w-full rounded-xl border border-white/10 bg-black/40 p-3 text-sm"
                  rows={3}
                />
                {err && <p className="mt-1 text-sm text-red-400">{err}</p>}
                <div className="mt-2 flex gap-2">
                  <button
                    disabled={busy || !reply.trim()}
                    onClick={() => act(t.id, { reply })}
                    className="rounded-full bg-[#defa32] px-5 py-2 text-sm font-bold text-black disabled:opacity-40"
                  >
                    Send reply
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => act(t.id, { resolve: true })}
                    className="rounded-full bg-white/10 px-5 py-2 text-sm font-semibold"
                  >
                    Mark resolved
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
