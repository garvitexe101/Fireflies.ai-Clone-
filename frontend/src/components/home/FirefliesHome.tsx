"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Calendar,
  Clock,
  ChevronRight,
  Send,
  CheckSquare,
  Loader2,
  Bot,
  Play,
  Square,
  Mail,
  X,
  Info,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  formatDuration,
  formatMeetingDate,
  formatTimestamp,
  getInitials,
  platformLabel,
} from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import { CreateMeetingModal } from "@/components/modals/CreateMeetingModal";
import { FormattedOutput } from "@/components/ui/FormattedOutput";
import type {
  AskFredCitation,
  GlobalTaskItem,
  MeetingListItem,
  SkillOutput,
} from "@/types/meeting";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  citations?: AskFredCitation[];
}

const UPCOMING_CALENDAR = [
  {
    id: "cal-1",
    title: "Design Partner Weekly Check-In: FinTech Alpha",
    time: "Today · 3:00 PM – 3:45 PM",
    platform: "Google Meet",
    attendees: ["Alex Rivera", "Elena Vance", "Samira Khan"],
  },
  {
    id: "cal-2",
    title: "Sprint 15 Backend & Infrastructure Triage",
    time: "Tomorrow · 10:30 AM – 11:15 AM",
    platform: "Zoom",
    attendees: ["Jordan Brooks", "Maya Lin", "Alex Rivera"],
  },
  {
    id: "cal-3",
    title: "Q4 Board Deck Metrics Dry-Run",
    time: "Thu · 1:00 PM – 2:00 PM",
    platform: "Microsoft Teams",
    attendees: ["Alex Rivera", "Devon Brooks", "Priya Patel"],
  },
];

function getTimeGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return "Good Morning";
  if (hr < 17) return "Good Afternoon";
  return "Good Evening";
}

