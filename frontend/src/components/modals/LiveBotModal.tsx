"use client";

import React, { useState } from "react";
import { Bot, Video, Sparkles, X, Clock, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export function LiveBotModal() {
  const { isLiveBotOpen, setLiveBotOpen, toast } = useApp();
  const [meetingUrl, setMeetingUrl] = useState("");
  const [botName, setBotName] = useState("Fred (Fireflies Notetaker)");

  if (!isLiveBotOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast(
      "Live Bot Joining — Coming Soon",
      `Real-time bot dispatch for "${meetingUrl || "your call"}" is simulated in this demo. Upload or paste a transcript to test the full Notepad workflow!`,
      "info",
    );
    setLiveBotOpen(false);
    setMeetingUrl("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--ff-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--ff-accent-soft)] text-[var(--ff-accent)] flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--ff-text)]">
                Add Fred to Live Meeting
              </h2>
              <p className="text-xs text-[var(--ff-text-muted)]">
                Auto-join Zoom, Google Meet, or Microsoft Teams
              </p>
            </div>
          </div>
          <button
            onClick={() => setLiveBotOpen(false)}
            className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs text-[var(--ff-text)]">
              <span className="font-semibold">Coming Soon (Placeholder):</span> Live call bots &amp;
              real-time speech-to-text streaming are mocked in this build. Use{" "}
              <strong>New / Upload Meeting</strong> to test transcript parsing &amp; AI summaries!
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">
              Meeting Link (Zoom, Google Meet, Teams)
            </label>
            <div className="relative">
              <Video className="w-4 h-4 text-[var(--ff-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://zoom.us/j/9841234567"
                className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] pl-9 pr-3 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">
              Notetaker Display Name
            </label>
            <input
              type="text"
              value={botName}
              onChange={(e) => setBotName(e.target.value)}
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="flex items-center gap-2 rounded-lg bg-[var(--ff-surface-muted)] px-3 py-2 text-xs text-[var(--ff-text-muted)]">
              <Clock className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
              <span>Real-time STT: Coming Soon</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-[var(--ff-surface-muted)] px-3 py-2 text-xs text-[var(--ff-text-muted)]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>SOC2 Encrypted Bot</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setLiveBotOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white transition"
            >
              Simulate Bot Join
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
