"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  Hash,
  Filter,
  Calendar,
  ArrowUp,
  ArrowDown,
  Info,
  ChevronDown,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatDuration, getInitials } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import type { AnalyticsOverview, Channel } from "@/types/meeting";

function DeltaBadge({ value, invertGood = false }: { value: number; invertGood?: boolean }) {
  const isUp = value >= 0;
  const isGood = invertGood ? !isUp : isUp;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
        isGood ? "text-[#15B79E]" : "text-[#FE5858]"
      }`}
    >
      {Math.abs(value)}%{isUp ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
    </span>
  );
}

const DATE_RANGES = [
  { days: 30, label: "Last 30 days" },
  { days: 7, label: "Last 7 days" },
  { days: 1, label: "Today" },
  { days: 365, label: "All time" },
];

export default function AnalyticsPage() {
  const { toast } = useApp();
  const [tab, setTab] = useState<"team" | "topics">("team");
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);

  const [days, setDays] = useState(30);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [speakerFilter, setSpeakerFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState<string>("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [analyticsData, chList] = await Promise.all([
        api.getAnalytics({
          days,
          speaker: speakerFilter || undefined,
          channel_id: channelFilter ? Number(channelFilter) : undefined,
        }),
        api.listChannels(),
      ]);
      setData(analyticsData);
      setChannels(chList);
    } catch {
      toast("Error", "Could not load conversation analytics.", "error");
    } finally {
      setLoading(false);
    }
  }, [days, speakerFilter, channelFilter, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      [
        "Speaker",
        "Conversations",
        "Prev Conversations",
        "Talk Time (sec)",
        "Word Count",
        "Avg WPM",
      ],
      ...data.speaker_stats.map((s) => [
        s.name,
        String(s.conversations),
        String(s.prev_conversations),
        String(s.talk_time_seconds),
        String(s.word_count),
        String(s.avg_wpm),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fireflies-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Exported CSV", "Analytics report downloaded.");
  };

  const maxConvos = Math.max(
    1,
    ...(data?.speaker_stats.flatMap((s) => [s.conversations, s.prev_conversations]) || [1]),
  );
  const maxTalk = Math.max(
    1,
    ...(data?.speaker_stats.flatMap((s) => [s.talk_time_seconds, s.prev_talk_time_seconds]) || [1]),
  );

  const avgConvoPerTeammate = data?.speaker_stats.length
    ? data.speaker_stats.reduce((s, sp) => s + sp.conversations, 0) / data.speaker_stats.length
    : 0;
  const avgTalkPerTeammate = data?.speaker_stats.length
    ? data.speaker_stats.reduce((s, sp) => s + sp.talk_time_seconds, 0) / data.speaker_stats.length
    : 0;

  const avgConvoPct = Math.min(92, Math.max(8, (avgConvoPerTeammate / maxConvos) * 100));
  const avgTalkPct = Math.min(92, Math.max(8, (avgTalkPerTeammate / maxTalk) * 100));

  const currentRangeLabel = DATE_RANGES.find((r) => r.days === days)?.label || "Last 30 days";

  return (
    <AppShell pageTitle="Analytics">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-7 py-5 space-y-5">
        {/* Top Fireflies Analytics Header Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-5 border-b border-[var(--ff-border)] sm:border-b-0">
            {[
              { id: "team" as const, label: "Team Insights" },
              { id: "topics" as const, label: "Topics Insights" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`pb-2 sm:py-1.5 px-1 text-[13px] font-semibold border-b-2 transition cursor-pointer ${
                  tab === t.id
                    ? "border-[var(--ff-accent)] text-[var(--ff-accent)]"
                    : "border-transparent text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] hover:border-[var(--ff-accent)] text-xs font-semibold text-[var(--ff-text)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
              Export
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setFiltersOpen((v) => !v);
                  setDateMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  speakerFilter || channelFilter
                    ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                    : "border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text)]"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                Filters
              </button>

              {filtersOpen ? (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-3 z-40 space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--ff-text-muted)] mb-1">
                      Speaker
                    </label>
                    <select
                      value={speakerFilter}
                      onChange={(e) => setSpeakerFilter(e.target.value)}
                      className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] px-2.5 py-1.5 text-xs"
                    >
                      <option value="">All Teammates</option>
                      {data?.speaker_stats.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--ff-text-muted)] mb-1">
                      Channel
                    </label>
                    <select
                      value={channelFilter}
                      onChange={(e) => setChannelFilter(e.target.value)}
                      className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] px-2.5 py-1.5 text-xs"
                    >
                      <option value="">All Channels</option>
                      {channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          # {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-between pt-1">
                    <button
                      onClick={() => {
                        setSpeakerFilter("");
                        setChannelFilter("");
                        setFiltersOpen(false);
                      }}
                      className="text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                    >
                      Reset
                    </button>
                    <button
                      onClick={() => setFiltersOpen(false)}
                      className="px-2.5 py-1 rounded bg-[var(--ff-accent)] text-white font-semibold"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setDateMenuOpen((v) => !v);
                  setFiltersOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] hover:border-[var(--ff-accent)] text-xs font-semibold text-[var(--ff-text)] cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
                {currentRangeLabel}
                <ChevronDown className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
              </button>

              {dateMenuOpen ? (
                <div className="absolute right-0 mt-2 w-44 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-1.5 z-40 text-xs">
                  {DATE_RANGES.map((r) => (
                    <button
                      key={r.days}
                      onClick={() => {
                        setDays(r.days);
                        setDateMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg cursor-pointer ${
                        days === r.days
                          ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                          : "hover:bg-[var(--ff-bg)] text-[var(--ff-text)]"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {loading || !data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] animate-pulse"
              />
            ))}
          </div>
        ) : tab === "team" ? (
          <>
            {/* Top 4 KPI Cards (Inline metric + delta badge + vs previous time period) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  label: "Total number of conversations",
                  value: String(data.total_conversations),
                  delta: data.total_conversations_delta,
                },
                {
                  label: "Avg conversations per teammate",
                  value: String(data.avg_conversations_per_teammate),
                  delta: data.avg_conversations_delta,
                },
                {
                  label: "Total time spent in conversations",
                  value: formatDuration(data.total_duration_seconds),
                  delta: data.total_duration_delta,
                },
                {
                  label: "Avg time spent in conversations",
                  value: formatDuration(data.avg_duration_seconds),
                  delta: data.avg_duration_delta,
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-4"
                >
                  <p className="text-xs font-medium text-[var(--ff-text-muted)]">{card.label}</p>
                  <div className="flex items-baseline gap-2.5 mt-2">
                    <span className="text-[22px] font-bold text-[var(--ff-text)] leading-none">
                      {card.value}
                    </span>
                    <DeltaBadge value={card.delta} />
                  </div>
                  <p className="text-[11px] text-[var(--ff-text-muted)] mt-1.5">
                    vs previous time period
                  </p>
                </div>
              ))}
            </div>

            {/* Side-by-Side Comparison Bar Charts with Vertical Team Average Reference Line */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left Chart: Conversations */}
              <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--ff-text)]">Conversations</h2>
                    <p className="text-[11px] text-[var(--ff-text-muted)]">
                      Data is compared with previous time period
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[var(--ff-text-secondary)]">
                    Teammates: {data.speaker_stats.length}
                  </span>
                </div>

                <div className="relative pt-6 space-y-3">
                  <div className="grid grid-cols-12 items-center text-[10px] text-[var(--ff-text-muted)]">
                    <div className="col-span-4" />
                    <div className="col-span-6 relative">
                      <span
                        style={{ left: `${avgConvoPct}%` }}
                        className="absolute -top-6 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold text-[10px]"
                      >
                        Avg: {avgConvoPerTeammate.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  {data.speaker_stats.slice(0, 6).map((sp) => {
                    const curPct = Math.round((sp.conversations / maxConvos) * 100);
                    const prevPct = Math.round((sp.prev_conversations / maxConvos) * 100);
                    return (
                      <div key={sp.name} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <div className="col-span-4 flex items-center gap-2 min-w-0">
                          <span
                            style={{ backgroundColor: sp.avatar_color }}
                            className="w-6 h-6 rounded-md text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                          >
                            {getInitials(sp.name)}
                          </span>
                          <span className="truncate font-medium text-[var(--ff-text)]">
                            {sp.name}
                          </span>
                        </div>

                        <div className="col-span-6 relative py-1">
                          <div
                            style={{ left: `${avgConvoPct}%` }}
                            className="absolute top-0 bottom-0 border-l border-dashed border-[#6938EF]/55 pointer-events-none z-10"
                          />
                          <div className="space-y-1">
                            <div className="h-2 rounded-full bg-[var(--ff-surface-muted)]/60 overflow-hidden">
                              <div
                                style={{ width: `${curPct}%` }}
                                className="h-full rounded-full bg-[#6938EF]"
                              />
                            </div>
                            <div className="h-1.5 rounded-full bg-transparent overflow-hidden">
                              <div
                                style={{ width: `${prevPct}%` }}
                                className="h-full rounded-full bg-[#D9D6FE] dark:bg-[#6938EF]/35"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="col-span-2 flex items-center justify-end gap-1.5 font-mono text-[11px]">
                          <span className="font-bold text-[var(--ff-text)]">
                            {sp.conversations}
                          </span>
                          <DeltaBadge value={sp.conversations_delta_pct} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Chart: Time spent in conversations */}
              <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--ff-text)]">
                      Time spent in conversations
                    </h2>
                    <p className="text-[11px] text-[var(--ff-text-muted)]">
                      Data is compared with previous time period
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[var(--ff-text-secondary)]">
                    Teammates: {data.speaker_stats.length}
                  </span>
                </div>

                <div className="relative pt-6 space-y-3">
                  <div className="grid grid-cols-12 items-center text-[10px] text-[var(--ff-text-muted)]">
                    <div className="col-span-4" />
                    <div className="col-span-6 relative">
                      <span
                        style={{ left: `${avgTalkPct}%` }}
                        className="absolute -top-6 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold text-[10px]"
                      >
                        Avg: {formatDuration(Math.round(avgTalkPerTeammate))}
                      </span>
                    </div>
                  </div>

                  {data.speaker_stats.slice(0, 6).map((sp) => {
                    const curPct = Math.round((sp.talk_time_seconds / maxTalk) * 100);
                    const prevPct = Math.round((sp.prev_talk_time_seconds / maxTalk) * 100);
                    return (
                      <div key={sp.name} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <div className="col-span-4 flex items-center gap-2 min-w-0">
                          <span
                            style={{ backgroundColor: sp.avatar_color }}
                            className="w-6 h-6 rounded-md text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                          >
                            {getInitials(sp.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--ff-text)]">{sp.name}</p>
                            <p className="text-[10px] text-[var(--ff-text-muted)]">
                              {sp.avg_wpm} WPM
                            </p>
                          </div>
                        </div>

                        <div className="col-span-6 relative py-1">
                          <div
                            style={{ left: `${avgTalkPct}%` }}
                            className="absolute top-0 bottom-0 border-l border-dashed border-[#6938EF]/55 pointer-events-none z-10"
                          />
                          <div className="space-y-1">
                            <div className="h-2 rounded-full bg-[var(--ff-surface-muted)]/60 overflow-hidden">
                              <div
                                style={{ width: `${curPct}%` }}
                                className="h-full rounded-full bg-[#7A5AF8]"
                              />
                            </div>
                            <div className="h-1.5 rounded-full bg-transparent overflow-hidden">
                              <div
                                style={{ width: `${prevPct}%` }}
                                className="h-full rounded-full bg-[#D9D6FE] dark:bg-[#7A5AF8]/35"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="col-span-2 flex items-center justify-end gap-1.5 font-mono text-[11px]">
                          <span className="font-bold text-[var(--ff-text)]">
                            {formatDuration(sp.talk_time_seconds)}
                          </span>
                          <DeltaBadge value={sp.talk_time_delta_pct} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Fireflies Light-Blue Speaker Attribution Notice Banner */}
            <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 px-4 py-2.5 flex items-center gap-2.5 text-xs text-sky-900 dark:text-sky-200">
              <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>
                Any meeting with labelled speaker names will automatically have analytics tracked
                across conversations, including WPM, talk ratios, questions, and monologues.
              </span>
            </div>

            {/* Bottom 4 KPI Cards with Inline Deltas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  label: "Total questions asked",
                  value: String(data.total_questions_asked),
                  delta: data.questions_delta,
                  invertGood: false,
                },
                {
                  label: "Total filler words",
                  value: String(data.total_filler_words),
                  delta: data.fillers_delta,
                  invertGood: true,
                },
                {
                  label: "Total number of monologues",
                  value: String(data.total_monologues),
                  delta: data.monologues_delta,
                  invertGood: true,
                },
                {
                  label: "Longest monologue",
                  value: `${data.longest_monologue_seconds}s`,
                  delta: data.longest_monologue_delta,
                  invertGood: true,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-4"
                >
                  <p className="text-xs font-medium text-[var(--ff-text-muted)]">{stat.label}</p>
                  <div className="flex items-baseline gap-2.5 mt-2">
                    <span className="text-[22px] font-bold text-[var(--ff-text)] leading-none">
                      {stat.value}
                    </span>
                    <DeltaBadge value={stat.delta} invertGood={stat.invertGood} />
                  </div>
                  <p className="text-[11px] text-[var(--ff-text-muted)] mt-1.5">
                    vs previous time period
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* Topics Insights Tab */
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[var(--ff-text)]">Topic Tracker Trends</h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Tracked phrases detected across your meeting library compared to previous
                    period.
                  </p>
                </div>
                <Link
                  href="/settings"
                  className="text-xs font-semibold text-[var(--ff-accent)] hover:underline"
                >
                  Manage Topic Trackers →
                </Link>
              </div>

              <div className="space-y-3">
                {data.topic_tracker_stats.map((tr) => {
                  const maxMentions = Math.max(
                    1,
                    ...data.topic_tracker_stats.map((x) => x.mention_count),
                  );
                  const pct = Math.round((tr.mention_count / maxMentions) * 100);
                  return (
                    <div
                      key={tr.tracker_id}
                      className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[var(--ff-text)] flex items-center gap-2">
                          <Hash className="w-4 h-4" style={{ color: tr.color }} />
                          {tr.title}
                        </span>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="font-mono font-bold text-[var(--ff-text)]">
                            {tr.mention_count} mentions ({tr.meeting_count} meetings)
                          </span>
                          <DeltaBadge value={tr.delta_pct} />
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--ff-surface-muted)] overflow-hidden">
                        <div
                          style={{ width: `${pct}%`, backgroundColor: tr.color }}
                          className="h-full rounded-full"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tr.keywords.map((kw) => (
                          <span
                            key={kw}
                            className="px-2 py-0.5 rounded-full bg-[var(--ff-surface)] border border-[var(--ff-border)] text-[11px] text-[var(--ff-text-muted)]"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
