"use client";

import React, { useState } from "react";
import {
  Sparkles,
  RefreshCw,
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Pencil,
  Clock,
  Check,
  X,
  Copy,
  Star,
  Video,
  Wand2,
  Loader2,
  Calendar,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  formatDuration,
  formatMeetingDate,
  formatTimestamp,
  getInitials,
  platformLabel,
} from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";
import { FormattedOutput } from "@/components/ui/FormattedOutput";
import type { AISkill, ActionItem, Participant, SkillOutput, Summary } from "@/types/meeting";

interface SummaryPanelProps {
  meetingId: number;
  meetingTitle: string;
  meetingDate: string;
  durationSeconds: number;
  platform: string;
  hostName: string;
  summary: Summary | null;
  actionItems: ActionItem[];
  participants: Participant[];
  skills: AISkill[];
  skillOutputs: SkillOutput[];
  currentTime: number;
  showVideoStage: boolean;
  onToggleVideoStage: () => void;
  onSeek: (seconds: number) => void;
  onAskFredDraft: (prompt: string) => void;
  onRefresh: () => Promise<void>;
}

const TEMPLATES = ["General Summary", "Sales Notes (BANT)", "Team Standup", "1:1 Coaching"];

export function SummaryPanel({
  meetingId,
  meetingTitle,
  meetingDate,
  durationSeconds,
  platform,
  hostName,
  summary,
  actionItems,
  participants,
  skills,
  skillOutputs,
  currentTime,
  showVideoStage,
  onToggleVideoStage,
  onSeek,
  onAskFredDraft,
  onRefresh,
}: SummaryPanelProps) {
  const { toast } = useApp();
  const [centerTab, setCenterTab] = useState<"notes" | "apps">("notes");
  const [notesDensity, setNotesDensity] = useState<"concise" | "detailed">("detailed");
  const [regenerating, setRegenerating] = useState(false);
  const [runningSkillId, setRunningSkillId] = useState<number | null>(null);
  const [template, setTemplate] = useState(summary?.template_name || "General Summary");

  const [editingOverview, setEditingOverview] = useState(false);
  const [overviewDraft, setOverviewDraft] = useState(summary?.overview || "");

  const [addingTask, setAddingTask] = useState(false);
  const [newTaskText, setNewTaskText] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<"low" | "medium" | "high">("medium");
  const [newTaskDue, setNewTaskDue] = useState("");

  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editTaskText, setEditTaskText] = useState("");
  const [editTaskAssignee, setEditTaskAssignee] = useState("");
  const [editTaskPriority, setEditTaskPriority] = useState<"low" | "medium" | "high">("medium");

  const handleRegenerate = async (chosenTemplate = template) => {
    setRegenerating(true);
    try {
      await api.regenerateSummary(meetingId, chosenTemplate);
      await onRefresh();
      toast("Super Summary updated", `Generated with "${chosenTemplate}" template.`);
    } catch (err) {
      toast(
        "Regeneration failed",
        err instanceof Error ? err.message : "Could not regenerate summary",
        "error",
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleRunSkill = async (skillId: number) => {
    setRunningSkillId(skillId);
    try {
      const out = await api.runSkill(meetingId, skillId);
      await onRefresh();
      setCenterTab("apps");
      toast("AI Skill completed", `${out.skill_name} generated for this meeting.`);
    } catch {
      toast("Skill error", "Could not run AI Skill.", "error");
    } finally {
      setRunningSkillId(null);
    }
  };

  const handleSaveOverview = async () => {
    try {
      await api.updateSummary(meetingId, { overview: overviewDraft });
      await onRefresh();
      setEditingOverview(false);
      toast("Summary saved", "Overview updated.");
    } catch {
      toast("Save failed", "Could not update summary overview.", "error");
    }
  };

  const handleRateSummary = async (stars: number) => {
    try {
      await api.updateSummary(meetingId, { user_rating: stars });
      await onRefresh();
      toast("Thanks for your feedback!", `Rated ${stars}/5 stars.`, "info");
    } catch {
      toast("Error", "Could not save rating.", "error");
    }
  };

  const handleCopySummary = () => {
    const text = `${meetingTitle}\n\nOverview:\n${summary?.overview || ""}\n\nAction Items:\n${actionItems
      .map((a) => `- [${a.is_completed ? "x" : " "}] ${a.text} (${a.assignee || "Unassigned"})`)
      .join("\n")}`;
    navigator.clipboard?.writeText(text);
    toast("Copied to clipboard", "Meeting summary & tasks copied.");
  };

  const handleToggleTask = async (item: ActionItem) => {
    try {
      await api.updateActionItem(item.id, { is_completed: !item.is_completed });
      await onRefresh();
    } catch {
      toast("Update failed", "Could not toggle action item.", "error");
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    try {
      await api.createActionItem(meetingId, {
        text: newTaskText.trim(),
        assignee: newTaskAssignee.trim() || undefined,
        priority: newTaskPriority,
        due_date: newTaskDue.trim() || undefined,
        timestamp_ref: Math.floor(currentTime),
      });
      setNewTaskText("");
      setNewTaskAssignee("");
      setNewTaskDue("");
      setAddingTask(false);
      await onRefresh();
      toast("Action item added", "Task saved to checklist.");
    } catch {
      toast("Failed", "Could not create action item.", "error");
    }
  };

  const handleSaveEditTask = async (itemId: number) => {
    if (!editTaskText.trim()) return;
    try {
      await api.updateActionItem(itemId, {
        text: editTaskText.trim(),
        assignee: editTaskAssignee.trim() || undefined,
        priority: editTaskPriority,
      });
      setEditingTaskId(null);
      await onRefresh();
      toast("Task updated", "Action item saved.");
    } catch {
      toast("Update failed", "Could not update action item.", "error");
    }
  };

  const handleDeleteTask = async (itemId: number) => {
    try {
      await api.deleteActionItem(itemId);
      await onRefresh();
      toast("Task removed", "Action item deleted.");
    } catch {
      toast("Delete failed", "Could not delete action item.", "error");
    }
  };

  const openTasksCount = actionItems.filter((a) => !a.is_completed).length;

  return (
    <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] flex flex-col overflow-hidden lg:h-[calc(100vh-8rem)] min-h-[420px]">
      {/* Top Notes | AI Skills Tabs + Video Toggle */}
      <div className="px-4 py-2 border-b border-[var(--ff-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--ff-surface-muted)]">
          <button
            onClick={() => setCenterTab("notes")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
              centerTab === "notes"
                ? "bg-[var(--ff-surface)] text-[var(--ff-accent)] shadow-xs"
                : "text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
            }`}
          >
            Notes
          </button>
          <button
            onClick={() => setCenterTab("apps")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              centerTab === "apps"
                ? "bg-[var(--ff-surface)] text-[var(--ff-accent)] shadow-xs"
                : "text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
            }`}
          >
            AI Skills
            <span className="px-1.5 rounded-full bg-[var(--ff-lavender)] text-[var(--ff-accent)] text-[10px]">
              {skillOutputs.length}
            </span>
          </button>
        </div>

        <button
          onClick={onToggleVideoStage}
          className={`no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
            showVideoStage
              ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
              : "border-[var(--ff-border)] text-[var(--ff-text-secondary)] hover:bg-[var(--ff-surface-muted)]"
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          Video
        </button>
      </div>

      {centerTab === "notes" ? (
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Meeting Title & Metadata Header Inside Notes (Authentic Fireflies) */}
          <div className="space-y-2 pb-4 border-b border-[var(--ff-border)]">
            <h1 className="text-lg font-bold tracking-tight text-[var(--ff-text)] leading-snug">
              {meetingTitle}
            </h1>
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--ff-text-muted)]">
              <span>Host: {hostName}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {formatMeetingDate(meetingDate)}
              </span>
              <span>·</span>
              <span>{formatDuration(durationSeconds)}</span>
              <span>·</span>
              <span>{platformLabel(platform)}</span>
              <span>·</span>
              <span>English (Global)</span>
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex -space-x-1.5">
                {participants.slice(0, 6).map((p) => (
                  <span
                    key={p.id}
                    title={p.name}
                    style={{ backgroundColor: p.avatar_color }}
                    className="w-5 h-5 rounded-md ring-2 ring-[var(--ff-surface)] text-white text-[9px] font-bold flex items-center justify-center leading-none shrink-0"
                  >
                    {getInitials(p.name)}
                  </span>
                ))}
              </div>
              <span className="text-[11px] text-[var(--ff-text-muted)] truncate">
                {participants.map((p) => p.name).join(", ")}
              </span>
            </div>

            {/* Sub-toolbar: Template, Refine Summary, Copy, + AI Skills */}
            <div className="no-print pt-2 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <select
                  value={template}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTemplate(val);
                    handleRegenerate(val);
                  }}
                  className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ff-text)]"
                >
                  {TEMPLATES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleRegenerate(template)}
                  disabled={regenerating}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--ff-border)] hover:border-[var(--ff-accent)] text-xs font-medium text-[var(--ff-text)] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${regenerating ? "animate-spin" : ""}`} />
                  Refine Summary
                </button>
                <div className="inline-flex items-center rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] p-0.5 text-[11px] font-semibold">
                  {(["concise", "detailed"] as const).map((density) => (
                    <button
                      key={density}
                      type="button"
                      onClick={() => setNotesDensity(density)}
                      className={`px-2 py-0.5 rounded-md capitalize transition cursor-pointer ${
                        notesDensity === density
                          ? "bg-[var(--ff-accent)] text-white shadow-xs"
                          : "text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                      }`}
                    >
                      {density}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleCopySummary}
                  className="p-1.5 rounded-lg border border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                  title="Copy summary"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setCenterTab("apps")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--ff-lavender)] text-[var(--ff-accent)] text-xs font-semibold cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" />+ AI Skills
                </button>
              </div>
            </div>
          </div>

          {/* Keywords */}
          {summary && summary.keywords.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {summary.keywords.map((kw, idx) => (
                <span
                  key={`${kw}-${idx}`}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                >
                  {kw}
                </span>
              ))}
            </div>
          ) : null}

          {/* Overview (Borderless Clean Typography) */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text)]">
                Overview
              </h3>
              {!editingOverview ? (
                <button
                  onClick={() => {
                    setOverviewDraft(summary?.overview || "");
                    setEditingOverview(true);
                  }}
                  className="no-print text-xs text-[var(--ff-text-muted)] hover:text-[var(--ff-accent)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
              ) : null}
            </div>

            {editingOverview ? (
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={overviewDraft}
                  onChange={(e) => setOverviewDraft(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3 text-sm text-[var(--ff-text)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setEditingOverview(false)}
                    className="px-3 py-1 rounded-lg text-xs text-[var(--ff-text-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveOverview}
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--ff-accent)] text-white"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[13px] leading-relaxed text-[var(--ff-text-secondary)]">
                {notesDensity === "concise" && summary?.overview && summary.overview.length > 180
                  ? `${summary.overview.split(/(?<=[.!?])\s+/)[0]} ${
                      summary.overview.split(/(?<=[.!?])\s+/)[1] || ""
                    }`.trim()
                  : summary?.overview || "No overview yet."}
              </p>
            )}
          </section>

          {/* Unboxed Outline & Chapters */}
          {summary && summary.key_topics.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text)]">
                Outline &amp; Chapters
              </h3>
              <ul className="space-y-2">
                {summary.key_topics.map((topic, idx) => {
                  const isActive = currentTime >= topic.start_time && currentTime <= topic.end_time;
                  return (
                    <li key={idx}>
                      <button
                        onClick={() => onSeek(topic.start_time)}
                        className={`w-full text-left rounded-lg px-2.5 py-1.5 transition cursor-pointer border-l-2 ${
                          isActive
                            ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)]/50"
                            : "border-transparent hover:bg-[var(--ff-bg)]"
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[var(--ff-text)]">
                            {idx + 1}. {topic.title}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--ff-accent)] shrink-0">
                            ({formatTimestamp(topic.start_time)} - {formatTimestamp(topic.end_time)}
                            )
                          </span>
                        </div>
                        {notesDensity === "detailed" && topic.summary ? (
                          <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                            {topic.summary}
                          </p>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {/* Unboxed Notes */}
          {summary && summary.notes.length > 0 ? (
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text)]">
                Notes
              </h3>
              {summary.notes.map((sec, idx) => (
                <div key={idx} className="space-y-1">
                  <h4 className="text-[13px] font-semibold text-[var(--ff-text)]">{sec.topic}</h4>
                  <ul className="space-y-1 text-[13px] text-[var(--ff-text-secondary)] list-disc pl-5 leading-relaxed">
                    {(notesDensity === "concise" ? sec.points.slice(0, 2) : sec.points).map(
                      (pt, pIdx) => (
                        <li key={pIdx}>{pt}</li>
                      ),
                    )}
                  </ul>
                </div>
              ))}
            </section>
          ) : null}

          {/* Action Items with Per-Task Inline AskFred Pills */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text)]">
                Action Items ({actionItems.length - openTasksCount}/{actionItems.length})
              </h3>
              <button
                onClick={() => setAddingTask((v) => !v)}
                className="no-print inline-flex items-center gap-1 text-xs font-semibold text-[var(--ff-accent)] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Task
              </button>
            </div>

            {openTasksCount > 0 ? (
              <div className="no-print rounded-xl border border-[var(--ff-lavender-border)] bg-[var(--ff-lavender)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2 text-[var(--ff-text)]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--ff-accent)] shrink-0" />
                  <span>
                    This call has <strong>{openTasksCount}</strong> to-dos. AskFred can help draft
                    them.
                  </span>
                </span>
                <button
                  onClick={() =>
                    onAskFredDraft(
                      "Draft follow-up messages for all open action items in this call.",
                    )
                  }
                  className="px-2.5 py-1 rounded-md bg-[var(--ff-accent)] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Draft All
                </button>
              </div>
            ) : null}

            {addingTask ? (
              <form
                onSubmit={handleCreateTask}
                className="rounded-xl border border-[var(--ff-lavender-border)] bg-[var(--ff-bg)] p-3 space-y-2"
              >
                <input
                  type="text"
                  required
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Describe action item..."
                  className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-1.5 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    list="ff-participants"
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                    placeholder="Assignee"
                    className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1.5 text-xs"
                  />
                  <datalist id="ff-participants">
                    {participants.map((p) => (
                      <option key={p.id} value={p.name} />
                    ))}
                  </datalist>
                  <input
                    type="text"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    placeholder="Due (e.g. Friday)"
                    className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={newTaskPriority}
                    onChange={(e) =>
                      setNewTaskPriority(e.target.value as "low" | "medium" | "high")
                    }
                    className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2 py-1.5 text-xs"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingTask(false)}
                    className="px-2.5 py-1 text-xs text-[var(--ff-text-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--ff-accent)] text-white"
                  >
                    Add Task
                  </button>
                </div>
              </form>
            ) : null}

            <div className="divide-y divide-[var(--ff-border)]">
              {actionItems.map((item) => (
                <div key={item.id} className="group py-2.5">
                  {editingTaskId === item.id ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editTaskText}
                        onChange={(e) => setEditTaskText(e.target.value)}
                        className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editTaskAssignee}
                          onChange={(e) => setEditTaskAssignee(e.target.value)}
                          placeholder="Assignee"
                          className="flex-1 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1 text-xs"
                        />
                        <select
                          value={editTaskPriority}
                          onChange={(e) =>
                            setEditTaskPriority(e.target.value as "low" | "medium" | "high")
                          }
                          className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2 py-1 text-xs"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                        <button
                          onClick={() => handleSaveEditTask(item.id)}
                          className="p-1.5 rounded-lg bg-[#15B79E] text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingTaskId(null)}
                          className="p-1.5 rounded-lg text-[var(--ff-text-muted)]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5">
                      <button
                        onClick={() => handleToggleTask(item)}
                        className="mt-0.5 shrink-0 cursor-pointer"
                        aria-label="Toggle action item completion"
                      >
                        {item.is_completed ? (
                          <CheckSquare className="w-4 h-4 text-[#15B79E]" />
                        ) : (
                          <Square className="w-4 h-4 text-[var(--ff-text-muted)] hover:text-[var(--ff-accent)]" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-[13px] leading-snug ${
                            item.is_completed
                              ? "line-through text-[var(--ff-text-muted)]"
                              : "text-[var(--ff-text)]"
                          }`}
                        >
                          {item.text}
                        </p>
                        <div className="flex items-center flex-wrap gap-2 mt-1 text-[11px] text-[var(--ff-text-muted)]">
                          {item.assignee ? (
                            <span className="font-semibold text-[var(--ff-text-secondary)]">
                              {item.assignee}
                            </span>
                          ) : null}
                          {item.due_date ? <span>· {item.due_date}</span> : null}
                          {item.timestamp_ref !== null && item.timestamp_ref !== undefined ? (
                            <button
                              onClick={() => onSeek(item.timestamp_ref!)}
                              className="inline-flex items-center gap-0.5 font-mono text-[var(--ff-accent)] hover:underline cursor-pointer"
                            >
                              <Clock className="w-2.5 h-2.5" />(
                              {formatTimestamp(item.timestamp_ref)})
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {/* Persistent Fireflies Inline AskFred Pills */}
                      <div className="no-print flex items-center gap-1 shrink-0">
                        <button
                          onClick={() =>
                            onAskFredDraft(
                              `Draft a follow-up message or execution checklist for: "${item.text}" (Owner: ${item.assignee || "Unassigned"}).`,
                            )
                          }
                          className="px-2 py-0.5 rounded-full bg-[var(--ff-lavender)] hover:bg-[var(--ff-lavender-hover)] text-[var(--ff-accent)] text-[10px] font-semibold cursor-pointer"
                        >
                          Draft
                        </button>
                        <button
                          onClick={() => {
                            setEditingTaskId(item.id);
                            setEditTaskText(item.text);
                            setEditTaskAssignee(item.assignee || "");
                            setEditTaskPriority(item.priority);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDeleteTask(item.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-[var(--ff-text-muted)] hover:text-[#FE5858]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Bottom 5-Star Summary Rating Bar */}
          <div className="no-print pt-3 border-t border-[var(--ff-border)] flex items-center justify-between text-xs text-[var(--ff-text-muted)]">
            <span>Did you like the summary?</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => handleRateSummary(star)}
                  className="p-0.5 cursor-pointer hover:scale-110 transition"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`w-4 h-4 ${
                      (summary?.user_rating || 0) >= star
                        ? "fill-amber-400 text-amber-400"
                        : "text-[var(--ff-border)]"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* AI Skills Runner & Outputs Tab */
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)] mb-2.5">
              Run an AI Skill on This Meeting
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {skills
                .filter((s) => s.is_active)
                .map((sk) => (
                  <button
                    key={sk.id}
                    onClick={() => handleRunSkill(sk.id)}
                    disabled={runningSkillId === sk.id}
                    className="text-left rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] hover:border-[var(--ff-accent)] p-3 transition cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--ff-text)] flex items-center gap-1.5">
                        <span
                          style={{ backgroundColor: sk.icon_color }}
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                        />
                        {sk.name}
                      </span>
                      {runningSkillId === sk.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ff-accent)]" />
                      ) : (
                        <span className="text-[10px] font-semibold text-[var(--ff-accent)]">
                          Run →
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--ff-text-muted)] mt-1 line-clamp-2">
                      {sk.description}
                    </p>
                  </button>
                ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
              Generated Skill Outputs ({skillOutputs.length})
            </h3>
            {skillOutputs.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)]">
                Click any AI Skill above to generate structured follow-up emails, BANT scorecards,
                or briefs.
              </p>
            ) : (
              skillOutputs.map((out) => (
                <div
                  key={out.id}
                  className="rounded-xl border border-[var(--ff-lavender-border)] bg-[var(--ff-lavender)]/40 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--ff-accent)]">
                      {out.skill_name}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(out.content);
                        toast("Copied", "Skill output copied to clipboard.", "info");
                      }}
                      className="text-xs text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                  </div>
                  <FormattedOutput content={out.content} />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
