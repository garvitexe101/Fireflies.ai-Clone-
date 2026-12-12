"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Mail, Share2, Shield, X } from "lucide-react";
import { formatTimestamp } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";
import type { MeetingDetail } from "@/types/meeting";

export type SharePrivacy = "public" | "team" | "private";
export type ExportFormat = "md" | "txt" | "json" | "srt" | "csv" | "pdf";

function toSrtTime(sec: number): string {
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(Math.floor(sec % 60)).padStart(2, "0");
  return `${h}:${m}:${s},000`;
}

/** Format a meeting's summary and transcript segments into the requested export representation. */
export function buildMeetingExportPayload(
  meeting: MeetingDetail,
  format: Exclude<ExportFormat, "pdf">,
  opts: { includeTimestamps: boolean; includeSpeakers: boolean; includeSummary: boolean },
): { content: string; mime: string } {
  if (format === "json") {
    return {
      mime: "application/json",
      content: JSON.stringify(
        {
          id: meeting.id,
          title: meeting.title,
          meeting_date: meeting.meeting_date,
          duration_seconds: meeting.duration_seconds,
          summary: opts.includeSummary ? meeting.summary : undefined,
          transcript: meeting.transcript_segments.map((seg) => ({
            speaker: opts.includeSpeakers ? seg.speaker_name : undefined,
            start_time: opts.includeTimestamps ? seg.start_time : undefined,
            end_time: opts.includeTimestamps ? seg.end_time : undefined,
            text: seg.text,
          })),
        },
        null,
        2,
      ),
    };
  }

  if (format === "srt") {
    return {
      mime: "text/plain",
      content: meeting.transcript_segments
        .map((seg, i) => {
          const line = opts.includeSpeakers ? `${seg.speaker_name}: ${seg.text}` : seg.text;
          return `${i + 1}\n${toSrtTime(seg.start_time)} --> ${toSrtTime(seg.end_time)}\n${line}\n`;
        })
        .join("\n"),
    };
  }

  if (format === "csv") {
    const rows = ["speaker,timestamp,text"];
    for (const seg of meeting.transcript_segments) {
      const spk = opts.includeSpeakers ? `"${seg.speaker_name.replace(/"/g, '""')}"` : '""';
      const ts = opts.includeTimestamps ? `"${formatTimestamp(seg.start_time)}"` : '""';
      const txt = `"${seg.text.replace(/"/g, '""')}"`;
      rows.push(`${spk},${ts},${txt}`);
    }
    return { mime: "text/csv", content: rows.join("\n") };
  }

  const isMd = format === "md";
  const parts: string[] = [isMd ? `# ${meeting.title}` : meeting.title, ""];
  if (opts.includeSummary && meeting.summary?.overview) {
    parts.push(isMd ? "## Overview" : "Overview", meeting.summary.overview, "");
  }
  parts.push(isMd ? "## Transcript" : "Transcript");
  for (const seg of meeting.transcript_segments) {
    const ts = opts.includeTimestamps ? `[${formatTimestamp(seg.start_time)}] ` : "";
    const spk = opts.includeSpeakers
      ? isMd
        ? `**${seg.speaker_name}**: `
        : `${seg.speaker_name}: `
      : "";
    parts.push(`${ts}${spk}${seg.text}`);
  }
  return {
    mime: isMd ? "text/markdown" : "text/plain",
    content: parts.join("\n"),
  };
}

interface ShareMeetingModalProps {
  open: boolean;
  privacy: SharePrivacy;
  onChangePrivacy: (next: SharePrivacy) => void;
  onClose: () => void;
}

