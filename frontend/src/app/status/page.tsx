"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, CheckCircle2, Clock, Bot, Video } from "lucide-react";
import { api } from "@/lib/api";
import { formatDuration, formatMeetingDate, platformLabel } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import type { MeetingListItem } from "@/types/meeting";

export default function MeetingStatusPage() {
  const { setLiveBotOpen } = useApp();
  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");

  useEffect(() => {
    api
      .listMeetings({ sort: "newest" })
      .then(setMeetings)
      .catch(() => {});
  }, []);

  return (
    <AppShell pageTitle="Meeting Status">
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[var(--ff-text)]">Meeting Status Monitor</h1>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
              Track live Fred Notetaker bot sessions, transcription queue, and completed recordings.
            </p>
          </div>
          <button
            onClick={() => setLiveBotOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white px-4 py-2 text-xs font-semibold cursor-pointer self-start"
          >
            <Bot className="w-4 h-4" />
            Dispatch Fred to Live Call
          </button>
        </div>

        <div className="flex items-center gap-2">
          {[
            { id: "all" as const, label: `All (${meetings.length})` },
            { id: "active" as const, label: "Active / Processing (0)" },
            { id: "completed" as const, label: `Completed (${meetings.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                filter === t.id
                  ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                  : "bg-[var(--ff-surface)] border border-[var(--ff-border)] text-[var(--ff-text-secondary)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] divide-y divide-[var(--ff-border)]">
          {filter === "active" ? (
            <div className="p-10 text-center space-y-2">
              <Activity className="w-8 h-8 text-[var(--ff-accent)] mx-auto opacity-80" />
              <p className="text-sm font-semibold text-[var(--ff-text)]">
                No live calls currently in progress
              </p>
              <p className="text-xs text-[var(--ff-text-muted)]">
                Real-time bot capture is simulated in this demo. All uploaded transcripts process
                immediately.
              </p>
            </div>
          ) : (
            meetings.map((m) => (
              <div
                key={m.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#15B79E]/10 text-[#15B79E] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={`/meetings/${m.id}`}
                      className="text-sm font-semibold text-[var(--ff-text)] hover:text-[var(--ff-accent)] truncate block"
                    >
                      {m.title}
                    </Link>
                    <p className="text-xs text-[var(--ff-text-muted)] flex items-center gap-2 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Video className="w-3 h-3" />
                        {platformLabel(m.platform)}
                      </span>
                      <span>·</span>
                      <span>{formatMeetingDate(m.meeting_date)}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDuration(m.duration_seconds)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#15B79E]/10 text-[#15B79E]">
                    Completed
                  </span>
                  <Link
                    href={`/meetings/${m.id}`}
                    className="px-3 py-1 rounded-lg border border-[var(--ff-border)] text-xs font-semibold hover:border-[var(--ff-accent)]"
                  >
                    Open Notepad
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
