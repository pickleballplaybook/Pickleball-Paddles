"use client";

import { useEffect, useState, useCallback } from "react";

type Pattern = "A" | "B" | "C";
type Slot = "warmup" | "hand_eye" | "cooperative" | "cooperative_competitive" | "competitive";

interface SessionItem {
  slot: Slot | "video" | "custom";
  drill_id?: string;
  name: string;
  category?: string;
  drill_style?: string;
  image?: string;
  video_url?: string;
  item_type?: "drill" | "video";
}

interface DrillSession {
  id: string;
  date: string;
  label?: string;
  pattern: Pattern | null;
  drills: SessionItem[];
  rest?: boolean;
  image_url?: string;
  created_at: string;
  updated_at?: string;
  generated_by?: string;
}

interface DrillOption {
  id: string;
  name: string;
  category: string;
  drill_style?: string;
  drill_types?: string[];
  image?: string;
}

const PATTERN_SLOTS: Record<Pattern, Slot[]> = {
  A: ["warmup", "hand_eye", "cooperative", "cooperative_competitive", "competitive"],
  B: ["warmup", "hand_eye", "cooperative", "competitive"],
  C: ["warmup", "hand_eye", "cooperative_competitive", "competitive"],
};

const PATTERN_LABEL: Record<Pattern, string> = {
  A: "Coop → CC → Comp",
  B: "Coop → Comp",
  C: "CC → Comp",
};

const PATTERN_GRADIENT: Record<Pattern, string> = {
  A: "from-emerald-900/80 to-gray-900",
  B: "from-blue-900/80 to-gray-900",
  C: "from-purple-900/80 to-gray-900",
};

const PATTERN_BADGE: Record<Pattern, string> = {
  A: "bg-emerald-900/70 text-emerald-300 border-emerald-700/50",
  B: "bg-blue-900/70 text-blue-300 border-blue-700/50",
  C: "bg-purple-900/70 text-purple-300 border-purple-700/50",
};

const SLOT_META: Record<string, { label: string; color: string; dot: string }> = {
  warmup:                  { label: "Warm Up",          color: "text-orange-300",  dot: "bg-orange-400" },
  hand_eye:                { label: "Hand Eye",          color: "text-purple-300",  dot: "bg-purple-400" },
  cooperative:             { label: "Cooperative",       color: "text-green-300",   dot: "bg-green-400" },
  cooperative_competitive: { label: "Coop. Comp",        color: "text-yellow-300",  dot: "bg-yellow-400" },
  competitive:             { label: "Competitive",       color: "text-red-300",     dot: "bg-red-400" },
  video:                   { label: "Video",             color: "text-blue-300",    dot: "bg-blue-400" },
  custom:                  { label: "Custom",            color: "text-gray-300",    dot: "bg-gray-400" },
};

function mondayOf(d: Date): Date {
  const dow = d.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff));
}

// Compress/resize image client-side before upload to stay under Vercel's 4.5 MB
// request body limit. Output is always JPEG ≤ 1500px on the longest edge.
// Compresses an image to JPEG, iteratively reducing quality until under 3.5 MB
// (safely below Vercel's 4.5 MB request-body limit).
function compressImageForUpload(file: File, maxDim = 1200): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width: w, height: h } = img;
      if (w > maxDim || h > maxDim) {
        const scale = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
      const MAX_BYTES = 3.5 * 1024 * 1024;
      const tryQuality = (q: number) => {
        canvas.toBlob((blob) => {
          if (!blob) { reject(new Error("Canvas toBlob returned null")); return; }
          if (blob.size <= MAX_BYTES || q <= 0.35) { resolve(blob); return; }
          tryQuality(Math.round((q - 0.1) * 100) / 100);
        }, "image/jpeg", q);
      };
      tryQuality(0.78);
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Image load failed")); };
    img.src = objectUrl;
  });
}

function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86_400_000);
}

