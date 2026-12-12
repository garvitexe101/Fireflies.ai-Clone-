"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  CheckSquare,
  HelpCircle,
  CalendarClock,
  BarChart2,
  Bookmark,
  MessageSquare,
  Play,
  Copy,
  Trash2,
  PanelLeftClose,
  Hash,
  ListPlus,
} from "lucide-react";
import { formatTimestamp, getInitials } from "@/lib/format";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import type {
  Participant,
  Playlist,
  SentimentScore,
  TopicTracker,
  TranscriptSegment,
} from "@/types/meeting";

export type RailSection = "smart" | "soundbites" | "comments" | "bookmarks";
export type AiFilterType = "" | "metrics" | "tasks" | "questions" | "dates";

interface SmartSearchDrawerProps {
  section: RailSection;
  participants: Participant[];
  segments: TranscriptSegment[];
  sentiment?: SentimentScore;
  topicTrackers: TopicTracker[];
  selectedSpeaker: string;
  activeAiFilter: AiFilterType;
  activeTrackerKeyword: string;
  onSelectSpeaker: (speaker: string) => void;
  onSelectAiFilter: (filter: AiFilterType) => void;
  onSelectTrackerKeyword: (kw: string) => void;
  onSeek: (seconds: number) => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

const METRICS_RE =
  /\b\d+(?:\.\d+)?%|\$\d+|\b\d+\s?(?:ms|milliseconds|seconds|minutes|hours|seats|days|weeks)\b/i;
const TASKS_RE = /\b(?:will|i'll|we'll|need to|let's|action|follow up|ship|send|draft)\b/i;
const DATES_RE =
  /\b(?:monday|tuesday|wednesday|thursday|friday|tomorrow|today|next week|q[1-4]|month|year)\b/i;

export function SmartAskPanel({
  section,
  participants,
  segments,
  sentiment,
  topicTrackers,
  selectedSpeaker,
  activeAiFilter,
  activeTrackerKeyword,
  onSelectSpeaker,
  onSelectAiFilter,
  onSelectTrackerKeyword,
  onSeek,
  onRefresh,
  onClose,
}: SmartSearchDrawerProps) {
  const { toast } = useApp();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);

  useEffect(() => {
    if (section === "soundbites" && playlists.length === 0) {
      api
        .listPlaylists()
        .then(setPlaylists)
        .catch(() => undefined);
    }
  }, [section, playlists.length]);

  const handleAddToPlaylist = async (playlistId: number, segId: number) => {
    try {
      const updated = await api.addSegmentToPlaylist(playlistId, segId);
      setPlaylists((prev) => prev.map((pl) => (pl.id === updated.id ? updated : pl)));
      toast("Added to playlist", `Saved clip to "${updated.name}".`);
    } catch {
      toast("Unable to add clip", "Could not add soundbite to playlist.", "error");
    }
  };

  const filterCounts = useMemo(() => {
    return {
      metrics: segments.filter((s) => METRICS_RE.test(s.text)).length,
      tasks: segments.filter((s) => TASKS_RE.test(s.text)).length,
      questions: segments.filter((s) => s.text.includes("?")).length,
      dates: segments.filter((s) => DATES_RE.test(s.text)).length,
    };
  }, [segments]);

  const speakerMetrics = useMemo(() => {
    const totalTalk = Math.max(
      1,
      participants.reduce((sum, p) => sum + p.talk_time_seconds, 0),
    );
    return participants.map((p) => {
      const spkSegs = segments.filter((s) => s.speaker_name === p.name);
      const words = spkSegs.reduce((sum, s) => sum + s.text.split(/\s+/).length, 0);
      const mins = Math.max(0.05, p.talk_time_seconds / 60);
      const wpm = Math.round(words / mins);
      const pct = Math.round((p.talk_time_seconds / totalTalk) * 100);
      return { ...p, wpm, pct };
    });
  }, [participants, segments]);

  const trackerHits = useMemo(() => {
    return topicTrackers.map((tr) => {
      const kws = tr.keywords.map((k) => k.toLowerCase());
      const matchedSegs = segments.filter((s) =>
        kws.some((kw) => s.text.toLowerCase().includes(kw)),
      );
      return { ...tr, count: matchedSegs.length };
    });
  }, [topicTrackers, segments]);

  const soundbites = segments.filter((s) => s.is_soundbite);
  const bookmarks = segments.filter((s) => s.is_highlighted);
  const allComments = segments.flatMap((s) =>
    s.comments.map((c) => ({ ...c, start_time: s.start_time, segment_text: s.text })),
  );

  const handleRemoveSoundbite = async (seg: TranscriptSegment) => {
    try {
      await api.updateSegment(seg.id, { is_soundbite: false, soundbite_title: null });
      await onRefresh();
      toast("Soundbite removed", "Clip removed from soundbites.");
    } catch {
      toast("Error", "Could not remove soundbite.", "error");
    }
  };

  return (
    <aside className="no-print w-full lg:w-[272px] shrink-0 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] flex flex-col overflow-hidden lg:h-[calc(100vh-8rem)] min-h-[420px]">
      {/* Drawer Header */}
      <div className="px-4 py-3 border-b border-[var(--ff-border)] flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text)] flex items-center gap-1.5">
          {section === "smart" && (
            <>
              <Search className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
              Smart Search
            </>
          )}
          {section === "soundbites" && (
            <>
              <Bookmark className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
              Soundbite · {soundbites.length}
            </>
          )}
          {section === "comments" && (
            <>
              <MessageSquare className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
              Comments · {allComments.length}
            </>
          )}
          {section === "bookmarks" && (
            <>
              <Bookmark className="w-3.5 h-3.5 text-amber-500" />
              Bookmarks · {bookmarks.length}
            </>
          )}
        </span>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] cursor-pointer"
          title="Collapse drawer"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {section === "smart" ? (
          <>
            {/* AI FILTERS 2x2 Grid (Authentic Fireflies) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                  AI Filters
                </span>
                {activeAiFilter ? (
                  <button
                    onClick={() => onSelectAiFilter("")}
                    className="text-[11px] text-[var(--ff-accent)] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    id: "metrics" as const,
                    label: "Metrics",
                    count: filterCounts.metrics,
                    icon: BarChart2,
                    color: "text-[#6938EF]",
                  },
                  {
                    id: "tasks" as const,
                    label: "Tasks",
                    count: filterCounts.tasks,
                    icon: CheckSquare,
                    color: "text-[#15B79E]",
                  },
                  {
                    id: "questions" as const,
                    label: "Questions",
                    count: filterCounts.questions,
                    icon: HelpCircle,
                    color: "text-amber-500",
                  },
                  {
                    id: "dates" as const,
                    label: "Dates",
                    count: filterCounts.dates,
                    icon: CalendarClock,
                    color: "text-sky-500",
                  },
                ].map((f) => {
                  const Icon = f.icon;
                  const active = activeAiFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => onSelectAiFilter(active ? "" : f.id)}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs transition cursor-pointer ${
                        active
                          ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                          : "border-[var(--ff-border)] bg-[var(--ff-bg)] hover:border-[var(--ff-lavender-border)] text-[var(--ff-text)]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${f.color}`} />
                        <span className="truncate">{f.label}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[var(--ff-text-muted)] ml-1">
                        {f.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SENTIMENTS */}
            {sentiment ? (
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ff-text-muted)] mb-2.5">
                  Sentiments
                </h3>
                <div className="space-y-2">
                  {[
                    {
                      label: "Positive",
                      pct: sentiment.positive,
                      dot: "bg-[#15B79E]",
                      bar: "bg-[#15B79E]",
                    },
                    {
                      label: "Neutral",
                      pct: sentiment.neutral,
                      dot: "bg-slate-400",
                      bar: "bg-slate-400",
                    },
                    {
                      label: "Negative",
                      pct: sentiment.negative,
                      dot: "bg-[#FE5858]",
                      bar: "bg-[#FE5858]",
                    },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-[var(--ff-text-secondary)]">
                          <span className={`w-2 h-2 rounded-full ${row.dot}`} />
                          {row.label}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[var(--ff-text)]">
                          {row.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--ff-surface-muted)] overflow-hidden">
                        <div
                          style={{ width: `${row.pct}%` }}
                          className={`h-full rounded-full ${row.bar}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* SPEAKER TALKTIME (SPEAKERS | WPM | TALKTIME) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                  Speaker Talktime
                </h3>
                {selectedSpeaker ? (
                  <button
                    onClick={() => onSelectSpeaker("")}
                    className="text-[11px] text-[var(--ff-accent)] hover:underline cursor-pointer"
                  >
                    All
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-12 text-[10px] font-semibold uppercase text-[var(--ff-text-muted)] px-1.5 pb-1 border-b border-[var(--ff-border)]">
                <span className="col-span-5">Speakers</span>
                <span className="col-span-3 text-right">WPM</span>
                <span className="col-span-4 text-right">Talk</span>
              </div>

              <div className="divide-y divide-[var(--ff-border)]">
                {speakerMetrics.map((sp) => {
                  const isSelected = selectedSpeaker === sp.name;
                  return (
                    <button
                      key={sp.id}
                      onClick={() => onSelectSpeaker(isSelected ? "" : sp.name)}
                      className={`w-full grid grid-cols-12 items-center py-2 px-1.5 text-xs transition cursor-pointer ${
                        isSelected
                          ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                          : "hover:bg-[var(--ff-bg)]"
                      }`}
                    >
                      <span className="col-span-5 flex items-center gap-1.5 min-w-0">
                        <span
                          style={{ backgroundColor: sp.avatar_color }}
                          className="w-6 h-6 rounded-md text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                        >
                          {getInitials(sp.name)}
                        </span>
                        <span className="truncate font-medium text-[var(--ff-text)]">
                          {sp.name}
                        </span>
                      </span>
                      <span className="col-span-3 text-right font-mono text-[11px] text-[var(--ff-text-muted)]">
                        {sp.wpm}
                      </span>
                      <span className="col-span-4 flex items-center justify-end gap-1.5 font-mono text-[11px] font-semibold text-[var(--ff-text)] whitespace-nowrap">
                        <svg className="w-3.5 h-3.5 -rotate-90 shrink-0" viewBox="0 0 20 20">
                          <circle
                            cx="10"
                            cy="10"
                            r="7"
                            fill="none"
                            stroke="var(--ff-surface-muted)"
                            strokeWidth="2.5"
                          />
                          <circle
                            cx="10"
                            cy="10"
                            r="7"
                            fill="none"
                            stroke="#6938EF"
                            strokeWidth="2.5"
                            strokeDasharray={`${(sp.pct / 100) * 44} 44`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <span>{sp.pct}%</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TOPIC TRACKERS */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                  Topic Trackers
                </h3>
                {activeTrackerKeyword ? (
                  <button
                    onClick={() => onSelectTrackerKeyword("")}
                    className="text-[11px] text-[var(--ff-accent)] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              <div className="space-y-1.5">
                {trackerHits.map((tr) => {
                  const firstKw = tr.keywords[0] || "";
                  const active =
                    activeTrackerKeyword &&
                    tr.keywords.some((k) => k.toLowerCase() === activeTrackerKeyword.toLowerCase());
                  return (
                    <button
                      key={tr.id}
                      onClick={() => onSelectTrackerKeyword(active ? "" : firstKw)}
                      className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs transition cursor-pointer ${
                        active
                          ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                          : "border-[var(--ff-border)] bg-[var(--ff-bg)] hover:border-[var(--ff-lavender-border)]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Hash className="w-3.5 h-3.5 shrink-0" style={{ color: tr.color }} />
                        <span className="font-medium truncate">{tr.title}</span>
                      </span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--ff-surface)] text-[var(--ff-text-muted)]">
                        {tr.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : section === "soundbites" ? (
          <div className="space-y-2.5">
            {soundbites.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] text-center py-8">
                No soundbites yet. Click the Bookmark icon on any transcript line to clip a
                soundbite.
              </p>
            ) : (
              soundbites.map((sb) => (
                <div
                  key={sb.id}
                  className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--ff-accent)] truncate">
                      {sb.soundbite_title || "Soundbite Clip"}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#101828] text-white font-mono text-[10px]">
                      {formatTimestamp(Math.max(1, sb.end_time - sb.start_time))}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-[var(--ff-text)]">
                    {sb.speaker_name} ·{" "}
                    <span className="font-mono text-[var(--ff-accent)]">
                      {formatTimestamp(sb.start_time)} - {formatTimestamp(sb.end_time)}
                    </span>
                  </p>
                  <p className="text-xs text-[var(--ff-text-secondary)] line-clamp-2">{sb.text}</p>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => onSeek(sb.start_time)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--ff-accent)] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Play
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(window.location.href);
                          toast("Clip link copied", "Soundbite URL copied to clipboard.", "info");
                        }}
                        className="p-1 text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                        title="Copy clip link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleRemoveSoundbite(sb)}
                        className="p-1 text-[var(--ff-text-muted)] hover:text-[#FE5858] cursor-pointer"
                        title="Delete soundbite"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {playlists.length > 0 ? (
                    <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--ff-border)]">
                      <ListPlus className="w-3.5 h-3.5 text-[var(--ff-text-muted)] shrink-0" />
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const pid = Number(e.target.value);
                          if (pid) {
                            handleAddToPlaylist(pid, sb.id);
                            e.target.value = "";
                          }
                        }}
                        className="flex-1 bg-transparent text-[11px] text-[var(--ff-text-secondary)] focus:outline-none cursor-pointer"
                      >
                        <option value="" disabled>
                          Add to playlist...
                        </option>
                        {playlists.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.name} ({pl.segments.length})
                          </option>
                        ))}
                      </select>
                      <Link
                        href="/soundbites"
                        className="text-[10px] font-semibold text-[var(--ff-accent)] hover:underline shrink-0"
                      >
                        View all
                      </Link>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        ) : section === "comments" ? (
          <div className="space-y-2.5">
            {allComments.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] text-center py-8">
                No comments yet. Hover any transcript line to add a comment.
              </p>
            ) : (
              allComments.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onSeek(c.start_time)}
                  className="w-full text-left rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3 hover:border-[var(--ff-accent)] transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[var(--ff-text)]">{c.author_name}</span>
                    <span className="font-mono text-[var(--ff-accent)]">
                      {formatTimestamp(c.start_time)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ff-text)] mt-1">{c.content}</p>
                  <p className="text-[11px] text-[var(--ff-text-muted)] line-clamp-1 mt-1 italic">
                    &ldquo;{c.segment_text}&rdquo;
                  </p>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {bookmarks.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] text-center py-8">
                No highlighted lines yet.
              </p>
            ) : (
              bookmarks.map((b) => (
                <button
                  key={b.id}
                  onClick={() => onSeek(b.start_time)}
                  className="w-full text-left rounded-xl border border-amber-400/40 bg-amber-500/5 p-3 hover:border-[var(--ff-accent)] transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[var(--ff-text)]">{b.speaker_name}</span>
                    <span className="font-mono text-[var(--ff-accent)]">
                      {formatTimestamp(b.start_time)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ff-text-secondary)] mt-1">{b.text}</p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
