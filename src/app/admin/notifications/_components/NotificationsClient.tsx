"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type LogRow = {
  id: string;
  title: string;
  body: string;
  url: string;
  mode: string;
  targeted: number;
  sent: number;
  failed: number;
  at: string | null;
};

const input =
  "w-full rounded-lg bg-gray-900 border border-gray-800 px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-accent-500";

export function NotificationsClient({ log }: { log: LogRow[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("https://pickleball-playbook.web.app/new-year");
  const [testEmail, setTestEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async (mode: "test" | "all") => {
    setMsg(null);
    if (mode === "all") {
      const ok = window.confirm(
        `Send "${title}" to everyone in a free trial or past it who has notifications on?\n\nPaying members are skipped. This can't be undone.`
      );
      if (!ok) return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, url, mode, testEmail, confirm: mode === "all" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Failed." });
      } else {
        setMsg({
          ok: true,
          text: `Sent to ${data.sent} of ${data.targeted} device${data.targeted === 1 ? "" : "s"}${
            data.failed ? ` (${data.failed} failed — usually phones that uninstalled the app)` : ""
          }.`,
        });
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "Network error." });
    } finally {
      setBusy(false);
    }
  };

  const ready = title.trim() && body.trim();

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-5 space-y-4">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Title</label>
          <input className={input} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)}
            placeholder="Your New Year offer is here 🏷️" />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Message</label>
          <textarea className={input} rows={3} value={body} maxLength={240} onChange={(e) => setBody(e.target.value)}
            placeholder="Save 67% — a full year of coach-led pickleball training for $99. Ends Jan 31." />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">
            Link opened when tapped: a pickleball-playbook.web.app / pballdrills.app link, or an in-app screen like /community or /drills (blank = just opens the app)
          </label>
          <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} />
        </div>

        {/* Phone-style preview */}
        <div className="rounded-2xl bg-gray-800/70 p-3 flex gap-3 items-start max-w-md">
          <div className="h-10 w-10 shrink-0 rounded-lg bg-[#E6FF03]" />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{title || "Title"}</div>
            <div className="text-sm text-gray-300 line-clamp-3">{body || "Message"}</div>
          </div>
        </div>

        <div className="border-t border-gray-800 pt-4 space-y-3">
          <div className="flex flex-wrap gap-2 items-center">
            <input className={`${input} max-w-xs`} value={testEmail} onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Your app account email" />
            <button disabled={busy || !ready || !testEmail.trim()} onClick={() => send("test")}
              className="rounded-lg border border-accent-500 text-accent-500 px-4 py-2 text-sm font-medium disabled:opacity-40">
              Send test to this account
            </button>
          </div>
          <button disabled={busy || !ready} onClick={() => send("all")}
            className="rounded-lg bg-accent-500 text-black px-5 py-2.5 text-sm font-bold disabled:opacity-40">
            Send to trial + non-members
          </button>
        </div>
        {msg && <p className={`text-sm ${msg.ok ? "text-green-400" : "text-red-400"}`}>{msg.text}</p>}
      </div>

      <div>
        <h2 className="text-lg font-semibold mb-3">Recent sends</h2>
        {log.length === 0 ? (
          <p className="text-sm text-gray-500">Nothing sent from here yet.</p>
        ) : (
          <div className="space-y-2">
            {log.map((r) => (
              <div key={r.id} className="rounded-lg border border-gray-800 p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{r.title}</span>
                  <span className="text-gray-500 shrink-0">
                    {r.at ? new Date(r.at).toLocaleString() : ""}
                  </span>
                </div>
                <div className="text-gray-400">{r.body}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {r.mode === "all" ? "Trial + non-members" : "Test"} · delivered {r.sent}/{r.targeted}
                  {r.url ? ` · ${r.url}` : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