function formatWeekRange(monday: Date): string {
  const sunday = addDays(monday, 6);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", timeZone: "UTC" };
  return `${monday.toLocaleDateString("en-US", opts)} – ${sunday.toLocaleDateString("en-US", { ...opts, year: "numeric" })}`;
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ── Main component ──────────────────────────────────────────────────
type SessionMode = "partner" | "machine" | "wall";

export default function SessionsClient() {
  const [weekStart, setWeekStart] = useState<Date>(() => mondayOf(new Date()));
  const [sessions, setSessions] = useState<DrillSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [mode, setMode] = useState<SessionMode>("partner");
  // Set by /admin/welcome links (?mode=wall&edit=welcome): open that welcome session's
  // editor once its data has loaded.
  const [pendingWelcomeEdit, setPendingWelcomeEdit] = useState(false);
  const [loadedMode, setLoadedMode] = useState<SessionMode | null>(null);
  const [showRegenPanel, setShowRegenPanel] = useState(false);
  const [regenModes, setRegenModes] = useState<Set<SessionMode>>(
    new Set(["partner", "machine", "wall"] as SessionMode[])
  );
  const [regenDayScope, setRegenDayScope] = useState<"all" | "specific">("all");
  const [regenDays, setRegenDays] = useState<Set<string>>(new Set<string>());

  const fetchSessions = useCallback(async (monday: Date, m: SessionMode) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/sessions?from=${dateStr(monday)}&days=7&mode=${m}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Load failed");
      // The welcome session (unlocks a new member's free week) is its own document,
      // not tied to a date, so it is loaded separately and shown above the week.
      let welcome: DrillSession | null = null;
      try {
        const wr = await fetch(`/api/admin/sessions/welcome?mode=${m}`);
        if (wr.ok) welcome = { ...(await wr.json()), date: "welcome" } as DrillSession;
      } catch {}
      setSessions([...(json.sessions ?? []), ...(welcome ? [welcome] : [])]);
      setLoadedMode(m);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSessions(weekStart, mode); }, [weekStart, mode, fetchSessions]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get("mode");
    if (q.get("edit") === "welcome" && (m === "partner" || m === "wall" || m === "machine")) {
      setMode(m);
      setPendingWelcomeEdit(true);
    }
  }, []);

  useEffect(() => {
    if (pendingWelcomeEdit && !loading && loadedMode === mode) {
      setPendingWelcomeEdit(false);
      setEditingDate("welcome");
    }
  }, [pendingWelcomeEdit, loading, loadedMode, mode]);

  async function handleGenerate() {
    if (sessions.length > 0) {
      const ok = window.confirm(`Regenerate all 3 modes (Partner, Machine, Wall) for this week?`);
      if (!ok) return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week_start: dateStr(weekStart), mode: "all" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Generate failed");
      await fetchSessions(weekStart, mode);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleSelectiveRegen() {
    if (regenModes.size === 0) return;
    if (regenDayScope === "specific" && regenDays.size === 0) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week_start: dateStr(weekStart),
          modes: Array.from(regenModes),
          ...(regenDayScope === "specific" ? { dates: Array.from(regenDays) } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Generate failed");
      setShowRegenPanel(false);
      await fetchSessions(weekStart, mode);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  }

  const sessionMap: Record<string, DrillSession> = {};
  for (const s of sessions) sessionMap[s.date] = s;
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  if (editingDate) {
    const session = sessionMap[editingDate];
    return (
      <SessionEditor
        date={editingDate}
        session={session ?? null}
        mode={mode}
        onSave={async (updated) => {
          setSessions((prev) => {
            const idx = prev.findIndex((s) => s.date === editingDate);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = updated;
              return next;
            }
            return [...prev, updated];
          });
          setEditingDate(null);
        }}
        onCancel={() => setEditingDate(null)}
      />
    );
  }

  return (
    <div>
      {/* Mode selector — 4 workout types, each gets its own Firestore collection */}
      <div className="flex items-center gap-2 mb-5 flex-wrap">
        <span className="text-xs text-gray-500 font-medium mr-1">Mode:</span>
        {([
          { id: "partner", label: "👥 Partner",     hint: "Cooperative & competitive drills" },
          { id: "machine", label: "🤖 Machine",      hint: "Ball Machine only" },
          { id: "wall",    label: "🧱 Wall",          hint: "Wall only" },
        ] as { id: SessionMode; label: string; hint: string }[]).map(({ id, label, hint }) => (
          <button
            key={id}
            onClick={() => setMode(id)}
            title={hint}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition ${
              mode === id
                ? "bg-accent-500 text-black border-accent-500"
                : "bg-transparent text-gray-400 border-gray-700 hover:text-white hover:border-gray-500"
            }`}
          >
            {label}
          </button>
        ))}
        <span className="text-xs text-gray-600 ml-2">
          {mode === "partner" ? "Cooperative & competitive drills"
            : mode === "machine" ? "Ball Machine drills only"
            : "Wall drills only"}
        </span>
      </div>

      {/* Week navigator */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <button
          onClick={() => setWeekStart(addDays(weekStart, -7))}
          className="text-sm text-gray-400 hover:text-white px-3 py-1.5 rounded-lg border border-gray-700 hover:border-gray-500 transition"
        >
          ← Prev
        </button>
        <span className="text-sm font-semibold text-white">{formatWeekRange(weekStart)}</span>
        <button
          onClick={() => setWeekStart(addDays(weekStart, 7))}
          className="text-sm text-gray-400 hover:text-white px-3 py-1.5 rounded-lg border border-gray-700 hover:border-gray-500 transition"
        >
          Next →
        </button>
        <button
          onClick={() => setWeekStart(mondayOf(new Date()))}
          className="text-xs text-gray-500 hover:text-gray-300 underline"
        >
          Today
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setShowRegenPanel((v) => !v)}
            disabled={generating || loading}
            className="bg-accent-500 hover:opacity-90 disabled:opacity-50 text-black font-semibold px-4 py-2 rounded-lg text-sm transition"
          >
            {generating ? "Regenerating…" : sessions.length > 0 ? "Regenerate ▾" : "Generate Week ▾"}
          </button>
        </div>
      </div>

      {/* Selective regeneration panel */}
      {showRegenPanel && (
        <div className="mb-5 border border-gray-700 rounded-xl bg-gray-900/60 p-4">
          <p className="text-sm font-semibold text-white mb-4">Selective Regenerate</p>

          {/* Modes */}
          <div className="mb-4">
            <p className="text-xs text-gray-500 mb-2 font-medium">Modes to regenerate:</p>
            <div className="flex gap-5 flex-wrap">
              {(["partner", "machine", "wall"] as SessionMode[]).map((m) => (
                <label key={m} className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={regenModes.has(m)}
                    onChange={(e) => {
                      const next = new Set(regenModes);
                      if (e.target.checked) next.add(m); else next.delete(m);
                      setRegenModes(next);
                    }}
                    className="accent-lime-400 w-4 h-4"
                  />
                  {m === "partner" ? "👥 Partner" : m === "machine" ? "🤖 Machine" : "🧱 Wall"}
                </label>
              ))}
            </div>
          </div>

          {/* Day scope */}
          <div className="mb-4">
            <p className="text-xs text-gray-500 mb-2 font-medium">Days to regenerate:</p>
            <div className="flex gap-2 mb-3">
              {(["all", "specific"] as const).map((scope) => (
                <button
                  key={scope}
                  onClick={() => setRegenDayScope(scope)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                    regenDayScope === scope
                      ? "bg-accent-500 text-black border-accent-500"
                      : "bg-transparent text-gray-400 border-gray-700 hover:text-white hover:border-gray-500"
                  }`}
                >
                  {scope === "all" ? "Full Week (all 7)" : "Specific Days"}
                </button>
              ))}
            </div>
            {regenDayScope === "specific" && (
              <div className="flex flex-wrap gap-3">
                {weekDays.map((day, idx) => {
                  const ds = dateStr(day);
                  const checked = regenDays.has(ds);
                  return (
                    <label key={ds} className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = new Set(regenDays);
                          if (e.target.checked) next.add(ds); else next.delete(ds);
                          setRegenDays(next);
                        }}
                        className="accent-lime-400 w-3.5 h-3.5"
                      />
                      <span className={checked ? "text-white font-medium" : "text-gray-500"}>
                        {DAY_NAMES[idx]}{" "}
                        {day.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Action row */}
          <div className="flex items-center gap-3 pt-3 border-t border-gray-800">
            <button
              onClick={handleSelectiveRegen}
              disabled={generating || regenModes.size === 0 || (regenDayScope === "specific" && regenDays.size === 0)}
              className="bg-accent-500 hover:opacity-90 disabled:opacity-50 text-black font-semibold px-5 py-2 rounded-lg text-sm transition"
            >
              {generating
                ? "Regenerating…"
                : `Regenerate ${regenModes.size === 3 ? "All 3 Modes" : Array.from(regenModes).map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join(" + ")}${regenDayScope === "specific" && regenDays.size > 0 ? ` · ${regenDays.size} day${regenDays.size !== 1 ? "s" : ""}` : ""}`
              }
            </button>
            <button
              onClick={() => setShowRegenPanel(false)}
              className="text-sm text-gray-400 hover:text-white transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-5 p-3 rounded-xl border border-red-700 bg-red-900/40 text-sm text-red-200">{error}</div>
      )}

      {loading ? (
        <div className="text-sm text-gray-500 py-16 text-center">Loading…</div>
      ) : (
        <>
        <div className="mb-6 max-w-xs">
          <p className="text-xs text-gray-500 mb-2 font-medium">
            Welcome session — the first session every new member must finish to unlock their 7-day free trial
            ({mode === "partner" ? "Partner" : mode === "wall" ? "Wall" : "Ball Machine"} version)
          </p>
          <DayCard
            key="welcome"
            dayName="WELCOME"
            dateLabel="Unlocks free week"
            dateStr="welcome"
            session={sessionMap["welcome"] ?? null}
            mode={mode}
            onEdit={() => setEditingDate("welcome")}
            onQuickSave={(updated) => {
              setSessions((prev) => {
                const i = prev.findIndex((s) => s.date === "welcome");
                if (i >= 0) {
                  const next = [...prev];
                  next[i] = { ...updated, date: "welcome" };
                  return next;
                }
                return [...prev, { ...updated, date: "welcome" }];
              });
            }}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {weekDays.map((day, idx) => {
            const ds = dateStr(day);
            const session = sessionMap[ds] ?? null;
            return (
              <DayCard
                key={ds}
                dayName={DAY_NAMES[idx]}
                dateLabel={day.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                dateStr={ds}
                session={session}
                mode={mode}
                onEdit={() => setEditingDate(ds)}
                onQuickSave={(updated) => {
                  setSessions((prev) => {
                    const i = prev.findIndex((s) => s.date === updated.date);
                    if (i >= 0) {
                      const next = [...prev];
                      next[i] = updated;
                      return next;
                    }
                    return [...prev, updated];
                  });
                }}
              />
            );
          })}
        </div>
        </>
      )}

      {!loading && sessions.length === 0 && (
        <p className="mt-4 text-xs text-gray-600 text-center">
          No sessions yet — click <strong className="text-gray-400">Generate Week</strong> to auto-create this week's sessions.
        </p>
      )}
    </div>
  );
}

// ── Day card ────────────────────────────────────────────────────────
function DayCard({
  dayName, dateLabel, dateStr, session, mode, onEdit, onQuickSave,
}: {
  dayName: string;
  dateLabel: string;
  dateStr: string;
  session: DrillSession | null;
  mode: SessionMode;
  onEdit: () => void;
  onQuickSave: (updated: DrillSession) => void;
}) {
  const [editingLabel, setEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [saving, setSaving] = useState(false);

  const pattern = session?.pattern ?? null;
  const isRest = session?.rest === true;
  const imageUrl = session?.image_url ?? null;
  const gradient = pattern ? PATTERN_GRADIENT[pattern] : isRest ? "from-gray-800/30 to-gray-900" : "from-gray-800/60 to-gray-900";

  async function quickSave(patch: Partial<DrillSession>) {
    if (!session) return;
    setSaving(true);
    try {
      const updated: DrillSession = { ...session, ...patch };
      const hasVideo = updated.drills.some((d) => d.slot === "video" || d.item_type === "video");
      const res = await fetch(`/api/admin/sessions/${dateStr}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...updated, mode, propagate_video: dateStr !== "welcome" && hasVideo }),
      });
      if (!res.ok) throw new Error("Save failed");
      onQuickSave(updated);
    } catch {
      // fall through — full editor still available
    } finally {
      setSaving(false);
    }
  }

  function commitLabel() {
    setEditingLabel(false);
    const trimmed = labelDraft.trim();
    if (session && trimmed !== (session.label ?? "")) {
      quickSave({ label: trimmed || undefined });
    }
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    if (!session) return;

    // Image file → upload and set as card image
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setSaving(true);
      try {
        const compressed = await compressImageForUpload(file);
        const fd = new FormData();
        fd.append("file", compressed, "image.jpg");
        const uploadRes = await fetch("/api/admin/upload-image", { method: "POST", body: fd });
        if (!uploadRes.ok) throw new Error("Upload failed");
        const uploadJson = await uploadRes.json();
        if (!uploadJson.url) throw new Error(uploadJson.error ?? "No URL returned");
        const updated: DrillSession = { ...session, image_url: uploadJson.url };
        const saveRes = await fetch(`/api/admin/sessions/${dateStr}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...updated, mode, propagate_video: false }),
        });
        if (!saveRes.ok) throw new Error("Save failed");
        onQuickSave(updated);
      } catch {
        // silent
      } finally {
        setSaving(false);
      }
      return;
    }

    // URL text → add as intro video slot (prepended, replacing any existing video slot)
    const text = (e.dataTransfer.getData("text/plain") || e.dataTransfer.getData("text/uri-list")).trim();
    if (text.startsWith("http://") || text.startsWith("https://")) {
      const videoItem: SessionItem = {
        slot: "video",
        name: "Intro Video",
        video_url: text,
        item_type: "video",
      };
      const updatedDrills = [videoItem, ...session.drills.filter((d) => d.slot !== "video")];
      await quickSave({ drills: updatedDrills });
    }
  }

  return (
    <div
      className={`group relative rounded-2xl overflow-hidden bg-gray-900 border transition-all flex flex-col ${
        isDragOver ? "border-accent-500 ring-2 ring-accent-500/30" : "border-gray-800 hover:border-gray-600"
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Saving overlay */}
      {saving && (
        <div className="absolute inset-0 z-20 bg-black/40 flex items-center justify-center rounded-2xl pointer-events-none">
          <span className="text-xs text-white/90 font-semibold bg-black/60 px-3 py-1.5 rounded-full">Saving…</span>
        </div>
      )}

      {/* Drag-over overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/50 rounded-2xl pointer-events-none">
          <span className="text-2xl mb-1">🎬</span>
          <p className="text-xs font-semibold text-accent-500">Drop video URL or image</p>
        </div>
      )}

      {/* Header */}
      <div className={`h-32 relative ${imageUrl ? "" : `bg-gradient-to-b ${gradient}`}`}>
        {imageUrl && (
          <img src={imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover object-top" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
          <div>
            <p className="text-xs text-white/60 font-medium leading-none mb-0.5">{dayName}</p>
            <h3 className="font-bold text-white text-lg leading-none drop-shadow">{dateLabel}</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {imageUrl && <span className="text-xs bg-black/50 text-white/70 px-1.5 py-0.5 rounded-full">🖼</span>}
            {pattern && (
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${PATTERN_BADGE[pattern]}`}>
                {pattern}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Drills list */}
      <div className="px-4 py-3 flex-1">
        {isRest ? (
          <div className="flex flex-col items-center justify-center py-4 gap-1">
            <span className="text-2xl">😴</span>
            <p className="text-xs text-gray-500 font-medium">Rest &amp; Recover</p>
          </div>
        ) : session ? (
          <div className="space-y-1.5">
            {/* Inline-editable label */}
            {editingLabel ? (
              <input
                autoFocus
                type="text"
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                onBlur={commitLabel}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitLabel();
                  if (e.key === "Escape") setEditingLabel(false);
                }}
                placeholder="Session name…"
                className="w-full bg-gray-800 border border-accent-500 rounded px-2 py-0.5 text-xs text-accent-500 font-medium focus:outline-none mb-2"
              />
            ) : (
              <p
                onClick={() => { setLabelDraft(session.label ?? ""); setEditingLabel(true); }}
                title="Click to edit session name"
                className={`text-xs font-medium truncate mb-2 cursor-text transition-opacity hover:opacity-70 ${
                  session.label ? "text-accent-500" : "text-gray-600 italic"
                }`}
              >
                {session.label || "Add session name…"}
              </p>
            )}
            {session.drills.slice(0, 5).map((item, i) => {
              const slotKey = item.slot ?? "custom";
              const meta = SLOT_META[slotKey] ?? SLOT_META.custom;
              return (
                <div key={i} className="flex items-center gap-2 min-w-0">
                  <span className={`inline-block h-1.5 w-1.5 rounded-full flex-shrink-0 ${meta.dot}`} />
                  <span className="text-xs text-gray-300 truncate leading-snug">
                    {item.name || <span className="text-gray-600 italic">Unset</span>}
                  </span>
                </div>
              );
            })}
            {session.drills.length > 5 && (
              <p className="text-xs text-gray-600 pl-3.5">+{session.drills.length - 5} more</p>
            )}
          </div>
        ) : (
          <p className="text-xs text-gray-600 italic">No session yet</p>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 pb-3 pt-2 border-t border-gray-800 flex items-center justify-between">
        <span className="text-xs text-gray-600">
          {isRest ? "Rest Day" : session && pattern
            ? `${session.drills.length} drill${session.drills.length === 1 ? "" : "s"} · ${PATTERN_LABEL[pattern]}`
            : ""}
        </span>
        {!isRest && (
          <button
            onClick={onEdit}
            className={
              session
                ? "text-xs text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 px-3 py-1 rounded-lg transition"
                : "text-xs text-accent-500 hover:opacity-80 border border-accent-500/40 hover:border-accent-500 px-3 py-1 rounded-lg transition"
            }
          >
            {session ? "Edit" : "+ Create"}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Session editor ──────────────────────────────────────────────────
function SessionEditor({ date, session, mode, onSave, onCancel }: {
  date: string;
  session: DrillSession | null;
  mode: SessionMode;
  onSave: (updated: DrillSession) => void;
  onCancel: () => void;
}) {
  const defaultPattern: Pattern = "A";
  const [label, setLabel] = useState(session?.label ?? "");
  const [imageUrl, setImageUrl] = useState(session?.image_url ?? "");
  const [imageUploading, setImageUploading] = useState(false);
  const [pattern, setPattern] = useState<Pattern>(session?.pattern ?? defaultPattern);

  const [items, setItems] = useState<SessionItem[]>(session?.drills ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoScope, setVideoScope] = useState<"all" | "current">("all");
  const [drillOptions, setDrillOptions] = useState<DrillOption[]>([]);
  const [drillsLoading, setDrillsLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/drills")
      .then((r) => r.json())
      .then((j) => {
        setDrillOptions(
          (j.drills ?? []).map((d: any) => ({
            id: d.id,
            name: d.name,
            category: d.category ?? d.subLevel ?? "",
            drill_style: d.drillStyle ?? d.drill_style ?? "",
            drill_types: Array.isArray(d.drill_types) ? d.drill_types : [],
            image: d.image ?? "",
          }))
        );
      })
      .catch(() => {})
      .finally(() => setDrillsLoading(false));
  }, []);

  function addDrillSlot(slotType: Slot) {
    setItems((prev) => {
      const next = [...prev];
      if (slotType === "warmup") {
        // After all video items
        let insertAt = 0;
        for (let i = 0; i < next.length; i++) {
          if (next[i].slot === "video") insertAt = i + 1;
        }
        next.splice(insertAt, 0, { slot: slotType, name: "", item_type: "drill" });
      } else if (slotType === "hand_eye") {
        // After all video + warmup items
        let insertAt = 0;
        for (let i = 0; i < next.length; i++) {
          if (next[i].slot === "video" || next[i].slot === "warmup") insertAt = i + 1;
        }
        next.splice(insertAt, 0, { slot: slotType, name: "", item_type: "drill" });
      } else {
        next.push({ slot: slotType, name: "", item_type: "drill" });
      }
      return next;
    });
  }

  function addVideoSlot() {
    // Videos always go to index 0
    setItems((prev) => [{ slot: "video", name: "", video_url: "", item_type: "video" }, ...prev]);
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function moveItem(idx: number, dir: -1 | 1) {
    setItems((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function updateItem(idx: number, patch: Partial<SessionItem>) {
    setItems((prev) => prev.map((item, i) => i === idx ? { ...item, ...patch } : item));
  }

  function pickDrill(idx: number, drillId: string) {
    const drill = drillOptions.find((d) => d.id === drillId);
    if (!drill) return;
    updateItem(idx, {
      drill_id: drill.id,
      name: drill.name,
      category: drill.category,
      drill_style: drill.drill_style,
      image: drill.image,
    });
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const hasVideo = items.some((i) => i.item_type === "video" || i.slot === "video");
      const payload: DrillSession & { mode: string; propagate_video: boolean } = {
        id: date,
        date,
        label: label.trim() || undefined,
        image_url: imageUrl.trim() || undefined,
        pattern,
        drills: items,
        created_at: session?.created_at ?? new Date().toISOString(),
        generated_by: session?.generated_by ?? "admin",
        mode,
        // The welcome session is separate per equipment type: never copy its video elsewhere.
        propagate_video: date !== "welcome" && hasVideo && videoScope === "all",
      };
      const res = await fetch(`/api/admin/sessions/${date}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Save failed");
      onSave(payload);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const slotOptions: { value: Slot; label: string }[] = [
    { value: "warmup", label: "Warm Up" },
    { value: "hand_eye", label: "Hand Eye" },
    { value: "cooperative", label: "Cooperative" },
    { value: "cooperative_competitive", label: "Coop. Competitive" },
    { value: "competitive", label: "Competitive" },
  ];

  const dayName = date === "welcome"
    ? "Welcome session (unlocks the free week)"
    : new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
        weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
      });

  return (
    <div>
      <div className="mb-6 flex items-center gap-4">
        <button
          onClick={onCancel}
          className="text-xs text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 px-3 py-1.5 rounded-lg transition"
        >
          ← Back to week
        </button>
        <div>
          <h2 className="text-lg font-bold text-white">{dayName}</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {date === "welcome" ? "Every new member does this session first" : `Edit session for ${date}`}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl border border-red-700 bg-red-900/40 text-sm text-red-200">{error}</div>
      )}

      <div className="space-y-5 max-w-2xl">
        {/* Session label */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Session Name <span className="text-gray-600 font-normal">(optional)</span></label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Week 1 · Reset Focus"
            className="w-full bg-gray-900 border border-gray-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-accent-500 transition"
          />
        </div>

        {/* Card image — drag & drop upload */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Card Image <span className="text-gray-600 font-normal">(optional — drag & drop or click)</span></label>
          {imageUrl.trim() ? (
            <div className="relative rounded-xl overflow-hidden border border-gray-700" style={{ maxWidth: 220 }}>
              <img src={imageUrl.trim()} alt="preview" className="w-full object-cover" style={{ aspectRatio: "3/4", objectPosition: "top" }} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent pointer-events-none" />
              <button
                onClick={() => setImageUrl("")}
                className="absolute top-2 right-2 text-xs bg-black/70 hover:bg-black/90 text-white px-2.5 py-1 rounded-full transition"
              >
                ✕ Remove
              </button>
            </div>
          ) : (
            <label
              className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl cursor-pointer transition text-center px-4 py-8 ${
                imageUploading ? "border-accent-500/60 bg-accent-500/5" : "border-gray-700 hover:border-gray-500 bg-gray-900/40"
              }`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={async (e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (!file) return;
                setImageUploading(true);
                try {
                  const compressed = await compressImageForUpload(file);
                  const fd = new FormData();
                  fd.append("file", compressed, "image.jpg");
                  const res = await fetch("/api/admin/upload-image", { method: "POST", body: fd });
                  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
                  const json = await res.json();
                  if (json.url) setImageUrl(json.url);
                  else throw new Error(json.error ?? "No URL returned");
                } catch (err: any) {
                  setError(`Image upload failed: ${err.message}`);
                } finally { setImageUploading(false); }
              }}
            >
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setImageUploading(true);
                  try {
                    const compressed = await compressImageForUpload(file);
                    const fd = new FormData();
                    fd.append("file", compressed, "image.jpg");
                    const res = await fetch("/api/admin/upload-image", { method: "POST", body: fd });
                    if (!res.ok) throw new Error(`Upload failed (${res.status})`);
                    const json = await res.json();
                    if (json.url) setImageUrl(json.url);
                    else throw new Error(json.error ?? "No URL returned");
                  } catch (err: any) {
                    setError(`Image upload failed: ${err.message}`);
                  } finally { setImageUploading(false); }
                }}
              />
              {imageUploading ? (
                <span className="text-sm text-accent-500 font-medium">Uploading…</span>
              ) : (
                <>
                  <span className="text-2xl">🖼</span>
                  <span className="text-sm text-gray-400">Drop image here or <span className="text-accent-500 underline">browse</span></span>
                  <span className="text-xs text-gray-600">JPG, PNG, WEBP — becomes card background</span>
                </>
              )}
            </label>
          )}
        </div>

        {/* Pattern */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">Skill Pattern</label>
          <div className="flex gap-2">
            {(["A", "B", "C"] as Pattern[]).map((p) => (
              <button key={p} onClick={() => setPattern(p)}
                className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border transition ${
                  pattern === p
                    ? "bg-accent-500 text-black border-accent-500"
                    : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white hover:border-gray-500"
                }`}>
                <span className="font-bold">{p}</span>
                <span className="block text-xs mt-0.5 font-normal opacity-75">{PATTERN_LABEL[p]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Items list */}
        <div>
          <div className="text-sm font-medium text-gray-300 mb-3">
            Session Items <span className="text-gray-600 font-normal">(top = first played)</span>
          </div>
          {items.length === 0 && (
            <div className="text-xs text-gray-600 italic py-6 text-center border border-gray-800 rounded-xl bg-gray-900/30">
              No items yet — add drill slots below.
            </div>
          )}
          <div className="space-y-2">
            {items.map((item, idx) => {
              const slotKey = item.slot ?? "custom";
              const meta = SLOT_META[slotKey] ?? SLOT_META.custom;
              const isVideo = item.item_type === "video" || item.slot === "video";
              return (
                <div key={idx} className="rounded-xl border border-gray-800 bg-gray-900 p-3">
                  <div className="flex items-center gap-2 mb-2.5">
                    <span className={`text-xs font-semibold ${meta.color} flex items-center gap-1.5`}>
                      <span className={`inline-block h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </span>
                    <select
                      value={slotKey}
                      onChange={(e) => updateItem(idx, { slot: e.target.value as any })}
                      className="ml-auto bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none"
                    >
                      {slotOptions.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                      <option value="video">Video (free-form)</option>
                    </select>
                    <button onClick={() => moveItem(idx, -1)} className="text-gray-500 hover:text-white text-xs w-6 h-6 flex items-center justify-center rounded hover:bg-gray-700 transition">↑</button>
                    <button onClick={() => moveItem(idx, 1)} className="text-gray-500 hover:text-white text-xs w-6 h-6 flex items-center justify-center rounded hover:bg-gray-700 transition">↓</button>
                    <button onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-300 text-xs w-6 h-6 flex items-center justify-center rounded hover:bg-gray-700 transition">✕</button>
                  </div>

                  {isVideo ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateItem(idx, { name: e.target.value })}
                        placeholder="Video title (e.g. Week 1 Motivation)"
                        className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-500"
                      />
                      <input
                        type="url"
                        value={item.video_url ?? ""}
                        onChange={(e) => updateItem(idx, { video_url: e.target.value })}
                        placeholder="Video URL (Vimeo, Firebase Storage, etc.)"
                        className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-500"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <select
                        value={item.drill_id ?? ""}
                        onChange={(e) => pickDrill(idx, e.target.value)}
                        disabled={drillsLoading}
                        className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-accent-500"
                      >
                        <option value="">{drillsLoading ? "Loading drills…" : "— Pick a drill —"}</option>
                        {drillOptions
                          .filter((d) => {
                            const s = item.slot as Slot;
                            if (s === "warmup") return d.category === "Warm Up";
                            if (s === "hand_eye") return d.category === "Hand Eye";
                            if (s === "cooperative") return d.drill_style === "Cooperative";
                            if (s === "cooperative_competitive") return d.drill_style === "Cooperative Competitive";
                            if (s === "competitive") return d.drill_style === "Competitive";
                            return true;
                          })
                          .map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({d.category}{d.drill_types?.length ? ` · ${d.drill_types.join(", ")}` : ""})
                            </option>
                          ))}
                      </select>
                      {item.name && (
                        <div className="text-xs text-gray-500 px-1">
                          Selected: <span className="text-gray-300">{item.name}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Add buttons */}
        <div className="flex flex-wrap gap-2">
          <span className="text-xs text-gray-600 self-center">Add slot:</span>
          {slotOptions.map((o) => (
            <button key={o.value} onClick={() => addDrillSlot(o.value as Slot)}
              className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg border border-gray-700 transition">
              + {o.label}
            </button>
          ))}
          <button onClick={addVideoSlot}
            className="text-xs bg-blue-900/40 hover:bg-blue-900/60 text-blue-300 px-3 py-1.5 rounded-lg border border-blue-700/50 transition">
            + Video
          </button>
        </div>

        {/* Video scope toggle — only shown when session has a video item */}
        {items.some((i) => i.item_type === "video" || i.slot === "video") && (
          <div className="rounded-xl border border-blue-700/40 bg-blue-900/20 px-4 py-3">
            <p className="text-xs font-semibold text-blue-300 mb-2">📹 Intro video applies to:</p>
            <div className="flex gap-2">
              {(["all", "current"] as const).map((scope) => (
                <button
                  key={scope}
                  onClick={() => setVideoScope(scope)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    videoScope === scope
                      ? "bg-blue-600 text-white border-blue-500"
                      : "bg-transparent text-gray-400 border-gray-700 hover:text-white hover:border-gray-500"
                  }`}
                >
                  {scope === "all" ? "All 3 Modes (Partner, Machine, Wall)" : `This mode only (${mode})`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Save row */}
        <div className="flex items-center gap-3 pt-3 border-t border-gray-800">
          <button onClick={handleSave} disabled={saving}
            className="bg-accent-500 hover:opacity-90 disabled:opacity-50 text-black font-bold px-6 py-2.5 rounded-xl text-sm transition">
            {saving ? "Saving…" : "Save Session"}
          </button>
          <button onClick={onCancel} className="text-sm text-gray-400 hover:text-white transition">Cancel</button>
        </div>
      </div>
    </div>
  );
}