export function FirefliesHome() {
  const router = useRouter();
  const { toast } = useApp();

  const [greeting, setGreeting] = useState("Welcome back");
  const [userName, setUserName] = useState("Workspace");
  const [tab, setTab] = useState<"recent" | "upcoming" | "feed">("recent");
  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [tasks, setTasks] = useState<GlobalTaskItem[]>([]);
  const [skillOutputs, setSkillOutputs] = useState<SkillOutput[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const [playingBrief, setPlayingBrief] = useState(false);
  const [showPrepCard, setShowPrepCard] = useState(false);

  const [autoJoinMap, setAutoJoinMap] = useState<Record<string, boolean>>({
    "cal-1": true,
    "cal-2": true,
    "cal-3": false,
  });

  // Floating Bottom AskFred Drawer
  const [askExpanded, setAskExpanded] = useState(false);
  const [askInput, setAskInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);

  useEffect(() => {
    setGreeting(getTimeGreeting());
    Promise.all([
      api.listMeetings({ sort: "newest" }),
      api.listAllTasks(),
      api.listSkillOutputs(),
      api.me().catch(() => null),
    ])
      .then(([mList, tList, oList, me]) => {
        setMeetings(mList);
        setTasks(tList);
        setSkillOutputs(oList);
        if (me?.name) setUserName(me.name);
      })
      .catch(() => toast("Could not load workspace", "Check backend server status.", "error"))
      .finally(() => setLoading(false));
  }, [toast]);

  const openTasks = tasks.filter((t) => !t.is_completed);

  const handleToggleDailyBrief = () => {
    if (playingBrief) {
      window.speechSynthesis?.cancel();
      setPlayingBrief(false);
      return;
    }
    const latest = meetings[0];
    const summaryText = latest
      ? `Daily Brief for ${userName}. You have ${openTasks.length} open action items across ${meetings.length} recent calls. Latest call: ${latest.title}. ${latest.summary_preview}`
      : "Daily Brief ready. Upload or record a meeting to hear your briefing.";

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(summaryText);
      utter.rate = 1.05;
      utter.onend = () => setPlayingBrief(false);
      utter.onerror = () => setPlayingBrief(false);
      window.speechSynthesis.speak(utter);
      setPlayingBrief(true);
    } else {
      toast("Daily Brief", summaryText, "info");
    }
  };

  const handleGlobalAsk = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || asking) return;
    setAskExpanded(true);
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setAskInput("");
    setAsking(true);
    try {
      const res = await api.askFredGlobal(q);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, citations: res.citations },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "AskFred could not reach the server." },
      ]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <AppShell pageTitle="Home" onNewMeetingClick={() => setCreateOpen(true)}>
      <div className="pb-24">
        {/* Authentic Fireflies Pastel Gradient Hero Banner */}
        <div className="border-b border-[var(--ff-border)] bg-gradient-to-r from-[#EBF4FF] via-[#F4F3FF] to-[#FFF2EB] dark:from-[#1B1530] dark:via-[#22193E] dark:to-[#291A30] px-4 lg:px-8 py-6">
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[var(--ff-text)] tracking-tight">
                  {greeting}, {userName}
                </h2>
                <div className="flex items-center gap-2 mt-1 text-xs text-[var(--ff-text-secondary)]">
                  <span className="font-semibold flex items-center gap-1">
                    Personal Assistant
                    <Info className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
                  </span>
                  <span>·</span>
                  <Link
                    href="/settings"
                    className="text-[var(--ff-accent)] font-semibold hover:underline"
                  >
                    Manage
                  </Link>
                </div>
              </div>

              <Link
                href="/meetings"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[var(--ff-surface)] border border-[var(--ff-border)] px-3 py-1.5 text-xs font-semibold text-[var(--ff-text)] hover:border-[var(--ff-accent)] shadow-xs transition"
              >
                All Meetings
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* 3 Personal Assistant Glassmorphic Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* 1. Daily Brief */}
              <div className="rounded-xl border border-white/80 dark:border-[var(--ff-border)] bg-[var(--ff-surface)]/90 backdrop-blur-xs p-4 shadow-xs flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--ff-text)]">Daily Brief</h3>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5 line-clamp-2">
                      Audio recap of {meetings.length} recent calls &amp; key takeaways
                    </p>
                  </div>
                  <button
                    onClick={handleToggleDailyBrief}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--ff-lavender)] hover:bg-[var(--ff-lavender-hover)] text-[var(--ff-accent)] text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {playingBrief ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        Listen
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--ff-text-secondary)] truncate">
                  Latest: {meetings[0]?.title || "Ready to play"}
                </p>
              </div>

              {/* 2. Meeting Prep */}
              <button
                onClick={() => setShowPrepCard((v) => !v)}
                className="text-left rounded-xl border border-white/80 dark:border-[var(--ff-border)] bg-[var(--ff-surface)]/90 backdrop-blur-xs p-4 shadow-xs flex flex-col justify-between gap-3 hover:border-[var(--ff-accent)] transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--ff-text)]">Meeting Prep</h3>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5 line-clamp-2">
                      Next: {UPCOMING_CALENDAR[0].title}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#15B79E]/15 text-[#15B79E] text-[10px] font-bold shrink-0">
                    Today 3 PM
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[var(--ff-accent)]">
                  {showPrepCard ? "Hide prep talking points ↑" : "View talking points & context →"}
                </p>
              </button>

              {/* 3. Tasks */}
              <Link
                href="/tasks"
                className="rounded-xl border border-white/80 dark:border-[var(--ff-border)] bg-[var(--ff-surface)]/90 backdrop-blur-xs p-4 shadow-xs flex flex-col justify-between gap-3 hover:border-[var(--ff-accent)] transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--ff-text)]">Tasks</h3>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                      {openTasks.length} open action items assigned
                    </p>
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-[var(--ff-lavender)] text-[var(--ff-accent)] flex items-center justify-center shrink-0">
                    <CheckSquare className="w-4 h-4" />
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[var(--ff-accent)] truncate">
                  {openTasks[0]?.text || "All tasks completed"}
                </p>
              </Link>
            </div>

            {showPrepCard ? (
              <div className="rounded-xl border border-[var(--ff-lavender-border)] bg-[var(--ff-surface)] p-4 text-xs space-y-1.5">
                <p className="font-bold text-[var(--ff-text)]">
                  AskFred Prep Brief — {UPCOMING_CALENDAR[0].title}
                </p>
                <ul className="list-disc pl-4 text-[var(--ff-text-secondary)] space-y-1">
                  <li>
                    Share Q4 P95 latency improvement (1.8s → 640ms) from your latest product sync.
                  </li>
                  <li>
                    Confirm SOC2 Type II documentation readiness and CRM webhook rollout timeline.
                  </li>
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        {/* Main Single-Column Fireflies Feed */}
        <div className="max-w-5xl mx-auto px-4 lg:px-8 py-5 space-y-4">
          {/* Email Assistant Callout Strip */}
          <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
            <span className="flex items-center gap-2 text-[var(--ff-text-secondary)]">
              <Mail className="w-4 h-4 text-[var(--ff-accent)] shrink-0" />
              <span>
                <strong>Email Assistant:</strong> Connect Gmail or Outlook to auto-draft follow-ups
                after every meeting.
              </span>
            </span>
            <Link
              href="/integrations"
              className="text-[var(--ff-accent)] font-semibold hover:underline shrink-0"
            >
              Connect →
            </Link>
          </div>

          {/* Clean Tabbed Feed Card: Recent | Upcoming | AI Feed */}
          <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] overflow-hidden">
            <div className="px-5 pt-3 border-b border-[var(--ff-border)] flex items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                {[
                  { id: "recent" as const, label: "Recent" },
                  { id: "upcoming" as const, label: `Upcoming (${UPCOMING_CALENDAR.length})` },
                  { id: "feed" as const, label: `AI Feed (${skillOutputs.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`pb-2.5 text-[13px] font-semibold border-b-2 transition cursor-pointer ${
                      tab === t.id
                        ? "border-[var(--ff-accent)] text-[var(--ff-accent)]"
                        : "border-transparent text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <Link
                href="/meetings"
                className="text-xs font-semibold text-[var(--ff-accent)] hover:underline pb-2.5"
              >
                See all meetings →
              </Link>
            </div>

            {tab === "recent" ? (
              <div className="divide-y divide-[var(--ff-border)]">
                {loading ? (
                  <div className="p-6 space-y-2.5">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-12 rounded-lg bg-[var(--ff-surface-muted)] animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  meetings.map((m) => (
                    <Link
                      key={m.id}
                      href={`/meetings/${m.id}`}
                      className="group flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--ff-bg)] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          style={{
                            backgroundColor: m.participants[0]?.avatar_color || "#6938EF",
                          }}
                          className="w-8 h-8 rounded-lg text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                        >
                          {getInitials(m.host_name || m.title)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--ff-text)] group-hover:text-[var(--ff-accent)] truncate">
                            {m.title}
                          </h3>
                          <p className="text-xs text-[var(--ff-text-muted)] mt-0.5 truncate">
                            {formatMeetingDate(m.meeting_date)} ·{" "}
                            {formatDuration(m.duration_seconds)} · {platformLabel(m.platform)} ·{" "}
                            {m.host_name}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {m.channel_name ? (
                          <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-[var(--ff-lavender)] text-[var(--ff-accent)] text-[11px] font-medium">
                            # {m.channel_name}
                          </span>
                        ) : null}
                        <ChevronRight className="w-4 h-4 text-[var(--ff-text-muted)] group-hover:text-[var(--ff-accent)]" />
                      </div>
                    </Link>
                  ))
                )}
              </div>
            ) : tab === "upcoming" ? (
              <div className="divide-y divide-[var(--ff-border)]">
                {UPCOMING_CALENDAR.map((ev) => {
                  const enabled = autoJoinMap[ev.id] ?? true;
                  return (
                    <div
                      key={ev.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[var(--ff-lavender)] text-[var(--ff-accent)] flex items-center justify-center shrink-0">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--ff-text)] truncate">
                            {ev.title}
                          </h3>
                          <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                            {ev.time} · {ev.platform}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setAutoJoinMap((prev) => ({ ...prev, [ev.id]: !enabled }));
                          toast(
                            !enabled ? "Fred Auto-Join Enabled" : "Fred Auto-Join Paused",
                            `Calendar preference updated for "${ev.title}".`,
                            "info",
                          );
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer shrink-0 ${
                          enabled
                            ? "bg-[#15B79E]/10 border-[#15B79E]/30 text-[#15B79E]"
                            : "bg-[var(--ff-surface-muted)] border-[var(--ff-border)] text-[var(--ff-text-muted)]"
                        }`}
                      >
                        <Bot className="w-3.5 h-3.5" />
                        {enabled ? "Auto-join ON" : "Auto-join OFF"}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-[var(--ff-border)]">
                {skillOutputs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">
                    No AI Skill outputs yet. Run an AI Skill from any Meeting Notepad or AI Apps.
                  </div>
                ) : (
                  skillOutputs.map((out) => (
                    <div key={out.id} className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--ff-lavender)] text-[var(--ff-accent)] text-xs font-semibold">
                          <Sparkles className="w-3 h-3" />
                          {out.skill_name}
                        </span>
                        {out.meeting_title ? (
                          <Link
                            href={`/meetings/${out.meeting_id}`}
                            className="text-xs font-semibold text-[var(--ff-accent)] hover:underline"
                          >
                            {out.meeting_title} →
                          </Link>
                        ) : null}
                      </div>
                      <div className="bg-[var(--ff-bg)] rounded-xl p-3 border border-[var(--ff-border)]">
                        <FormattedOutput content={out.content} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom-Centered Floating AskFred Bar (Exact Fireflies Home Pattern) */}
      <div className="no-print fixed bottom-4 left-0 md:left-[196px] right-0 z-30 px-4 pointer-events-none">
        <div className="max-w-2xl mx-auto pointer-events-auto">
          {askExpanded && (messages.length > 0 || asking) ? (
            <div className="mb-2 rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl overflow-hidden max-h-80 flex flex-col">
              <div className="px-4 py-2 border-b border-[var(--ff-border)] flex items-center justify-between text-xs font-semibold text-[var(--ff-text)]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
                  AskFred Assistant
                </span>
                <button
                  onClick={() => setAskExpanded(false)}
                  className="p-1 text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`rounded-xl p-2.5 text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "bg-[var(--ff-accent)] text-white ml-10"
                        : "bg-[var(--ff-bg)] border border-[var(--ff-border)] text-[var(--ff-text)] mr-6"
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.content}</p>
                    {msg.citations && msg.citations.length > 0 ? (
                      <div className="mt-2 pt-2 border-t border-[var(--ff-border)] space-y-1">
                        {msg.citations.map((c, idx) => (
                          <Link
                            key={`${c.segment_id}-${idx}`}
                            href={`/meetings/${c.meeting_id || 1}?t=${Math.floor(c.start_time)}`}
                            className="flex items-center justify-between rounded bg-[var(--ff-surface)] px-2 py-1 text-[11px] border border-[var(--ff-border)] hover:border-[var(--ff-accent)]"
                          >
                            <span className="truncate font-semibold text-[var(--ff-accent)]">
                              {c.meeting_title || c.speaker_name}
                            </span>
                            <span className="font-mono text-[var(--ff-text-muted)] ml-2 shrink-0">
                              <Clock className="w-2.5 h-2.5 inline mr-0.5" />
                              {formatTimestamp(c.start_time)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
                {asking ? (
                  <div className="flex items-center gap-2 text-xs text-[var(--ff-text-muted)]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ff-accent)]" />
                    AskFred is searching your meetings...
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleGlobalAsk(askInput);
            }}
            className="flex items-center gap-2 rounded-2xl border border-[var(--ff-lavender-border)] bg-[var(--ff-surface)] shadow-xl px-3.5 py-2"
          >
            <Sparkles className="w-4 h-4 text-[var(--ff-accent)] shrink-0" />
            <input
              type="text"
              value={askInput}
              onChange={(e) => setAskInput(e.target.value)}
              onFocus={() => {
                if (messages.length > 0) setAskExpanded(true);
              }}
              placeholder="Ask Fred anything across your meetings..."
              className="flex-1 bg-transparent text-xs text-[var(--ff-text)] focus:outline-none"
            />
            <div className="hidden sm:flex items-center gap-1">
              {["My action items", "Latency metrics"].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleGlobalAsk(chip)}
                  className="px-2 py-1 rounded-full bg-[var(--ff-lavender)] hover:bg-[var(--ff-lavender-hover)] text-[var(--ff-accent)] text-[10px] font-semibold cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={asking || !askInput.trim()}
              className="p-1.5 rounded-xl bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white disabled:opacity-50 cursor-pointer"
              aria-label="Send to AskFred"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>

      <CreateMeetingModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => router.push(`/meetings/${created.id}`)}
      />
    </AppShell>
  );
}
