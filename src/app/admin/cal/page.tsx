"use client";

import { useEffect, useState, useCallback } from "react";
import { AdminNav } from "../_components/AdminNav";
import { CAL_EPISODES, ACT_LABELS, type StoryEpisode } from "@/data/calStory";

// ── Types ─────────────────────────────────────────────────────────────────────

interface EpisodeRecord {
  status: "locked" | "active" | "complete";
  choice?: "A" | "B";
  choiceLabel?: string;
  votePercentage?: number;
  votePercentageA?: number;
  votePercentageB?: number;
  script?: string;
  scenes?: string[];
  videoPrompt?: string;
  caption?: string;
  pollQuestion?: string;
  appCta?: string;
  notes?: string;
  completedAt?: string;
  videoJobId?: string;
  videoStatusUrl?: string;
  videoStatus?: "pending" | "processing" | "completed" | "failed";
  videoUrl?: string;
}

interface SeriesState {
  currentDay: number;
  episodes: Record<number, EpisodeRecord>;
}

interface GenerateResponse {
  script: string;
  scenes: string[];
  videoPrompt: string;
  caption: string;
  pollQuestion: string;
  appCta: string;
  error?: string;
}

type OutputTab = "script" | "scenes" | "images" | "videoPrompt" | "caption" | "poll" | "appCta";

// ── Storage helpers ───────────────────────────────────────────────────────────

const LS_KEY = "cal-series-state";

function defaultState(): SeriesState {
  const episodes: Record<number, EpisodeRecord> = {};
  for (let d = 1; d <= 30; d++) {
    episodes[d] = { status: d === 1 ? "active" : "locked" };
  }
  return { currentDay: 1, episodes };
}

function loadState(): SeriesState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as SeriesState;
  } catch {}
  return defaultState();
}

function saveState(s: SeriesState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {}
}

