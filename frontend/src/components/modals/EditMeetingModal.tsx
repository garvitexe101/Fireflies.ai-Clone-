"use client";

import React, { useEffect, useState } from "react";
import { X, Loader2, Pencil } from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import type { Channel, PlatformType } from "@/types/meeting";

interface EditMeetingModalProps {
  open: boolean;
  meeting: {
    id: number;
    title: string;
    description: string | null;
    platform: string;
    channel_id?: number | null;
    participants: { name: string }[];
    tags: { name: string }[];
  } | null;
  onClose: () => void;
  onSaved: () => void;
}

export function EditMeetingModal({
  open,
  meeting,
  onClose,
  onSaved,
}: EditMeetingModalProps) {
  const { toast } = useApp();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [platform, setPlatform] = useState<PlatformType>("zoom");
  const [channelId, setChannelId] = useState<string>("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [participants, setParticipants] = useState("");
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      api.listChannels().then(setChannels).catch(() => {});
    }
  }, [open]);

  useEffect(() => {
    if (meeting) {
      setTitle(meeting.title);
      setDescription(meeting.description || "");
      setPlatform((meeting.platform as PlatformType) || "zoom");
      setChannelId(meeting.channel_id ? String(meeting.channel_id) : "");
      setParticipants(meeting.participants.map((p) => p.name).join(", "));
      setTags(meeting.tags.map((t) => t.name).join(", "));
    }
  }, [meeting]);

  if (!open || !meeting) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await api.updateMeeting(meeting.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        platform,
        channel_id: channelId ? Number(channelId) : undefined,
        participants: participants
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        tags: tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      toast("Meeting updated", `"${title.trim()}" metadata saved.`);
      onSaved();
      onClose();
    } catch (err) {
      toast(
        "Update failed",
        err instanceof Error ? err.message : "Could not save changes",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--ff-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--ff-lavender)] text-[var(--ff-accent)] flex items-center justify-center">
              <Pencil className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-[var(--ff-text)]">
              Edit Meeting Details
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
              Meeting Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                <option value="upload">Uploaded Transcript</option>
                <option value="manual">Manual Note</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                Channel
              </label>
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
              >
                <option value="">No Channel</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    # {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
              Participants (comma-separated)
            </label>
            <input
              type="text"
              value={participants}
              onChange={(e) => setParticipants(e.target.value)}
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
              Topic Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm text-[var(--ff-text)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
