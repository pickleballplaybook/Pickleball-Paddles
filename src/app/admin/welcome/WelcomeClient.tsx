"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ModeStatus = {
  mode: string;
  label: string;
  configured: boolean;
  sessionLabel: string;
  copiedFrom: string;
  drillNames: string[];
};

function ModeCard({ m }: { m: ModeStatus }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/welcome", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: m.mode, fromDate: date }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ ok: false, text: body.error ?? `Error ${res.status}` });
      else {
        setMsg({ ok: true, text: "Saved. New accounts with this equipment now get this welcome session." });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Remove the ${m.label} welcome session? New ${m.label} accounts will skip it.`)) return;
    setBusy(true);
    try {
      await fetch(`/api/admin/welcome?mode=${m.mode}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl p-5 bg-gray-900 border border-gray-800 mb-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-bold">{m.label}</h2>
        <a
          href={`/admin/drills/sessions?mode=${m.mode}&edit=welcome`}
          className="ml-auto mr-3 rounded-lg px-4 py-1.5 text-sm font-bold"
          style={{ background: "#E6FF03", color: "#000" }}
        >
          Edit
        </a>
        <span
          className="text-xs font-bold px-2 py-1 rounded-full"
          style={{
            background: m.configured ? "rgba(34,197,94,0.15)" : "rgba(148,163,184,0.15)",
            color: m.configured ? "#22c55e" : "#94a3b8",
          }}
        >
          {m.configured ? "ACTIVE" : "NOT SET UP (skipped)"}
        </span>
      </div>
      {m.configured && (
        <div className="text-sm text-gray-300 mb-3">
          <p className="mb-1">
            <b>{m.sessionLabel || "Untitled session"}</b>
            {m.copiedFrom ? <span className="text-gray-500"> · copied from {m.copiedFrom}</span> : null}
          </p>
          <ol className="list-decimal pl-5 text-gray-400">
            {m.drillNames.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ol>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          placeholder="Or copy from a date, e.g. 2026-12-31"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg bg-gray-950 border border-gray-700 px-3 py-2 text-sm w-56"
        />
        <button
          onClick={save}
          disabled={busy || !date.trim()}
          className="rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50"
          style={{ background: "#E6FF03", color: "#000" }}
        >
          Copy this day
        </button>
        {m.configured && (
          <button onClick={remove} disabled={busy} className="rounded-lg px-3 py-2 text-sm text-red-400 border border-gray-700">
            Remove
          </button>
        )}
      </div>
      {msg && <p className={`text-sm mt-3 ${msg.ok ? "text-green-400" : "text-red-400"}`}>{msg.text}</p>}
    </div>
  );
}

export function WelcomeClient({ modes }: { modes: ModeStatus[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[]>([]);

  const createStarters = async () => {
    setBusy(true);
    setLines([]);
    try {
      const res = await fetch("/api/admin/welcome", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ starter: true }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setLines([body.error ?? `Error ${res.status}`]);
      else {
        setLines((body.results as { mode: string; result: string }[]).map((r) => `${r.mode}: ${r.result}`));
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-5">
        <button
          onClick={createStarters}
          disabled={busy}
          className="rounded-lg px-5 py-3 text-sm font-bold disabled:opacity-50"
          style={{ background: "#E6FF03", color: "#000" }}
        >
          {busy ? "Creating…" : "Create starter sessions"}
        </button>
        {lines.map((l) => (
          <p key={l} className="text-sm text-gray-300 mt-2">{l}</p>
        ))}
      </div>
      {modes.map((m) => (
        <ModeCard key={m.mode} m={m} />
      ))}
    </div>
  );
}
