"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  ChevronUp,
  ChevronDown,
  Highlighter,
  Bookmark,
  MessageSquare,
  Pencil,
  Check,
  X,
  Plus,
  Send,
  Trash2,
  UserCheck,
  Sparkles,
  Replace,
  Clock,
  Loader2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatTimestamp, getInitials } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";
import type { AISkill, AskFredCitation, Participant, TranscriptSegment } from "@/types/meeting";
import type { AiFilterType } from "@/components/notepad/SmartAskPanel";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  citations?: AskFredCitation[];
}

interface TranscriptPanelProps {
  meetingId: number;
  segments: TranscriptSegment[];
  participants: Participant[];
  skills: AISkill[];
  currentTime: number;
  selectedSpeaker: string;
  activeAiFilter: AiFilterType;
  activeTrackerKeyword: string;
  initialQuery?: string;
  queuedAskPrompt?: { id: number; text: string } | null;
  onClearSpeaker: () => void;
  onSeek: (seconds: number) => void;
  onRefresh: () => Promise<void>;
}

const METRICS_RE =
  /\b\d+(?:\.\d+)?%|\$\d+|\b\d+\s?(?:ms|milliseconds|seconds|minutes|hours|seats|days|weeks)\b/i;
const TASKS_RE = /\b(?:will|i'll|we'll|need to|let's|action|follow up|ship|send|draft)\b/i;
const DATES_RE =
  /\b(?:monday|tuesday|wednesday|thursday|friday|tomorrow|today|next week|q[1-4]|month|year)\b/i;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedText(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const regex = new RegExp(`(${escapeRegExp(q)})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    regex.test(part) ? (
      <mark
        key={idx}
        className="rounded bg-[#F4F3FF] dark:bg-purple-500/35 text-[#6938EF] dark:text-purple-200 font-semibold px-0.5 ring-1 ring-[#BDB4FE]"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function TranscriptPanel({
  meetingId,
  segments,
  participants,
  skills,
  currentTime,
  selectedSpeaker,
  activeAiFilter,
  activeTrackerKeyword,
  initialQuery = "",
  queuedAskPrompt,
  onClearSpeaker,
  onSeek,
  onRefresh,
}: TranscriptPanelProps) {
  const { toast } = useApp();
  const [rightTab, setRightTab] = useState<"transcript" | "askfred">("transcript");
  const [expanded, setExpanded] = useState(false);

  // Transcript Search & Find/Replace
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [showReplace, setShowReplace] = useState(false);
  const [replaceText, setReplaceText] = useState("");
  const [matchCursor, setMatchCursor] = useState(0);
  const [autoScroll, setAutoScroll] = useState(true);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [editSpeaker, setEditSpeaker] = useState("");
  const [openCommentsId, setOpenCommentsId] = useState<number | null>(null);
  const [commentText, setCommentText] = useState("");
  const [renamingSpeaker, setRenamingSpeaker] = useState<string | null>(null);
  const [newSpeakerName, setNewSpeakerName] = useState("");
  const [addingSegment, setAddingSegment] = useState(false);
  const [addSpeaker, setAddSpeaker] = useState(participants[0]?.name || "Alex Rivera");
  const [addText, setAddText] = useState("");

  // AskFred Tab state
  const [askInput, setAskInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm AskFred. Ask anything about this meeting, or type / to trigger an AI Skill directly.",
    },
  ]);

  const segmentRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const speakerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    participants.forEach((p) => map.set(p.name, p.avatar_color));
    return map;
  }, [participants]);

  const filteredSegments = useMemo(() => {
    return segments.filter((s) => {
      if (selectedSpeaker && s.speaker_name !== selectedSpeaker) return false;
      if (activeAiFilter === "metrics" && !METRICS_RE.test(s.text)) return false;
      if (activeAiFilter === "tasks" && !TASKS_RE.test(s.text)) return false;
      if (activeAiFilter === "questions" && !s.text.includes("?")) return false;
      if (activeAiFilter === "dates" && !DATES_RE.test(s.text)) return false;
      if (
        activeTrackerKeyword &&
        !s.text.toLowerCase().includes(activeTrackerKeyword.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [segments, selectedSpeaker, activeAiFilter, activeTrackerKeyword]);

  const effectiveSearch = searchQuery.trim() || activeTrackerKeyword.trim();

  const matchingIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return filteredSegments
      .filter((s) => s.text.toLowerCase().includes(q) || s.speaker_name.toLowerCase().includes(q))
      .map((s) => s.id);
  }, [filteredSegments, searchQuery]);

  useEffect(() => {
    setMatchCursor(0);
  }, [searchQuery]);

  // Handle queued prompt from SummaryPanel ("Draft" button)
  useEffect(() => {
    if (queuedAskPrompt?.text) {
      setRightTab("askfred");
      sendQuestion(queuedAskPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedAskPrompt?.id]);

  const activeSegmentId = useMemo(() => {
    const found = segments.find((s) => currentTime >= s.start_time && currentTime < s.end_time);
    if (found) return found.id;
    const past = [...segments].reverse().find((s) => currentTime >= s.start_time);
    return past?.id ?? null;
  }, [segments, currentTime]);

  useEffect(() => {
    if (!autoScroll || !activeSegmentId || searchQuery.trim() || rightTab !== "transcript") return;
    const el = segmentRefs.current[activeSegmentId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeSegmentId, autoScroll, searchQuery, rightTab]);

  const jumpToMatch = (nextIdx: number) => {
    if (matchingIds.length === 0) return;
    const wrapped = (nextIdx + matchingIds.length) % matchingIds.length;
    setMatchCursor(wrapped);
    const segId = matchingIds[wrapped];
    const el = segmentRefs.current[segId];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    const seg = segments.find((s) => s.id === segId);
    if (seg) onSeek(seg.start_time);
  };

  const handleFindReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    try {
      const res = await api.findAndReplace(meetingId, {
        find_text: searchQuery.trim(),
        replace_text: replaceText,
      });
      await onRefresh();
      toast("Find & Replace complete", `Updated ${res.replaced_segments} transcript segment(s).`);
      setShowReplace(false);
    } catch {
      toast("Replace failed", "Could not update transcript.", "error");
    }
  };

  const sendQuestion = async (text: string) => {
    const q = text.trim();
    if (!q || asking) return;
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setAskInput("");
    setAsking(true);

    // Check slash skill command
    if (q.startsWith("/")) {
      const cmd = q.slice(1).toLowerCase();
      const matchedSkill = skills.find((s) => s.name.toLowerCase().includes(cmd));
      if (matchedSkill) {
        try {
          const out = await api.runSkill(meetingId, matchedSkill.id);
          await onRefresh();
          setMessages((prev) => [...prev, { role: "assistant", content: out.content }]);
        } catch {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: "Could not execute AI Skill." },
          ]);
        } finally {
          setAsking(false);
        }
        return;
      }
    }

    try {
      const res = await api.askFred(meetingId, q);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, citations: res.citations },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "AskFred could not reach the backend." },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleSaveEdit = async (segId: number) => {
    if (!editText.trim()) return;
    try {
      await api.updateSegment(segId, {
        text: editText.trim(),
        speaker_name: editSpeaker.trim() || undefined,
      });
      setEditingId(null);
      await onRefresh();
      toast("Transcript updated", "Line edit saved.");
    } catch {
      toast("Save failed", "Could not update segment.", "error");
    }
  };

  const handleToggleHighlight = async (seg: TranscriptSegment) => {
    try {
      await api.updateSegment(seg.id, { is_highlighted: !seg.is_highlighted });
      await onRefresh();
    } catch {
      toast("Error", "Could not toggle highlight.", "error");
    }
  };

  const handleToggleSoundbite = async (seg: TranscriptSegment) => {
    try {
      const next = !seg.is_soundbite;
      await api.updateSegment(seg.id, {
        is_soundbite: next,
        soundbite_title: next ? seg.text.slice(0, 48) : null,
      });
      await onRefresh();
      toast(next ? "Soundbite clipped" : "Soundbite removed");
    } catch {
      toast("Error", "Could not update soundbite.", "error");
    }
  };

  const handleAddComment = async (segId: number) => {
    if (!commentText.trim()) return;
    try {
      await api.addComment(segId, { author_name: "Alex Rivera", content: commentText.trim() });
      setCommentText("");
      await onRefresh();
      toast("Comment posted");
    } catch {
      toast("Failed", "Could not post comment.", "error");
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      await api.deleteComment(commentId);
      await onRefresh();
    } catch {
      toast("Failed", "Could not delete comment.", "error");
    }
  };

  const handleRenameSpeaker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingSpeaker || !newSpeakerName.trim()) return;
    try {
      await api.renameSpeaker(meetingId, renamingSpeaker, newSpeakerName.trim());
      setRenamingSpeaker(null);
      setNewSpeakerName("");
      await onRefresh();
      toast("Speaker renamed across meeting");
    } catch {
      toast("Rename failed", "Could not rename speaker.", "error");
    }
  };

  const handleAddSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addText.trim()) return;
    const lastEnd = segments.length > 0 ? segments[segments.length - 1].end_time : 0;
    try {
      await api.addSegment(meetingId, {
        speaker_name: addSpeaker.trim() || "Alex Rivera",
        start_time: Math.round(lastEnd + 1),
        end_time: Math.round(lastEnd + 14),
        text: addText.trim(),
      });
      setAddText("");
      setAddingSegment(false);
      await onRefresh();
      toast("Transcript segment appended");
    } catch {
      toast("Error", "Could not add segment.", "error");
    }
  };

  return (
    <div
      className={`rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] flex flex-col overflow-hidden ${
        expanded ? "fixed inset-4 z-50 shadow-2xl" : "lg:h-[calc(100vh-8rem)] min-h-[420px]"
      }`}
    >
      {/* Top Fireflies AskFred | Transcript Tab Switcher */}
      <div className="px-4 py-2.5 border-b border-[var(--ff-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--ff-surface-muted)]">
          <button
            onClick={() => setRightTab("transcript")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
              rightTab === "transcript"
                ? "bg-[var(--ff-surface)] text-[var(--ff-accent)] shadow-xs"
                : "text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
            }`}
          >
            Transcript ({filteredSegments.length})
          </button>
          <button
            onClick={() => setRightTab("askfred")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              rightTab === "askfred"
                ? "bg-[var(--ff-surface)] text-[var(--ff-accent)] shadow-xs"
                : "text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AskFred
          </button>
        </div>

        <div className="no-print flex items-center gap-1.5">
          {selectedSpeaker ? (
            <button
              onClick={onClearSpeaker}
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold cursor-pointer"
            >
              {selectedSpeaker}
              <X className="w-3 h-3" />
            </button>
          ) : null}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] cursor-pointer"
            title={expanded ? "Exit fullscreen" : "Expand panel"}
          >
            {expanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {rightTab === "transcript" ? (
        <>
          {/* Find or Replace Toolbar */}
          <div className="no-print px-4 py-2.5 border-b border-[var(--ff-border)] bg-[var(--ff-bg)]/60 space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find or Replace in transcript..."
                  className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] pl-8 pr-3 py-1.5 text-xs text-[var(--ff-text)] focus:outline-none focus:ring-1 focus:ring-[var(--ff-accent)]"
                />
              </div>

              {searchQuery.trim() ? (
                <div className="flex items-center gap-1 text-xs text-[var(--ff-text-muted)] shrink-0">
                  <span className="font-mono text-[11px]">
                    {matchingIds.length > 0 ? `${matchCursor + 1}/${matchingIds.length}` : "0/0"}
                  </span>
                  <button
                    onClick={() => jumpToMatch(matchCursor - 1)}
                    disabled={matchingIds.length === 0}
                    className="p-1 rounded border border-[var(--ff-border)] bg-[var(--ff-surface)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => jumpToMatch(matchCursor + 1)}
                    disabled={matchingIds.length === 0}
                    className="p-1 rounded border border-[var(--ff-border)] bg-[var(--ff-surface)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              ) : null}

              <button
                onClick={() => setShowReplace((v) => !v)}
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  showReplace
                    ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                    : "border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-muted)]"
                }`}
                title="Toggle Find & Replace"
              >
                <Replace className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setAddingSegment((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] text-xs font-semibold text-[var(--ff-accent)] cursor-pointer"
                title="Append transcript line"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {showReplace ? (
              <form onSubmit={handleFindReplace} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  placeholder="Replace matches with..."
                  className="flex-1 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1 text-xs"
                />
                <button
                  type="submit"
                  disabled={!searchQuery.trim()}
                  className="px-2.5 py-1 rounded-lg bg-[var(--ff-accent)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Replace All
                </button>
              </form>
            ) : null}

            <div className="flex items-center justify-between text-[11px] text-[var(--ff-text-muted)]">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoScroll}
                  onChange={(e) => setAutoScroll(e.target.checked)}
                  className="rounded accent-[var(--ff-accent)]"
                />
                Auto-scroll with audio
              </label>
              <span>Click any speaker name to rename · Click line to seek</span>
            </div>

            {renamingSpeaker ? (
              <form
                onSubmit={handleRenameSpeaker}
                className="flex items-center gap-2 rounded-lg bg-[var(--ff-lavender)] p-2 text-xs"
              >
                <UserCheck className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
                <span>
                  Rename <strong>{renamingSpeaker}</strong>:
                </span>
                <input
                  type="text"
                  required
                  value={newSpeakerName}
                  onChange={(e) => setNewSpeakerName(e.target.value)}
                  className="flex-1 rounded border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2 py-0.5 text-xs"
                />
                <button
                  type="submit"
                  className="px-2 py-0.5 rounded bg-[var(--ff-accent)] text-white font-semibold"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setRenamingSpeaker(null)}
                  className="p-0.5 text-[var(--ff-text-muted)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : null}

            {addingSegment ? (
              <form
                onSubmit={handleAddSegment}
                className="rounded-lg border border-[var(--ff-lavender-border)] bg-[var(--ff-surface)] p-2.5 space-y-2"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={addSpeaker}
                    onChange={(e) => setAddSpeaker(e.target.value)}
                    placeholder="Speaker"
                    className="w-36 rounded border border-[var(--ff-border)] px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addText}
                    onChange={(e) => setAddText(e.target.value)}
                    placeholder="Spoken line..."
                    className="flex-1 rounded border border-[var(--ff-border)] px-2 py-1 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingSegment(false)}
                    className="text-xs text-[var(--ff-text-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded bg-[var(--ff-accent)] text-white text-xs font-semibold"
                  >
                    Append
                  </button>
                </div>
              </form>
            ) : null}
          </div>

          {/* Speaker Blocks */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {filteredSegments.length === 0 ? (
              <p className="text-xs text-center text-[var(--ff-text-muted)] py-10">
                No transcript segments match the active filters.
              </p>
            ) : (
              filteredSegments.map((seg) => {
                const isActive = seg.id === activeSegmentId;
                const isFocusedMatch =
                  matchingIds.length > 0 && matchingIds[matchCursor] === seg.id;
                const color = speakerColorMap.get(seg.speaker_name) || "#6938EF";

                return (
                  <div
                    key={seg.id}
                    ref={(el) => {
                      segmentRefs.current[seg.id] = el;
                    }}
                    onClick={() => {
                      if (editingId !== seg.id) onSeek(seg.start_time);
                    }}
                    className={`group border-l-2 pl-3 pr-2 py-2.5 rounded-r-lg transition cursor-pointer ${
                      isFocusedMatch
                        ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)]"
                        : isActive
                          ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)]/55"
                          : seg.is_highlighted
                            ? "border-amber-400 bg-amber-500/5 hover:bg-[var(--ff-bg)]"
                            : "border-transparent hover:bg-[var(--ff-bg)]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Fireflies Square Initials Avatar */}
                      <div
                        style={{ backgroundColor: color }}
                        className="w-7 h-7 rounded-lg text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                      >
                        {getInitials(seg.speaker_name)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRenamingSpeaker(seg.speaker_name);
                                setNewSpeakerName(seg.speaker_name);
                              }}
                              className="text-xs font-bold text-[var(--ff-text)] hover:text-[var(--ff-accent)] cursor-pointer"
                            >
                              {seg.speaker_name}
                            </button>
                            <span className="text-[var(--ff-text-muted)] text-xs">·</span>
                            <span className="font-mono text-[11px] font-semibold text-[var(--ff-accent)]">
                              {formatTimestamp(seg.start_time)}
                            </span>
                            {seg.is_soundbite ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-[var(--ff-lavender)] text-[var(--ff-accent)]">
                                <Bookmark className="w-2.5 h-2.5" />
                                Soundbite
                              </span>
                            ) : null}
                          </div>

                          <div
                            className="no-print flex items-center gap-1 opacity-0 group-hover:opacity-100 transition"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => handleToggleHighlight(seg)}
                              className={`p-1 rounded cursor-pointer ${
                                seg.is_highlighted
                                  ? "text-amber-500 bg-amber-500/10"
                                  : "text-[var(--ff-text-muted)] hover:text-amber-500"
                              }`}
                              title="Bookmark / highlight"
                            >
                              <Highlighter className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleToggleSoundbite(seg)}
                              className={`p-1 rounded cursor-pointer ${
                                seg.is_soundbite
                                  ? "text-[var(--ff-accent)] bg-[var(--ff-lavender)]"
                                  : "text-[var(--ff-text-muted)] hover:text-[var(--ff-accent)]"
                              }`}
                              title="Save as soundbite"
                            >
                              <Bookmark className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setOpenCommentsId(openCommentsId === seg.id ? null : seg.id)
                              }
                              className={`p-1 rounded cursor-pointer flex items-center gap-0.5 ${
                                seg.comments.length > 0
                                  ? "text-[var(--ff-accent)]"
                                  : "text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                              }`}
                              title="Comment"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              {seg.comments.length > 0 ? (
                                <span className="text-[10px] font-bold">{seg.comments.length}</span>
                              ) : null}
                            </button>
                            <button
                              onClick={() => {
                                setEditingId(seg.id);
                                setEditText(seg.text);
                                setEditSpeaker(seg.speaker_name);
                              }}
                              className="p-1 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                              title="Edit line"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {editingId === seg.id ? (
                          <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editSpeaker}
                              onChange={(e) => setEditSpeaker(e.target.value)}
                              className="w-44 rounded border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2 py-1 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="w-full rounded border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1.5 text-xs"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => setEditingId(null)}
                                className="px-2 py-1 text-xs text-[var(--ff-text-muted)]"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleSaveEdit(seg.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--ff-accent)] text-white text-xs font-semibold"
                              >
                                <Check className="w-3 h-3" />
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[13px] leading-relaxed text-[var(--ff-text-secondary)] mt-1">
                            {renderHighlightedText(seg.text, effectiveSearch)}
                          </p>
                        )}

                        {seg.comments.length > 0 || openCommentsId === seg.id ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2 pl-3 border-l-2 border-[var(--ff-lavender-border)] space-y-1.5"
                          >
                            {seg.comments.map((c) => (
                              <div
                                key={c.id}
                                className="flex items-start justify-between gap-2 rounded-lg bg-[var(--ff-surface-muted)] px-2.5 py-1.5 text-xs"
                              >
                                <div>
                                  <strong className="text-[var(--ff-text)]">
                                    {c.author_name}:{" "}
                                  </strong>
                                  <span className="text-[var(--ff-text-secondary)]">
                                    {c.content}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handleDeleteComment(c.id)}
                                  className="no-print text-[var(--ff-text-muted)] hover:text-[#FE5858]"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ))}

                            {openCommentsId === seg.id ? (
                              <div className="no-print flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={commentText}
                                  onChange={(e) => setCommentText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleAddComment(seg.id);
                                    }
                                  }}
                                  placeholder="Add comment..."
                                  className="flex-1 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] px-2.5 py-1 text-xs"
                                />
                                <button
                                  onClick={() => handleAddComment(seg.id)}
                                  className="p-1.5 rounded-lg bg-[var(--ff-accent)] text-white"
                                >
                                  <Send className="w-3 h-3" />
                                </button>
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        /* AskFred Right Tab View */
        <>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-3 text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[var(--ff-accent)] text-white ml-8"
                    : "bg-[var(--ff-bg)] border border-[var(--ff-border)] text-[var(--ff-text)] mr-4"
                }`}
              >
                <p className="whitespace-pre-line">{msg.content}</p>
                {msg.citations && msg.citations.length > 0 ? (
                  <div className="mt-2 pt-2 border-t border-[var(--ff-border)] space-y-1.5">
                    <span className="text-[10px] font-bold uppercase text-[var(--ff-text-muted)]">
                      Transcript Citations
                    </span>
                    {msg.citations.map((c) => (
                      <button
                        key={c.segment_id}
                        onClick={() => {
                          onSeek(c.start_time);
                          setRightTab("transcript");
                        }}
                        className="w-full text-left rounded-lg bg-[var(--ff-surface)] p-2 border border-[var(--ff-border)] hover:border-[var(--ff-accent)] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[var(--ff-accent)]">
                          <Clock className="w-2.5 h-2.5" />
                          {formatTimestamp(c.start_time)} · {c.speaker_name}
                        </span>
                        <p className="text-[11px] text-[var(--ff-text-muted)] line-clamp-2 mt-0.5">
                          {c.excerpt}
                        </p>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            {asking ? (
              <div className="flex items-center gap-2 text-xs text-[var(--ff-text-muted)]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ff-accent)]" />
                AskFred is analyzing transcript...
              </div>
            ) : null}
          </div>

          <div className="p-3 border-t border-[var(--ff-border)] space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {["What are the action items?", "Summarize key decisions", "/Follow-Up Email"].map(
                (p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendQuestion(p)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--ff-lavender)] hover:bg-[var(--ff-lavender-hover)] text-[var(--ff-accent)] font-medium cursor-pointer"
                  >
                    {p}
                  </button>
                ),
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(askInput);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={askInput}
                onChange={(e) => setAskInput(e.target.value)}
                placeholder="Ask anything. Type / to run AI Skills..."
                className="flex-1 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
              />
              <button
                type="submit"
                disabled={asking || !askInput.trim()}
                className="p-2 rounded-xl bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white disabled:opacity-50 cursor-pointer"
                aria-label="Send question"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