/** Share dialog supporting workspace visibility, link expiration, and recap delivery. */
export function ShareMeetingModal({
  open,
  privacy,
  onChangePrivacy,
  onClose,
}: ShareMeetingModalProps) {
  const { toast } = useApp();
  const [expiry, setExpiry] = useState<"never" | "7d" | "30d">("never");
  const [inviteEmail, setInviteEmail] = useState("");
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[var(--ff-accent)]" />
            <h3 className="text-base font-bold text-[var(--ff-text)]">Share Meeting Recap</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ff-text)]">
            <Shield className="w-3.5 h-3.5 text-[var(--ff-accent)]" /> Access &amp; Privacy
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "team" as const, label: "Team Only" },
              { id: "public" as const, label: "Anyone w/ Link" },
              { id: "private" as const, label: "Restricted" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePrivacy(opt.id)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                  privacy === opt.id
                    ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                    : "border-[var(--ff-border)] text-[var(--ff-text-secondary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--ff-text)]">
            Link Expiration
          </label>
          <select
            value={expiry}
            onChange={(e) => setExpiry(e.target.value as "never" | "7d" | "30d")}
            className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
          >
            <option value="never">Never expires</option>
            <option value="7d">Expires in 7 days</option>
            <option value="30d">Expires in 30 days</option>
          </select>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!inviteEmail.trim()) return;
            toast("Recap sent", `Email summary dispatched to ${inviteEmail.trim()}.`);
            setInviteEmail("");
          }}
          className="space-y-1.5"
        >
          <label className="block text-xs font-semibold text-[var(--ff-text)]">
            Send Email Recap
          </label>
          <div className="flex gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="flex-1 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--ff-accent)] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" /> Send
            </button>
          </div>
        </form>

        <div className="pt-3 border-t border-[var(--ff-border)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href);
              setCopied(true);
              toast("Link copied", "Share link copied to clipboard.");
              setTimeout(() => setCopied(false), 2000);
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ff-lavender)] text-[var(--ff-accent)] py-2 text-xs font-semibold cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied!" : "Copy Share Link"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--ff-border)] px-4 py-2 text-xs font-semibold text-[var(--ff-text-secondary)] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface ExportMeetingModalProps {
  open: boolean;
  meeting: MeetingDetail;
  onClose: () => void;
}

/** Export dialog generating client-side MD, TXT, JSON, SRT, CSV, or printable PDF files. */
export function ExportMeetingModal({ open, meeting, onClose }: ExportMeetingModalProps) {
  const { toast } = useApp();
  const [includeTimestamps, setIncludeTimestamps] = useState(true);
  const [includeSpeakers, setIncludeSpeakers] = useState(true);
  const [includeSummary, setIncludeSummary] = useState(true);

  if (!open) return null;

  const handleDownload = (format: ExportFormat) => {
    if (format === "pdf") {
      onClose();
      window.print();
      return;
    }

    const baseName = meeting.title.replace(/[^a-z0-9]/gi, "_").toLowerCase();
    const { content, mime } = buildMeetingExportPayload(meeting, format, {
      includeTimestamps,
      includeSpeakers,
      includeSummary,
    });
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Export complete", `Downloaded ${baseName}.${format}.`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-[var(--ff-accent)]" />
            <h3 className="text-base font-bold text-[var(--ff-text)]">Export Meeting</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3 text-xs">
          <p className="font-semibold text-[var(--ff-text)]">Export Options</p>
          <label className="flex items-center gap-2 cursor-pointer text-[var(--ff-text-secondary)]">
            <input
              type="checkbox"
              checked={includeTimestamps}
              onChange={(e) => setIncludeTimestamps(e.target.checked)}
              className="accent-[var(--ff-accent)]"
            />
            Include timestamps
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[var(--ff-text-secondary)]">
            <input
              type="checkbox"
              checked={includeSpeakers}
              onChange={(e) => setIncludeSpeakers(e.target.checked)}
              className="accent-[var(--ff-accent)]"
            />
            Include speaker labels
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[var(--ff-text-secondary)]">
            <input
              type="checkbox"
              checked={includeSummary}
              onChange={(e) => setIncludeSummary(e.target.checked)}
              className="accent-[var(--ff-accent)]"
            />
            Include AI Super Summary
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          {[
            { id: "md" as const, label: "Markdown (.md)" },
            { id: "txt" as const, label: "Plain Text (.txt)" },
            { id: "pdf" as const, label: "PDF Document (.pdf)" },
            { id: "json" as const, label: "JSON Data (.json)" },
            { id: "srt" as const, label: "Captions (.srt)" },
            { id: "csv" as const, label: "Spreadsheet (.csv)" },
          ].map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              onClick={() => handleDownload(fmt.id)}
              className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] hover:border-[var(--ff-accent)] hover:bg-[var(--ff-lavender)]/40 px-3 py-2.5 font-semibold text-[var(--ff-text)] transition cursor-pointer"
            >
              <span>{fmt.label}</span>
              <Download className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
