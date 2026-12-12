"use client";

import React, { useEffect, useState } from "react";
import { FileText, Upload, Sparkles, X, ClipboardPaste, PenLine, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import type { Channel, MeetingDetail, PlatformType } from "@/types/meeting";

interface CreateMeetingModalProps {
  open: boolean;
  defaultMode?: "upload" | "paste" | "manual";
  defaultChannelId?: number;
  onClose: () => void;
  onCreated: (meeting: MeetingDetail) => void;
}

type Mode = "upload" | "paste" | "manual";

const SAMPLE_TRANSCRIPT = `[00:00] Alex Rivera: Thanks for hopping on! Let's finalize the customer onboarding checklist for Q4.
[00:16] Maya Lin: I've updated the automated welcome email and added interactive walkthrough links.
[00:34] Jordan Brooks: I will deploy the onboarding analytics dashboard by Friday afternoon so CS can track activation rates.
[00:52] Alex Rivera: Great, let's also schedule a follow-up review next Tuesday with the solutions engineering team.`;

export function CreateMeetingModal({
  open,
  defaultMode = "upload",
  defaultChannelId,
  onClose,
  onCreated,
}: CreateMeetingModalProps) {
  const { toast } = useApp();
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [platform, setPlatform] = useState<PlatformType>("zoom");
  const [channelId, setChannelId] = useState<string>(
    defaultChannelId ? String(defaultChannelId) : "",
  );
  const [channels, setChannels] = useState<Channel[]>([]);
  const [participants, setParticipants] = useState("Alex Rivera, Maya Lin");
  const [tags, setTags] = useState("Product, Engineering");
  const [rawTranscript, setRawTranscript] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [durationMins, setDurationMins] = useState("15");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    if (open) {
      api
        .listChannels()
        .then(setChannels)
        .catch(() => {});
    }
  }, [open]);

  if (!open) return null;

  const resetAndClose = () => {
    setTitle("");
    setDescription("");
    setRawTranscript("");
    setFile(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast("Title required", "Please enter a meeting title.", "error");
      return;
    }

    setSubmitting(true);
    try {
      let created: MeetingDetail;
      const numericChannel = channelId ? Number(channelId) : undefined;

      if (mode === "upload") {
        if (!file) {
          toast(
            "No file selected",
            "Select a .txt, .vtt, .srt, .json, or audio/video file.",
            "error",
          );
          setSubmitting(false);
          return;
        }
        const fd = new FormData();
        fd.append("title", title.trim());
        fd.append("platform", "upload");
        fd.append("participants", participants);
        fd.append("tags", tags);
        if (numericChannel) fd.append("channel_id", String(numericChannel));
        if (description.trim()) fd.append("description", description.trim());
        fd.append("file", file);
        created = await api.uploadMeetingFile(fd);
      } else {
        const participantList = participants
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const tagList = tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

        created = await api.createMeeting({
          title: title.trim(),
          description: description.trim() || undefined,
          platform: mode === "manual" ? platform : "upload",
          channel_id: numericChannel,
          duration_seconds:
            mode === "manual" ? Math.max(60, Number(durationMins || 15) * 60) : undefined,
          participants: participantList,
          tags: tagList,
          raw_transcript:
            mode === "paste"
              ? rawTranscript
              : rawTranscript.trim() ||
                `[00:00] ${participantList[0] || "Alex Rivera"}: ${description.trim() || title.trim()}`,
          auto_generate_summary: true,
        });
      }

      toast(
        "Meeting created",
        `"${created.title}" processed with AI Super Summary & action items.`,
      );
      onCreated(created);
      resetAndClose();
    } catch (err) {
      toast(
        "Failed to create meeting",
        err instanceof Error ? err.message : "Unexpected error",
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--ff-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--ff-lavender)] text-[var(--ff-accent)] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--ff-text)]">
                Transcribe or Create Meeting
              </h2>
              <p className="text-xs text-[var(--ff-text-muted)]">
                Upload .txt / .vtt / .srt / .json / media, paste transcript text, or log manually
              </p>
            </div>
          </div>
          <button
            onClick={resetAndClose}
            className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[var(--ff-surface-muted)]">
            {[
              { id: "upload" as const, label: "Upload File", icon: Upload },
              { id: "paste" as const, label: "Paste Transcript", icon: ClipboardPaste },
              { id: "manual" as const, label: "Manual Form", icon: PenLine },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[var(--ff-surface)] text-[var(--ff-accent)] shadow-xs"
                      : "text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                Meeting Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Q4 Onboarding & Activation Review"
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                Channel
              </label>
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
              >
                <option value=""># My Meetings (Default)</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    # {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                Platform
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlatformType)}
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
              >
                <option value="zoom">Zoom</option>
                <option value="google_meet">Google Meet</option>
                <option value="teams">Microsoft Teams</option>
                <option value="upload">File Upload</option>
                <option value="manual">Manual Note</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                Participants
              </label>
              <input
                type="text"
                value={participants}
                onChange={(e) => setParticipants(e.target.value)}
                placeholder="Alex Rivera, Maya Lin"
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                Topic Tags
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Product, Engineering"
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
              />
            </div>
          </div>

          {mode === "upload" ? (
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">
                Transcript or Recording File *
              </label>
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--ff-lavender-border)] bg-[var(--ff-lavender)]/60 hover:bg-[var(--ff-lavender)] p-6 cursor-pointer transition">
                <FileText className="w-8 h-8 text-[var(--ff-accent)] mb-2" />
                <span className="text-sm font-semibold text-[var(--ff-text)]">
                  {file ? file.name : "Drop or browse files to transcribe"}
                </span>
                <span className="text-xs text-[var(--ff-text-muted)] mt-1">
                  Supports .txt, .vtt, .srt, .json (plus simulated .mp3, .wav, .mp4, .webm)
                </span>
                <input
                  type="file"
                  accept=".txt,.vtt,.srt,.json,.mp3,.wav,.m4a,.mp4,.webm"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          ) : null}

          {mode === "paste" ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[var(--ff-text-muted)]">
                  Paste Transcript Text *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setRawTranscript(SAMPLE_TRANSCRIPT);
                    if (!title) setTitle("Q4 Customer Onboarding Sync");
                  }}
                  className="text-xs font-semibold text-[var(--ff-accent)] hover:underline cursor-pointer"
                >
                  Load sample transcript
                </button>
              </div>
              <textarea
                rows={7}
                required
                value={rawTranscript}
                onChange={(e) => setRawTranscript(e.target.value)}
                placeholder="[00:00] Alex Rivera: Welcome everyone..."
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2.5 text-sm font-mono text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
              />
            </div>
          ) : null}

          {mode === "manual" ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                  Meeting Description / Notes
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key takeaways, goals, or agenda items..."
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                  Duration (minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={480}
                  value={durationMins}
                  onChange={(e) => setDurationMins(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
                />
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between pt-2 border-t border-[var(--ff-border)]">
            <span className="text-xs text-[var(--ff-text-muted)] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
              AI Super Summary, Chapters &amp; Action Items generated automatically
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white disabled:opacity-60 transition cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {submitting ? "Processing..." : "Create Meeting"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
