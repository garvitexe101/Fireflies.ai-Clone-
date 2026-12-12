"use client";

import React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import {
  formatDuration,
  formatMeetingDate,
  getInitials,
  platformLabel,
} from "@/lib/format";
import type { Channel, MeetingListItem } from "@/types/meeting";

interface MeetingInfoModalProps {
  meeting: MeetingListItem | null;
  channels: Channel[];
  onClose: () => void;
  onMoveChannel: (meeting: MeetingListItem, channelId: number) => void;
}

/** Displays meeting metadata, privacy visibility, channel selector, and attendee list. */
export function MeetingInfoModal({
  meeting,
  channels,
  onClose,
  onMoveChannel,
}: MeetingInfoModalProps) {
  if (!meeting) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[var(--ff-text)]">{meeting.title}</h3>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
              {platformLabel(meeting.platform)} · {formatMeetingDate(meeting.meeting_date)} ·{" "}
              {formatDuration(meeting.duration_seconds)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3">
            <p className="text-[var(--ff-text-muted)]">Host</p>
            <p className="font-semibold text-[var(--ff-text)] mt-0.5">{meeting.host_name}</p>
          </div>
          <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3">
            <p className="text-[var(--ff-text-muted)]">Privacy</p>
            <p className="font-semibold text-[var(--ff-text)] mt-0.5">
              {meeting.is_shared ? "Shared with Team" : "Private (Invite Only)"}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--ff-text)]">Channel</label>
          <select
            value={meeting.channel_id ?? ""}
            onChange={(e) => {
              const cid = Number(e.target.value);
              if (cid) onMoveChannel(meeting, cid);
            }}
            className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
          >
            <option value="">No channel assigned</option>
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                # {ch.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--ff-text)]">
            Attended ({meeting.participants.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {meeting.participants.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ff-border)] bg-[var(--ff-bg)] px-2.5 py-1 text-[11px]"
              >
                <span
                  style={{ backgroundColor: p.avatar_color }}
                  className="w-4 h-4 rounded-full text-white text-[9px] font-bold inline-flex items-center justify-center"
                >
                  {getInitials(p.name)}
                </span>
                {p.name}
              </span>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--ff-border)]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--ff-border)] px-3.5 py-2 text-xs font-semibold text-[var(--ff-text-secondary)] cursor-pointer"
          >
            Close
          </button>
          <Link
            href={`/meetings/${meeting.id}`}
            onClick={onClose}
            className="rounded-xl bg-[var(--ff-accent)] px-4 py-2 text-xs font-semibold text-white"
          >
            Open Meeting Notepad
          </Link>
        </div>
      </div>
    </div>
  );
}
