"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Download,
  Pencil,
  Trash2,
  Video,
  Search,
  BookOpen,
  AudioLines,
  MessageSquare,
  Bookmark,
  Share2,
  Link2,
  Eye,
  Hash,
  Sparkles,
  Send,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";
import { AppShell } from "@/components/layout/AppShell";
import { EditMeetingModal } from "@/components/modals/EditMeetingModal";
import {
  ExportMeetingModal,
  ShareMeetingModal,
  type SharePrivacy,
} from "@/components/notepad/NotepadModals";
import {
  SmartAskPanel,
  type AiFilterType,
  type RailSection,
} from "@/components/notepad/SmartAskPanel";
import { SummaryPanel } from "@/components/notepad/SummaryPanel";
import { TranscriptPanel } from "@/components/notepad/TranscriptPanel";
import { MediaPlayerBar } from "@/components/notepad/MediaPlayerBar";
import type { AISkill, MeetingDetail, TopicTracker } from "@/types/meeting";

interface MeetingNotepadProps {
  meetingId: number;
}

export function MeetingNotepad({ meetingId }: MeetingNotepadProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useApp();

  const [meeting, setMeeting] = useState<MeetingDetail | null>(null);
  const [skills, setSkills] = useState<AISkill[]>([]);
  const [trackers, setTrackers] = useState<TopicTracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [railOpen, setRailOpen] = useState(true);
  const [railSection, setRailSection] = useState<RailSection>("smart");
  const [showVideoStage, setShowVideoStage] = useState(false);

  const [selectedSpeaker, setSelectedSpeaker] = useState("");
  const [activeAiFilter, setActiveAiFilter] = useState<AiFilterType>("");
  const [activeTrackerKeyword, setActiveTrackerKeyword] = useState("");
  const [queuedAskPrompt, setQueuedAskPrompt] = useState<{ id: number; text: string } | null>(
    null
  );

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [pushMenuOpen, setPushMenuOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [sharePrivacy, setSharePrivacy] = useState<SharePrivacy>("team");

  const initialT = Number(searchParams.get("t") || 0);
  const initialQuery = searchParams.get("q") || "";
  const [currentTime, setCurrentTime] = useState(Number.isFinite(initialT) ? initialT : 0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [skipSilence, setSkipSilence] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastToneSegRef = useRef<number>(-1);

  const loadMeeting = useCallback(async () => {
    try {
      const [data, skillList, trackerList] = await Promise.all([
        api.getMeeting(meetingId),
        api.listSkills(),
        api.listTopicTrackers(),
      ]);
      setMeeting(data);
      setSkills(skillList);
      setTrackers(trackerList);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Meeting not found");
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    loadMeeting();
  }, [loadMeeting]);

  useEffect(() => {
    const tParam = Number(searchParams.get("t"));
    if (!Number.isNaN(tParam) && tParam > 0) {
      setCurrentTime(tParam);
    }
  }, [searchParams]);

  const totalDuration = useMemo(() => {
    if (!meeting) return 60;
    const maxSegEnd = meeting.transcript_segments.reduce(
      (max, s) => Math.max(max, s.end_time),
      0
    );
    return Math.max(meeting.duration_seconds || 0, Math.ceil(maxSegEnd), 30);
  }, [meeting]);

  const activeSegment = useMemo(() => {
    if (!meeting) return undefined;
    return meeting.transcript_segments.find(
      (s) => currentTime >= s.start_time && currentTime < s.end_time
    );
  }, [meeting, currentTime]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        let next = prev + 0.25 * playbackRate;
        if (skipSilence && meeting) {
          const inSeg = meeting.transcript_segments.some(
            (s) => next >= s.start_time && next <= s.end_time
          );
          if (!inSeg) {
            const upcoming = meeting.transcript_segments.find((s) => s.start_time > next);
            if (upcoming) next = upcoming.start_time;
          }
        }
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
    }, 250);
    return () => clearInterval(interval);
  }, [isPlaying, playbackRate, totalDuration, skipSilence, meeting]);

  useEffect(() => {
    if (!isPlaying || isMuted || !activeSegment) return;
    if (lastToneSegRef.current === activeSegment.id) return;
    lastToneSegRef.current = activeSegment.id;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 380 + (activeSegment.id % 5) * 40;
      gain.gain.setValueAtTime(0.015, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    } catch {
      // ignore audio context restrictions
    }
  }, [isPlaying, isMuted, activeSegment]);

  const handleSeek = useCallback(
    (seconds: number) => {
      setCurrentTime(Math.max(0, Math.min(seconds, totalDuration)));
    },
    [totalDuration]
  );

  const handleToggleStar = async () => {
    if (!meeting) return;
    try {
      await api.updateMeeting(meeting.id, { is_starred: !meeting.is_starred });
      await loadMeeting();
    } catch {
      toast("Error", "Could not update favorite status.", "error");
    }
  };

  const handleDeleteMeeting = async () => {
    if (!meeting) return;
    try {
      await api.deleteMeeting(meeting.id);
      toast("Meeting deleted", `"${meeting.title}" has been removed.`);
      router.push("/meetings");
    } catch {
      toast("Delete failed", "Could not delete meeting.", "error");
    }
  };

  const selectRailSection = (sec: RailSection) => {
    if (railOpen && railSection === sec) {
      setRailOpen(false);
    } else {
      setRailSection(sec);
      setRailOpen(true);
    }
  };

  if (loading) {
    return (
      <AppShell pageTitle="Meeting Notepad" defaultCollapsedSidebar>
        <div className="max-w-[1600px] mx-auto p-6 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="h-96 rounded-xl bg-[var(--ff-surface)] border border-[var(--ff-border)] animate-pulse" />
            <div className="h-96 rounded-xl bg-[var(--ff-surface)] border border-[var(--ff-border)] animate-pulse" />
            <div className="h-96 rounded-xl bg-[var(--ff-surface)] border border-[var(--ff-border)] animate-pulse" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !meeting) {
    return (
      <AppShell pageTitle="Meeting Not Found" defaultCollapsedSidebar>
        <div className="max-w-xl mx-auto mt-16 rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-8 text-center">
          <h2 className="text-lg font-bold text-[var(--ff-text)]">Meeting Not Found</h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1">{error}</p>
          <Link
            href="/meetings"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--ff-accent)] text-white px-4 py-2 text-sm font-semibold"
          >
            Back to Meetings
          </Link>
        </div>
      </AppShell>
    );
  }

  const totalComments = meeting.transcript_segments.reduce(
    (sum, s) => sum + s.comments.length,
    0
  );

  const breadcrumbNode = (
    <div className="flex items-center gap-1.5 text-xs min-w-0">
      <Link
        href={meeting.channel_id ? `/meetings?channel=${meeting.channel_id}` : "/meetings"}
        className="inline-flex items-center gap-1 font-semibold text-[var(--ff-accent)] hover:underline shrink-0"
      >
        <Hash className="w-3.5 h-3.5" />
        {meeting.channel?.name || "My Meetings"}
      </Link>
      <span className="text-[var(--ff-text-muted)]">/</span>
      <span className="font-bold text-[var(--ff-text)] truncate max-w-[180px] sm:max-w-[260px]">
        {meeting.title}
      </span>
    </div>
  );

  const handleSavePrivacy = async (nextPrivacy: SharePrivacy) => {
    if (!meeting) return;
    setSharePrivacy(nextPrivacy);
    try {
      await api.updateMeeting(meeting.id, { is_shared: nextPrivacy !== "private" });
      await loadMeeting();
      toast(
        "Sharing updated",
        nextPrivacy === "private"
          ? "Restricted to invited participants."
          : `Link access set to ${nextPrivacy}.`
      );
    } catch {
      toast("Update failed", "Could not change meeting sharing mode.", "error");
    }
  };

  const headerActionsNode = (
    <div className="flex items-center gap-1.5">
      <span className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--ff-bg)] border border-[var(--ff-border)] text-[11px] text-[var(--ff-text-muted)]">
        <Eye className="w-3 h-3" />1 View
      </span>

      <button
        onClick={() => {
          setSharePrivacy(meeting.is_shared ? "team" : "private");
          setShareModalOpen(true);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--ff-lavender)] hover:bg-[var(--ff-lavender-hover)] text-[var(--ff-accent)] text-xs font-semibold cursor-pointer"
      >
        <Share2 className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Share</span>
        <Link2 className="w-3 h-3 opacity-80" />
      </button>

      {/* Push to Connected CRM / Workspace Apps */}
      <div className="relative">
        <button
          onClick={() => setPushMenuOpen((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] text-xs font-semibold text-[var(--ff-text)] hover:border-[var(--ff-accent)] cursor-pointer"
        >
          <Send className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
          <span className="hidden xl:inline">Push to Apps</span>
        </button>
        {pushMenuOpen ? (
          <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-1.5 z-50 text-xs">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
              Send Summary &amp; Tasks To
            </p>
            {[
              { name: "Slack", dest: "#product-updates" },
              { name: "HubSpot CRM", dest: "Deal Activity Note" },
              { name: "Salesforce", dest: "Account Timeline" },
              { name: "Notion", dest: "Engineering Wiki" },
              { name: "Linear", dest: "Create Follow-up Issues" },
            ].map((target) => (
              <button
                key={target.name}
                onClick={() => {
                  setPushMenuOpen(false);
                  toast(`Pushed to ${target.name}`, `Delivered meeting recap & tasks to ${target.dest}.`);
                }}
                className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-[var(--ff-surface-muted)] cursor-pointer"
              >
                <span className="font-semibold text-[var(--ff-text)]">{target.name}</span>
                <span className="text-[10px] text-[var(--ff-text-muted)]">{target.dest}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <button
        onClick={() => setExportModalOpen(true)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] text-xs font-semibold text-[var(--ff-text)] hover:border-[var(--ff-accent)] cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden lg:inline">Export</span>
      </button>

      <button
        onClick={() => setEditModalOpen(true)}
        className="p-1.5 rounded-lg border border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
        title="Edit meeting metadata"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>

      <button
        onClick={handleDeleteMeeting}
        className="p-1.5 rounded-lg border border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:text-[#FE5858] hover:border-[#FE5858]/40 cursor-pointer"
        title="Delete meeting"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <AppShell
      breadcrumb={breadcrumbNode}
      headerActions={headerActionsNode}
      defaultCollapsedSidebar
    >
      <div className="flex flex-col min-h-[calc(100vh-3.25rem)]">
        {/* Optional Synced Video Stage */}
        {showVideoStage ? (
          <div className="no-print bg-[#100730] text-white px-6 py-3.5 border-b border-[var(--ff-border)]">
            <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[var(--ff-accent)]/30 border border-[var(--ff-lavender-border)] flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5 text-[#EEA2FD]" />
                </div>
                <div>
                  <p className="text-xs font-bold">
                    {activeSegment
                      ? `${activeSegment.speaker_name} speaking (${formatTimestamp(activeSegment.start_time)})`
                      : meeting.title}
                  </p>
                  <p className="text-xs text-purple-200 mt-0.5 line-clamp-1">
                    {activeSegment
                      ? `"${activeSegment.text}"`
                      : "Synced video placeholder stage — scrub the bottom player bar to step through speaker moments."}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-purple-200 shrink-0">
                <Sparkles className="w-3 h-3" />
                Video Preview
              </span>
            </div>
          </div>
        ) : null}

        {/* 4-Part Fireflies Notepad Workspace: 44px Rail + Smart Search + Notes + AskFred/Transcript */}
        <div className="flex-1 max-w-[1660px] w-full mx-auto px-3 lg:px-4 py-3 flex gap-3 items-stretch">
          {/* Far-Left 44px Notepad Icon Rail */}
          <div className="no-print hidden sm:flex flex-col items-center gap-1.5 w-11 shrink-0 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] py-2.5 lg:h-[calc(100vh-8rem)]">
            {[
              { id: "smart" as const, icon: Search, label: "Smart Search" },
              { id: "soundbites" as const, icon: AudioLines, label: "Soundbites" },
              { id: "comments" as const, icon: MessageSquare, label: "Comments" },
              { id: "bookmarks" as const, icon: Bookmark, label: "Bookmarks" },
            ].map((item) => {
              const Icon = item.icon;
              const active = railOpen && railSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => selectRailSection(item.id)}
                  title={item.label}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
                    active
                      ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                      : "text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] hover:text-[var(--ff-text)]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
            <div className="mt-auto pt-2 border-t border-[var(--ff-border)]">
              <button
                onClick={() => setRailOpen((v) => !v)}
                title="Toggle Smart Search drawer"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col lg:flex-row gap-3 items-stretch">
            {railOpen ? (
              <SmartAskPanel
                section={railSection}
                participants={meeting.participants}
                segments={meeting.transcript_segments}
                sentiment={meeting.summary?.sentiment_score}
                topicTrackers={trackers}
                selectedSpeaker={selectedSpeaker}
                activeAiFilter={activeAiFilter}
                activeTrackerKeyword={activeTrackerKeyword}
                onSelectSpeaker={setSelectedSpeaker}
                onSelectAiFilter={setActiveAiFilter}
                onSelectTrackerKeyword={setActiveTrackerKeyword}
                onSeek={(s) => {
                  handleSeek(s);
                  setIsPlaying(true);
                }}
                onRefresh={loadMeeting}
                onClose={() => setRailOpen(false)}
              />
            ) : null}

            <div className="flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-6 min-w-0">
                <SummaryPanel
                  meetingId={meeting.id}
                  meetingTitle={meeting.title}
                  meetingDate={meeting.meeting_date}
                  durationSeconds={totalDuration}
                  platform={meeting.platform}
                  hostName={meeting.host_name}
                  summary={meeting.summary}
                  actionItems={meeting.action_items}
                  participants={meeting.participants}
                  skills={skills}
                  skillOutputs={meeting.skill_outputs || []}
                  currentTime={currentTime}
                  showVideoStage={showVideoStage}
                  onToggleVideoStage={() => setShowVideoStage((v) => !v)}
                  onSeek={(s) => {
                    handleSeek(s);
                    setIsPlaying(true);
                  }}
                  onAskFredDraft={(prompt) =>
                    setQueuedAskPrompt({ id: Date.now(), text: prompt })
                  }
                  onRefresh={loadMeeting}
                />
              </div>

              <div className="lg:col-span-6 min-w-0">
                <TranscriptPanel
                  meetingId={meeting.id}
                  segments={meeting.transcript_segments}
                  participants={meeting.participants}
                  skills={skills}
                  currentTime={currentTime}
                  selectedSpeaker={selectedSpeaker}
                  activeAiFilter={activeAiFilter}
                  activeTrackerKeyword={activeTrackerKeyword}
                  initialQuery={initialQuery}
                  queuedAskPrompt={queuedAskPrompt}
                  onClearSpeaker={() => setSelectedSpeaker("")}
                  onSeek={(s) => {
                    handleSeek(s);
                    setIsPlaying(true);
                  }}
                  onRefresh={loadMeeting}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Slim Fireflies Audio Player Bar */}
        <MediaPlayerBar
          meetingId={meeting.id}
          duration={totalDuration}
          currentTime={currentTime}
          isPlaying={isPlaying}
          playbackRate={playbackRate}
          isMuted={isMuted}
          skipSilence={skipSilence}
          isStarred={meeting.is_starred}
          commentCount={totalComments}
          segments={meeting.transcript_segments}
          activeSpeaker={activeSegment?.speaker_name}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={handleSeek}
          onChangeRate={setPlaybackRate}
          onToggleMute={() => setIsMuted((m) => !m)}
          onToggleSkipSilence={() => setSkipSilence((s) => !s)}
          onToggleStar={handleToggleStar}
          onOpenComments={() => {
            setRailSection("comments");
            setRailOpen(true);
          }}
        />
      </div>

      <EditMeetingModal
        open={editModalOpen}
        meeting={meeting}
        onClose={() => setEditModalOpen(false)}
        onSaved={loadMeeting}
      />

      <ShareMeetingModal
        open={shareModalOpen}
        privacy={sharePrivacy}
        onChangePrivacy={handleSavePrivacy}
        onClose={() => setShareModalOpen(false)}
      />

      <ExportMeetingModal
        open={exportModalOpen}
        meeting={meeting}
        onClose={() => setExportModalOpen(false)}
      />
    </AppShell>
  );
}