// ── Copy button helper ────────────────────────────────────────────────────────

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback for older browsers
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button
      onClick={handleCopy}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
        copied
          ? "bg-accent-500 text-black"
          : "border border-gray-700 text-gray-300 hover:bg-gray-800"
      }`}
    >
      {copied ? "Copied!" : label}
    </button>
  );
}

// ── Status badge ──────────────────────────────────────────────────────────────

function statusClasses(status: EpisodeRecord["status"], selected: boolean): string {
  if (selected) {
    return "border-2 border-accent-500 bg-accent-500/10";
  }
  if (status === "complete") return "border border-green-500/40 bg-green-500/10 hover:border-green-400";
  if (status === "active") return "border border-accent-500/60 bg-accent-500/10 hover:border-accent-500";
  return "border border-gray-800 bg-gray-900/60 hover:border-gray-700 opacity-60";
}

function statusDot(status: EpisodeRecord["status"]): string {
  if (status === "complete") return "bg-green-500";
  if (status === "active") return "bg-accent-500 animate-pulse";
  return "bg-gray-700";
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function CalSeriesPage() {
  const [state, setState] = useState<SeriesState>(defaultState);
  const [hydrated, setHydrated] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const [outputTab, setOutputTab] = useState<OutputTab>("script");
  const [videoError, setVideoError] = useState("");
  const [voiceoverLoading, setVoiceoverLoading] = useState(false);
  const [voiceoverUrl, setVoiceoverUrl] = useState<string | null>(null);
  const [voiceoverError, setVoiceoverError] = useState("");
  const [sceneImages, setSceneImages] = useState<(string | null)[][] | null>(null);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [imagesError, setImagesError] = useState("");

  // Hydrate from localStorage after mount (avoids SSR mismatch)
  useEffect(() => {
    const loaded = loadState();
    setState(loaded);
    // Auto-select the current active day
    setSelectedDay(loaded.currentDay);
    setHydrated(true);
  }, []);

  const updateState = useCallback((updater: (s: SeriesState) => SeriesState) => {
    setState((prev) => {
      const next = updater(prev);
      saveState(next);
      return next;
    });
  }, []);

  // Extract polling deps before the effect so the deps array stays stable
  const pollingStatusUrl = state.episodes[selectedDay]?.videoStatusUrl;
  const pollingVideoStatus = state.episodes[selectedDay]?.videoStatus;

  useEffect(() => {
    if (
      !pollingStatusUrl ||
      pollingVideoStatus === "completed" ||
      pollingVideoStatus === "failed"
    )
      return;

    let active = true;
    const timer = setInterval(async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/admin/cal/generate-video?statusUrl=${encodeURIComponent(pollingStatusUrl)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { status: string; videoUrl?: string };
        if (data.status === "completed" && data.videoUrl) {
          updateState((s) => ({
            ...s,
            episodes: {
              ...s.episodes,
              [selectedDay]: {
                ...s.episodes[selectedDay],
                videoStatus: "completed",
                videoUrl: data.videoUrl,
              },
            },
          }));
        } else if (["failed", "nsfw", "canceled"].includes(data.status)) {
          updateState((s) => ({
            ...s,
            episodes: {
              ...s.episodes,
              [selectedDay]: {
                ...s.episodes[selectedDay],
                videoStatus: "failed",
              },
            },
          }));
        }
      } catch {}
    }, 4000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pollingStatusUrl, pollingVideoStatus, selectedDay, updateState]);

  const episode: StoryEpisode | undefined = CAL_EPISODES.find((e) => e.day === selectedDay);
  const previousEpisode: StoryEpisode | undefined = CAL_EPISODES.find((e) => e.day === selectedDay - 1);
  const record: EpisodeRecord = state.episodes[selectedDay] ?? { status: "locked" };
  const previousRecord: EpisodeRecord | undefined = state.episodes[selectedDay - 1];

  const completedCount = Object.values(state.episodes).filter(
    (r) => r.status === "complete"
  ).length;

  // Collect previous choices for context
  const previousChoices = CAL_EPISODES.filter((ep) => {
    const r = state.episodes[ep.day];
    return r?.choice && r.choiceLabel;
  }).map((ep) => ({ day: ep.day, label: state.episodes[ep.day].choiceLabel! }));

  async function handleGenerate() {
    if (!episode) return;
    setGenerating(true);
    setGenError("");
    setOutputTab("script");

    try {
      const body = {
        day: episode.day,
        voteWinner: previousRecord?.choice,
        customVoteLabel: previousRecord?.choiceLabel,
        votePercentageA: previousRecord?.votePercentageA,
        votePercentageB: previousRecord?.votePercentageB,
        previousChoiceLabelA: previousEpisode?.choiceA?.label,
        previousChoiceLabelB: previousEpisode?.choiceB?.label,
        previousChoices,
        notes: record.notes,
      };

      const res = await fetch("/api/admin/cal/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = (await res.json()) as GenerateResponse;

      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      updateState((s) => ({
        ...s,
        episodes: {
          ...s.episodes,
          [selectedDay]: {
            ...s.episodes[selectedDay],
            script: data.script,
            scenes: data.scenes,
            videoPrompt: data.videoPrompt,
            caption: data.caption,
            pollQuestion: data.pollQuestion,
            appCta: data.appCta,
          },
        },
      }));
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  function handleSelectChoice(choice: "A" | "B") {
    if (!previousEpisode) return;
    const choiceLabel =
      choice === "A" ? previousEpisode.choiceA?.label : previousEpisode.choiceB?.label;
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay - 1]: {
          ...s.episodes[selectedDay - 1],
          choice,
          choiceLabel: choiceLabel ?? "",
        },
      },
    }));
  }

  function handleVotePctA(value: string) {
    const pct = parseInt(value, 10);
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay - 1]: {
          ...s.episodes[selectedDay - 1],
          votePercentageA: isNaN(pct) ? undefined : Math.min(100, Math.max(0, pct)),
        },
      },
    }));
  }

  function handleVotePctB(value: string) {
    const pct = parseInt(value, 10);
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay - 1]: {
          ...s.episodes[selectedDay - 1],
          votePercentageB: isNaN(pct) ? undefined : Math.min(100, Math.max(0, pct)),
        },
      },
    }));
  }

  function handleNotes(value: string) {
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: { ...s.episodes[selectedDay], notes: value },
      },
    }));
  }

  function handleMarkComplete() {
    updateState((s) => {
      const next = { ...s };
      next.episodes = { ...next.episodes };
      next.episodes[selectedDay] = {
        ...next.episodes[selectedDay],
        status: "complete",
        completedAt: new Date().toISOString(),
      };
      // Unlock next day
      const nextDay = selectedDay + 1;
      if (nextDay <= 30 && next.episodes[nextDay]?.status === "locked") {
        next.episodes[nextDay] = { ...next.episodes[nextDay], status: "active" };
        next.currentDay = nextDay;
      }
      return next;
    });
  }

  function handleUnlockWithChoice(choice: "A" | "B") {
    if (!previousEpisode) return;
    const choiceLabel =
      choice === "A" ? previousEpisode.choiceA?.label : previousEpisode.choiceB?.label;
    updateState((s) => {
      const next = { ...s, episodes: { ...s.episodes } };
      // Record the winning choice on the PREVIOUS day and mark it complete
      next.episodes[selectedDay - 1] = {
        ...next.episodes[selectedDay - 1],
        choice,
        choiceLabel: choiceLabel ?? "",
        status: "complete",
        completedAt: new Date().toISOString(),
      };
      // Unlock the current day
      next.episodes[selectedDay] = {
        ...next.episodes[selectedDay],
        status: "active",
      };
      next.currentDay = selectedDay;
      return next;
    });
  }

  function handleResetDay() {
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: {
          ...s.episodes[selectedDay],
          script: undefined,
          scenes: undefined,
          videoPrompt: undefined,
          caption: undefined,
          pollQuestion: undefined,
          appCta: undefined,
          videoStatus: undefined,
          videoJobId: undefined,
          videoStatusUrl: undefined,
          videoUrl: undefined,
        },
      },
    }));
    setGenError("");
    setVideoError("");
    setVoiceoverUrl(null);
    setVoiceoverError("");
    setSceneImages(null);
    setImagesError("");
  }

  function handleScriptEdit(value: string) {
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: { ...s.episodes[selectedDay], script: value },
      },
    }));
  }

  function handleSceneEdit(index: number, value: string) {
    const scenes = [...(record.scenes ?? [])];
    scenes[index] = value;
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: { ...s.episodes[selectedDay], scenes },
      },
    }));
  }

  function handleCaptionEdit(value: string) {
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: { ...s.episodes[selectedDay], caption: value },
      },
    }));
  }

  function handlePollQuestionEdit(value: string) {
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: { ...s.episodes[selectedDay], pollQuestion: value },
      },
    }));
  }

  function handleAppCtaEdit(value: string) {
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: { ...s.episodes[selectedDay], appCta: value },
      },
    }));
  }

  function handleVideoPromptEdit(value: string) {
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: { ...s.episodes[selectedDay], videoPrompt: value },
      },
    }));
  }

  async function handleGenerateVideo() {
    if (!record.videoPrompt) return;
    setVideoError("");
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: {
          ...s.episodes[selectedDay],
          videoStatus: "pending",
          videoJobId: undefined,
          videoStatusUrl: undefined,
          videoUrl: undefined,
        },
      },
    }));
    try {
      const res = await fetch("/api/admin/cal/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoPrompt: record.videoPrompt }),
      });
      const data = (await res.json()) as {
        requestId?: string;
        statusUrl?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      updateState((s) => ({
        ...s,
        episodes: {
          ...s.episodes,
          [selectedDay]: {
            ...s.episodes[selectedDay],
            videoJobId: data.requestId,
            videoStatusUrl: data.statusUrl,
            videoStatus: "processing",
          },
        },
      }));
    } catch (e) {
      setVideoError(e instanceof Error ? e.message : "Video generation failed");
      updateState((s) => ({
        ...s,
        episodes: {
          ...s.episodes,
          [selectedDay]: { ...s.episodes[selectedDay], videoStatus: "failed" },
        },
      }));
    }
  }

  function handleResetVideo() {
    setVideoError("");
    updateState((s) => ({
      ...s,
      episodes: {
        ...s.episodes,
        [selectedDay]: {
          ...s.episodes[selectedDay],
          videoStatus: undefined,
          videoJobId: undefined,
          videoStatusUrl: undefined,
          videoUrl: undefined,
        },
      },
    }));
  }

  async function handleGenerateVoiceover() {
    if (!record.script) return;
    setVoiceoverLoading(true);
    setVoiceoverError("");
    if (voiceoverUrl) {
      URL.revokeObjectURL(voiceoverUrl);
      setVoiceoverUrl(null);
    }
    try {
      const res = await fetch("/api/admin/cal/generate-voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script: record.script, day: selectedDay }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      setVoiceoverUrl(URL.createObjectURL(blob));
    } catch (e) {
      setVoiceoverError(e instanceof Error ? e.message : "Voiceover generation failed");
    } finally {
      setVoiceoverLoading(false);
    }
  }

  async function handleGenerateImages() {
    if (!record.scenes?.length) return;
    setImagesLoading(true);
    setImagesError("");
    setOutputTab("images");
    // Pre-fill with nulls so placeholders appear immediately
    setSceneImages(record.scenes.map(() => [null, null, null]));

    const allErrors: string[] = [];

    for (let si = 0; si < record.scenes.length; si++) {
      try {
        const res = await fetch("/api/admin/cal/generate-images", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scene: record.scenes[si], sceneIndex: si, day: selectedDay }),
        });
        const text = await res.text();
        let data: { sceneIndex: number; images: (string | null)[]; error?: string; errors?: string[] };
        try {
          data = JSON.parse(text) as typeof data;
        } catch {
          allErrors.push(`Scene ${si + 1}: ${text.slice(0, 150)}`);
          continue;
        }
        if (!res.ok) { allErrors.push(`Scene ${si + 1}: ${data.error ?? `HTTP ${res.status}`}`); continue; }
        if (data.errors?.length) allErrors.push(...data.errors.map((e) => `s${si}: ${e}`));
        setSceneImages((prev) => {
          const next = prev ? prev.map((row) => [...row]) : record.scenes!.map(() => [null, null, null]);
          next[si] = data.images;
          return next;
        });
      } catch (e) {
        allErrors.push(`Scene ${si + 1}: ${e instanceof Error ? e.message : "failed"}`);
      }
      // Pause between scenes to stay within Gemini rate limits
      if (si < record.scenes.length - 1) await new Promise((r) => setTimeout(r, 3000));
    }

    if (allErrors.length) setImagesError(allErrors.slice(0, 3).join(" | "));
    setImagesLoading(false);
  }

  const hasGenerated = !!(record.script);
  const needsVoteResult = !!(previousEpisode?.hasVote) && previousRecord?.choice === undefined;
  const canGenerate = record.status !== "locked" && !needsVoteResult;

  const outputTabLabels: { key: OutputTab; label: string }[] = [
    { key: "script", label: "Script" },
    { key: "scenes", label: "Scenes" },
    { key: "images", label: "Images" },
    { key: "videoPrompt", label: "Video Prompt" },
    { key: "caption", label: "Caption" },
    { key: "poll", label: "Poll" },
    { key: "appCta", label: "App CTA" },
  ];

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-gray-950 text-white p-8 flex items-center justify-center">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <AdminNav />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold">Cal Mitchell Series</h1>
              <p className="text-gray-400 mt-1">
                30-day choose-your-own-adventure pickleball short-form video series
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-400">
                {completedCount} / 30 episodes complete
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-4 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-accent-500 rounded-full transition-all duration-500"
              style={{ width: `${(completedCount / 30) * 100}%` }}
            />
          </div>
        </div>

        {/* Two-panel layout */}
        <div className="flex flex-col lg:flex-row gap-6">

          {/* Left: Episode Grid */}
          <div className="lg:w-72 flex-shrink-0">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
              <h2 className="text-xs uppercase tracking-wide text-gray-500 mb-3 font-medium">
                Episodes
              </h2>

              {/* Act groups */}
              {([1, 2, 3, 4] as const).map((act) => {
                const actEps = CAL_EPISODES.filter((e) => e.act === act);
                return (
                  <div key={act} className="mb-4">
                    <p className="text-[11px] uppercase tracking-widest text-gray-600 mb-2 font-semibold">
                      Act {act} — {ACT_LABELS[act]}
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {actEps.map((ep) => {
                        const r = state.episodes[ep.day] ?? { status: "locked" };
                        const isSelected = ep.day === selectedDay;
                        return (
                          <button
                            key={ep.day}
                            onClick={() => {
                              setSelectedDay(ep.day);
                              setGenError("");
                              setOutputTab("script");
                              setVoiceoverUrl(null);
                              setVoiceoverError("");
                              setSceneImages(null);
                              setImagesError("");
                            }}
                            title={`Day ${ep.day}: ${ep.title}`}
                            className={`relative aspect-square rounded-lg flex flex-col items-center justify-center transition cursor-pointer ${statusClasses(r.status, isSelected)}`}
                          >
                            <span className="text-xs font-bold leading-none">{ep.day}</span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full mt-1 ${statusDot(r.status)}`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Legend */}
              <div className="border-t border-gray-800 pt-3 mt-2 flex flex-col gap-1.5">
                {[
                  { dot: "bg-green-500", label: "Complete" },
                  { dot: "bg-accent-500", label: "Active" },
                  { dot: "bg-gray-700", label: "Locked" },
                ].map(({ dot, label }) => (
                  <div key={label} className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                    <span className="text-xs text-gray-500">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Episode Detail */}
          <div className="flex-1 min-w-0">
            {episode ? (
              <div className="space-y-5">

                {/* Episode header */}
                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs uppercase tracking-widest text-gray-500 font-semibold">
                          Act {episode.act} — {ACT_LABELS[episode.act]}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            record.status === "complete"
                              ? "bg-green-500/15 border-green-500/40 text-green-400"
                              : record.status === "active"
                              ? "bg-accent-500/15 border-accent-500/40 text-accent-400"
                              : "bg-gray-800 border-gray-700 text-gray-500"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDot(record.status)}`}
                          />
                          {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                        </span>
                      </div>
                      <h2 className="text-2xl font-bold">
                        Day {episode.day}: {episode.title}
                      </h2>
                    </div>
                    {record.completedAt && (
                      <p className="text-xs text-gray-600">
                        Completed{" "}
                        {new Date(record.completedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 bg-gray-800/60 rounded-xl p-3">
                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1 font-semibold">
                      Story Beat
                    </p>
                    <p className="text-sm text-gray-300 leading-relaxed">
                      {episode.storyBeat}
                    </p>
                  </div>

                  {episode.notes && (
                    <div className="mt-2 bg-yellow-500/5 border border-yellow-500/20 rounded-xl p-3">
                      <p className="text-xs uppercase tracking-wide text-yellow-600 mb-1 font-semibold">
                        Producer Notes
                      </p>
                      <p className="text-xs text-yellow-300/80 leading-relaxed">
                        {episode.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Vote result input — record which of the PREVIOUS day's choices the audience picked */}
                {!!(previousEpisode?.hasVote) && record.status !== "complete" && previousEpisode?.choiceA && previousEpisode?.choiceB && previousRecord?.choice === undefined && (
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold">
                        Day {selectedDay - 1} Vote Result
                      </h3>
                      <span className="text-[11px] bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 px-2 py-0.5 rounded-full font-semibold">
                        Required to generate
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mb-3">
                      Which option did Day {selectedDay - 1}&apos;s audience choose? This shapes the Day {selectedDay} script.
                    </p>
                    {previousEpisode.pollQuestion && (
                      <p className="text-gray-400 text-sm mb-3 italic">
                        &ldquo;{previousEpisode.pollQuestion}&rdquo;
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-3 mb-4">
                      {(["A", "B"] as const).map((side) => {
                        const ch = side === "A" ? previousEpisode.choiceA! : previousEpisode.choiceB!;
                        const isSelected = previousRecord?.choice === side;
                        return (
                          <button
                            key={side}
                            onClick={() => handleSelectChoice(side)}
                            className={`p-3 rounded-xl border-2 text-left transition ${
                              isSelected
                                ? "border-accent-500 bg-accent-500/10"
                                : "border-gray-700 bg-gray-800/50 hover:border-gray-600"
                            }`}
                          >
                            <p className="text-xs text-gray-500 mb-0.5">
                              {previousEpisode.pollType === "fix" ? `Fix ${side}` : `Choice ${side}`}
                            </p>
                            <p className="font-semibold text-sm">{ch.label}</p>
                            {ch.drillName && (
                              <p className="text-xs text-gray-400 mt-0.5 font-medium">
                                {ch.drillName}
                              </p>
                            )}
                            {ch.description && (
                              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed border-t border-gray-700/50 pt-1.5">
                                {ch.description}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {previousRecord?.choice && (
                      <div className="mt-3">
                        <p className="text-xs text-gray-500 mb-2 font-medium">
                          Vote breakdown <span className="text-gray-700 font-normal">(optional)</span>
                        </p>
                        <div className="flex gap-4">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-300 w-5">A</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="58"
                              value={previousRecord?.votePercentageA ?? ""}
                              onChange={(e) => handleVotePctA(e.target.value)}
                              className="w-20 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white outline-none"
                            />
                            <span className="text-xs text-gray-600">%</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-300 w-5">B</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="42"
                              value={previousRecord?.votePercentageB ?? ""}
                              onChange={(e) => handleVotePctB(e.target.value)}
                              className="w-20 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white outline-none"
                            />
                            <span className="text-xs text-gray-600">%</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Vote result already set — show read-only summary */}
                {!!(previousEpisode?.hasVote) && record.status !== "complete" && previousRecord?.choice !== undefined && (
                  <div className="bg-gray-900 border border-green-500/20 rounded-2xl p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Day {selectedDay - 1} vote winner</p>
                        <p className="text-sm font-semibold text-green-400">{previousRecord.choiceLabel}</p>
                        {(previousRecord.votePercentageA !== undefined || previousRecord.votePercentageB !== undefined) && (
                          <div className="flex gap-4 mt-2">
                            <span className="text-xs text-gray-400">
                              A: <span className="text-white font-semibold">{previousRecord.votePercentageA ?? "—"}%</span>
                            </span>
                            <span className="text-xs text-gray-400">
                              B: <span className="text-white font-semibold">{previousRecord.votePercentageB ?? "—"}%</span>
                            </span>
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => updateState((s) => ({
                          ...s,
                          episodes: {
                            ...s.episodes,
                            [selectedDay - 1]: {
                              ...s.episodes[selectedDay - 1],
                              choice: undefined,
                              choiceLabel: undefined,
                              votePercentageA: undefined,
                              votePercentageB: undefined,
                            },
                          },
                        }))}
                        className="text-xs text-gray-600 hover:text-gray-400 transition flex-shrink-0"
                      >
                        Change
                      </button>
                    </div>
                  </div>
                )}

                {/* Notes textarea */}
                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                  <label className="block text-sm font-semibold mb-2">
                    Extra Notes{" "}
                    <span className="text-gray-600 font-normal text-xs">
                      (optional — context for the script generator)
                    </span>
                  </label>
                  <textarea
                    rows={3}
                    value={record.notes ?? ""}
                    onChange={(e) => handleNotes(e.target.value)}
                    placeholder="Any specific directions, tone notes, or real-world context to include..."
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-600 outline-none resize-y"
                  />
                </div>

                {/* Unlock panel — shown when this day is locked and previous day had a vote */}
                {record.status === "locked" && previousEpisode?.hasVote && previousEpisode.choiceA && previousEpisode.choiceB && (
                  <div className="bg-gray-900 border border-yellow-500/30 rounded-2xl p-5">
                    <h3 className="text-sm font-semibold text-yellow-400 mb-1">
                      Unlock Day {selectedDay}
                    </h3>
                    <p className="text-sm text-gray-400 mb-4">
                      What did Day {selectedDay - 1}&apos;s audience choose? Selecting a winner unlocks this episode and records the result.
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {(["A", "B"] as const).map((side) => {
                        const ch = side === "A" ? previousEpisode.choiceA! : previousEpisode.choiceB!;
                        const prevChoice = state.episodes[selectedDay - 1]?.choice;
                        const isSelected = prevChoice === side;
                        return (
                          <button
                            key={side}
                            onClick={() => handleUnlockWithChoice(side)}
                            className={`p-3 rounded-xl border-2 text-left transition ${
                              isSelected
                                ? "border-accent-500 bg-accent-500/10"
                                : "border-gray-700 bg-gray-800/50 hover:border-yellow-500/50"
                            }`}
                          >
                            <p className="text-xs text-gray-500 mb-0.5">
                              Day {selectedDay - 1} — Choice {side}
                            </p>
                            <p className="font-semibold text-sm">{ch.label}</p>
                            {ch.description && (
                              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed border-t border-gray-700/50 pt-1.5">
                                {ch.description}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Generate / action buttons */}
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={handleGenerate}
                    disabled={generating || !canGenerate}
                    className="flex items-center gap-2 bg-accent-500 hover:bg-accent-400 disabled:bg-gray-700 disabled:text-gray-500 text-black font-bold px-6 py-3 rounded-xl transition"
                  >
                    {generating && (
                      <svg
                        className="animate-spin w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"
                        />
                      </svg>
                    )}
                    {generating
                      ? "Generating..."
                      : hasGenerated
                      ? "Regenerate Script"
                      : "Generate Script"}
                  </button>

                  {record.status === "active" && hasGenerated && (
                    <button
                      onClick={handleMarkComplete}
                      className="bg-green-600 hover:bg-green-500 text-white font-bold px-6 py-3 rounded-xl transition"
                    >
                      Mark Complete
                    </button>
                  )}

                  {hasGenerated && (
                    <button
                      onClick={handleResetDay}
                      className="border border-red-500/30 text-red-400 hover:bg-red-500/10 px-4 py-3 rounded-xl text-sm transition"
                    >
                      Reset Day
                    </button>
                  )}

                  {record.status === "locked" && !previousEpisode?.hasVote && (
                    <p className="self-center text-sm text-gray-600 italic">
                      Complete Day {selectedDay - 1} to unlock this episode.
                    </p>
                  )}

                  {needsVoteResult && (
                    <p className="self-center text-sm text-yellow-500/80 italic">
                      Select Day {selectedDay - 1}&apos;s audience vote winner to generate.
                    </p>
                  )}
                </div>

                {/* Error */}
                {genError && (
                  <div className="bg-red-950 border border-red-800 text-red-300 rounded-xl p-4 text-sm">
                    {genError}
                  </div>
                )}

                {/* Generated output */}
                {hasGenerated && (
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
                    {/* Tabs */}
                    <div className="flex overflow-x-auto border-b border-gray-800 bg-gray-900/80">
                      {outputTabLabels.map(({ key, label }) => (
                        <button
                          key={key}
                          onClick={() => setOutputTab(key)}
                          className={`px-4 py-3 text-sm font-medium whitespace-nowrap transition border-b-2 -mb-px ${
                            outputTab === key
                              ? "border-accent-500 text-accent-400"
                              : "border-transparent text-gray-500 hover:text-gray-300"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="p-5">
                      {/* Script */}
                      {outputTab === "script" && record.script && (
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-gray-300">
                              Voiceover Script (60-90s)
                            </h3>
                            <CopyButton text={record.script} />
                          </div>
                          <textarea
                            rows={18}
                            value={record.script}
                            onChange={(e) => handleScriptEdit(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 font-mono leading-relaxed resize-y outline-none focus:border-gray-600"
                          />

                          {/* Voiceover */}
                          <div className="border-t border-gray-800 pt-4 mt-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-sm font-semibold text-gray-300">
                                Voiceover — Mike Mills
                              </h4>
                              {voiceoverUrl && (
                                <button
                                  onClick={() => {
                                    URL.revokeObjectURL(voiceoverUrl);
                                    setVoiceoverUrl(null);
                                    setVoiceoverError("");
                                  }}
                                  className="text-xs text-red-400 hover:text-red-300 transition"
                                >
                                  Reset
                                </button>
                              )}
                            </div>

                            {!voiceoverLoading && !voiceoverUrl && (
                              <button
                                onClick={handleGenerateVoiceover}
                                className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl transition text-sm"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-7a3 3 0 110-6 3 3 0 010 6z" />
                                </svg>
                                Generate Voiceover
                              </button>
                            )}

                            {voiceoverLoading && (
                              <div className="flex items-center gap-3 bg-gray-800 rounded-xl px-4 py-3">
                                <svg className="animate-spin w-4 h-4 text-emerald-400 flex-shrink-0" viewBox="0 0 24 24" fill="none">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
                                </svg>
                                <p className="text-sm font-medium text-emerald-300">Generating voiceover…</p>
                              </div>
                            )}

                            {voiceoverUrl && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                                  <p className="text-sm font-medium text-green-400">Voiceover ready</p>
                                </div>
                                <audio controls src={voiceoverUrl} className="w-full" />
                                <div className="flex gap-2 flex-wrap">
                                  <a
                                    href={voiceoverUrl}
                                    download={`cal-day-${selectedDay}-voiceover.mp3`}
                                    className="inline-flex items-center gap-2 border border-gray-700 text-gray-300 hover:bg-gray-800 px-4 py-2 rounded-lg text-sm transition"
                                  >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                    </svg>
                                    Download MP3
                                  </a>
                                  <button
                                    onClick={handleGenerateVoiceover}
                                    className="text-sm text-emerald-400 hover:text-emerald-300 transition px-3 py-2"
                                  >
                                    Regenerate
                                  </button>
                                </div>
                              </div>
                            )}

                            {voiceoverError && (
                              <div className="bg-red-950 border border-red-800 text-red-300 rounded-xl p-3 text-sm">
                                {voiceoverError}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Scenes */}
                      {outputTab === "scenes" && record.scenes && (
                        <div>
                          <h3 className="text-sm font-semibold text-gray-300 mb-3">
                            Visual Scenes
                          </h3>
                          <ol className="space-y-3">
                            {record.scenes.map((scene, i) => (
                              <li
                                key={i}
                                className="flex gap-3 bg-gray-800 rounded-xl p-4"
                              >
                                <span className="text-accent-500 font-bold text-sm flex-shrink-0 w-5">
                                  {i + 1}.
                                </span>
                                <textarea
                                  rows={3}
                                  value={scene}
                                  onChange={(e) => handleSceneEdit(i, e.target.value)}
                                  className="flex-1 bg-transparent border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 leading-relaxed resize-y outline-none focus:border-gray-600"
                                />
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}

                      {/* Images */}
                      {outputTab === "images" && (
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-semibold text-gray-300">
                              Scene Images — Nano Banana 3
                            </h3>
                            {record.scenes?.length && !imagesLoading && (
                              <button
                                onClick={handleGenerateImages}
                                className="text-xs text-blue-400 hover:text-blue-300 transition"
                              >
                                {sceneImages ? "Regenerate" : "Generate"}
                              </button>
                            )}
                          </div>

                          {!sceneImages && !imagesLoading && (
                            <div className="flex flex-col items-center justify-center py-10 text-center">
                              <p className="text-gray-500 text-sm mb-1">
                                3 shots per scene &mdash; pickleball-head visual style
                              </p>
                              <p className="text-gray-600 text-xs mb-5">
                                Wide · Action · Close
                              </p>
                              <button
                                onClick={handleGenerateImages}
                                disabled={!record.scenes?.length}
                                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white font-bold px-6 py-3 rounded-xl transition text-sm"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                Generate Images
                              </button>
                            </div>
                          )}

                          {imagesLoading && (
                            <div className="flex items-center gap-3 bg-gray-800 rounded-xl px-4 py-4">
                              <svg className="animate-spin w-4 h-4 text-blue-400 flex-shrink-0" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
                              </svg>
                              <div>
                                <p className="text-sm font-medium text-blue-300">Generating images…</p>
                                <p className="text-xs text-gray-500 mt-0.5">
                                  Generating scene by scene — 60–90 seconds total
                                </p>
                              </div>
                            </div>
                          )}

                          {imagesError && (
                            <div className="bg-red-950 border border-red-800 text-red-300 rounded-xl p-3 text-sm mb-4">
                              {imagesError}
                            </div>
                          )}

                          {sceneImages && !imagesLoading && record.scenes && (
                            <div className="space-y-6">
                              {sceneImages.map((images, si) => (
                                <div key={si}>
                                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                                    Scene {si + 1}
                                  </p>
                                  <p className="text-xs text-gray-600 mb-3 leading-relaxed line-clamp-2">
                                    {record.scenes![si]}
                                  </p>
                                  <div className="grid grid-cols-3 gap-2">
                                    {images.map((img, pi) => (
                                      <div key={pi} className="space-y-1">
                                        {img ? (
                                          <>
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                              src={img}
                                              alt={`Scene ${si + 1} shot ${pi + 1}`}
                                              className="w-full rounded-lg border border-gray-700"
                                            />
                                            <a
                                              href={img}
                                              download={`cal-day${selectedDay}-s${si + 1}-shot${pi + 1}.jpg`}
                                              className="block text-center text-[11px] text-gray-500 hover:text-gray-300 transition"
                                            >
                                              ↓ {["Wide", "Action", "Close"][pi]}
                                            </a>
                                          </>
                                        ) : (
                                          <div className="aspect-square bg-gray-800 rounded-lg flex items-center justify-center border border-gray-700">
                                            <span className="text-gray-600 text-xs">Failed</span>
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Video Prompt */}
                      {outputTab === "videoPrompt" && record.videoPrompt && (
                        <div className="space-y-5">
                          {/* Editable prompt */}
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="text-sm font-semibold text-gray-300">
                                AI Video Generation Prompt
                              </h3>
                              <CopyButton text={record.videoPrompt} label="Copy Prompt" />
                            </div>
                            <textarea
                              rows={6}
                              value={record.videoPrompt}
                              onChange={(e) => handleVideoPromptEdit(e.target.value)}
                              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 leading-relaxed resize-y outline-none focus:border-gray-600"
                            />
                            <p className="text-xs text-gray-600 mt-1">
                              Edit before generating — pickleball-head style is enforced automatically.
                            </p>
                          </div>

                          {/* Video generation panel */}
                          <div className="border-t border-gray-800 pt-5">
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="text-sm font-semibold text-gray-300">
                                Generate Video
                              </h3>
                              {record.videoStatus && (
                                <button
                                  onClick={handleResetVideo}
                                  className="text-xs text-red-400 hover:text-red-300 transition"
                                >
                                  Reset
                                </button>
                              )}
                            </div>

                            {!record.videoStatus && (
                              <button
                                onClick={handleGenerateVideo}
                                className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-bold px-5 py-2.5 rounded-xl transition text-sm"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.361a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                                </svg>
                                Generate Video (Higgsfield)
                              </button>
                            )}

                            {(record.videoStatus === "pending" ||
                              record.videoStatus === "processing") && (
                              <div className="flex items-start gap-3 bg-gray-800 rounded-xl px-4 py-3">
                                <svg
                                  className="animate-spin w-4 h-4 text-violet-400 flex-shrink-0 mt-0.5"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                >
                                  <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                  />
                                  <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"
                                  />
                                </svg>
                                <div>
                                  <p className="text-sm font-medium text-violet-300">
                                    Generating video…
                                  </p>
                                  <p className="text-xs text-gray-500 mt-0.5">
                                    Usually 2–5 minutes. This page polls automatically — no need to refresh.
                                  </p>
                                </div>
                              </div>
                            )}

                            {record.videoStatus === "completed" && record.videoUrl && (
                              <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                                  <p className="text-sm font-medium text-green-400">Video ready</p>
                                </div>
                                <video
                                  src={record.videoUrl}
                                  controls
                                  playsInline
                                  className="w-full max-w-xs rounded-xl border border-gray-700"
                                  style={{ aspectRatio: "9 / 16" }}
                                />
                                <div className="flex gap-2">
                                  <a
                                    href={record.videoUrl}
                                    download={`cal-day-${selectedDay}.mp4`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 border border-gray-700 text-gray-300 hover:bg-gray-800 px-4 py-2 rounded-lg text-sm transition"
                                  >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                    </svg>
                                    Download
                                  </a>
                                  <button
                                    onClick={handleGenerateVideo}
                                    className="text-sm text-violet-400 hover:text-violet-300 transition px-3 py-2"
                                  >
                                    Regenerate
                                  </button>
                                </div>
                              </div>
                            )}

                            {record.videoStatus === "failed" && (
                              <div className="space-y-3">
                                <div className="bg-red-950 border border-red-800 text-red-300 rounded-xl p-3 text-sm">
                                  {videoError || "Video generation failed."}
                                </div>
                                <button
                                  onClick={handleGenerateVideo}
                                  className="text-sm text-violet-400 hover:text-violet-300 transition"
                                >
                                  Try again
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Caption */}
                      {outputTab === "caption" && record.caption && (
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-gray-300">
                              Social Caption
                            </h3>
                            <CopyButton text={record.caption} label="Copy Caption" />
                          </div>
                          <textarea
                            rows={6}
                            value={record.caption}
                            onChange={(e) => handleCaptionEdit(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 leading-relaxed resize-y outline-none focus:border-gray-600"
                          />
                        </div>
                      )}

                      {/* Poll */}
                      {outputTab === "poll" && (
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <h3 className="text-sm font-semibold text-gray-300">
                              {episode.pollType === "fix" ? "Technical Fix Vote" : "Poll / Voting Question"}
                            </h3>
                            {episode.pollType === "fix" && (
                              <span className="text-[11px] bg-orange-500/15 border border-orange-500/30 text-orange-400 px-2 py-0.5 rounded-full font-semibold">
                                Fix poll
                              </span>
                            )}
                          </div>
                          {record.pollQuestion ? (
                            <div>
                              {episode.drillFlaw && (
                                <div className="bg-orange-500/8 border border-orange-500/20 rounded-lg px-3 py-2 mb-3">
                                  <p className="text-xs text-orange-300 leading-relaxed">
                                    <span className="font-semibold">Flaw:</span> {episode.drillFlaw}
                                  </p>
                                </div>
                              )}
                              <textarea
                                rows={3}
                                value={record.pollQuestion}
                                onChange={(e) => handlePollQuestionEdit(e.target.value)}
                                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white leading-relaxed resize-y outline-none focus:border-gray-600 mb-3"
                              />
                              <CopyButton text={record.pollQuestion} label="Copy Question" />
                              {episode.choiceA && episode.choiceB && (
                                <div className="grid grid-cols-2 gap-3 mt-4">
                                  {[episode.choiceA, episode.choiceB].map((ch, i) => (
                                    <div
                                      key={i}
                                      className="bg-gray-800/60 border border-gray-700 rounded-xl p-3"
                                    >
                                      <p className="text-xs text-gray-500 mb-0.5">
                                        {episode.pollType === "fix" ? `Fix ${i === 0 ? "A" : "B"}` : `Option ${i === 0 ? "A" : "B"}`}
                                      </p>
                                      <p className="font-semibold text-sm">{ch.label}</p>
                                      {ch.drillName && (
                                        <p className="text-xs text-gray-400 mt-0.5">{ch.drillName}</p>
                                      )}
                                      {ch.description && (
                                        <p className="text-xs text-gray-500 mt-1.5 leading-relaxed border-t border-gray-700/50 pt-1.5">
                                          {ch.description}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="text-gray-500 italic text-sm">
                              No vote for this episode — it ends on a cliffhanger.
                            </p>
                          )}
                        </div>
                      )}

                      {/* App CTA */}
                      {outputTab === "appCta" && record.appCta && (
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-gray-300">
                              App Callout
                            </h3>
                            <CopyButton text={record.appCta} label="Copy CTA" />
                          </div>
                          <textarea
                            rows={5}
                            value={record.appCta}
                            onChange={(e) => handleAppCtaEdit(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 leading-relaxed resize-y outline-none focus:border-gray-600"
                          />
                          {episode.skillFocus && (
                            <p className="mt-3 text-xs text-gray-600">
                              Skill focus this episode:{" "}
                              <span className="text-gray-400">{episode.skillFocus}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-10 text-center text-gray-500">
                Select an episode to get started.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
