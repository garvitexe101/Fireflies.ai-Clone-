"use client";

import React, { useRef, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Download,
  Star,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  ChevronDown,
} from "lucide-react";
import { formatTimestamp } from "@/lib/format";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import type { TranscriptSegment } from "@/types/meeting";

interface MediaPlayerBarProps {
  meetingId: number;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  playbackRate: number;
  isMuted: boolean;
  skipSilence: boolean;
  isStarred: boolean;
  commentCount: number;
  segments: TranscriptSegment[];
  activeSpeaker?: string;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onChangeRate: (rate: number) => void;
  onToggleMute: () => void;
  onToggleSkipSilence: () => void;
  onToggleStar: () => void;
  onOpenComments: () => void;
}

const RATES = [1, 1.25, 1.5, 2];

export function MediaPlayerBar({
  meetingId,
  duration,
  currentTime,
  isPlaying,
  playbackRate,
  isMuted,
  skipSilence,
  isStarred,
  commentCount,
  segments,
  activeSpeaker,
  onTogglePlay,
  onSeek,
  onChangeRate,
  onToggleMute,
  onToggleSkipSilence,
  onToggleStar,
  onOpenComments,
}: MediaPlayerBarProps) {
  const { toast } = useApp();
  const barRef = useRef<HTMLDivElement>(null);
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);

  const safeDuration = Math.max(duration, 1);
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  const handleScrub = (clientX: number) => {
    if (!barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(ratio * safeDuration);
  };

  const markers = segments
    .filter((s) => s.is_soundbite || s.is_highlighted)
    .map((s) => ({
      id: s.id,
      pct: Math.min(99, Math.max(1, (s.start_time / safeDuration) * 100)),
      label: `${formatTimestamp(s.start_time)} · ${s.speaker_name}`,
    }));

  return (
    <div className="no-print sticky bottom-0 z-30 h-12 border-t border-[var(--ff-border)] bg-[var(--ff-surface)] px-4 lg:px-5 flex items-center justify-between gap-4">
      {/* Left: Time + Skip Silence Popover */}
      <div className="relative flex items-center gap-2 shrink-0">
        <button
          onClick={() => setTimeMenuOpen((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--ff-text)] hover:text-[var(--ff-accent)] cursor-pointer"
        >
          <span>
            {formatTimestamp(currentTime)}{" "}
            <span className="text-[var(--ff-text-muted)] font-normal">
              / {formatTimestamp(safeDuration)}
            </span>
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
        </button>

        {activeSpeaker ? (
          <span className="hidden md:inline text-[11px] text-[var(--ff-accent)] font-medium truncate max-w-[110px]">
            · {activeSpeaker}
          </span>
        ) : null}

        {timeMenuOpen ? (
          <div className="absolute bottom-9 left-0 w-48 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-2 z-40 text-xs">
            <label className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[var(--ff-bg)] cursor-pointer">
              <span className="font-medium text-[var(--ff-text)]">Skip silence</span>
              <input
                type="checkbox"
                checked={skipSilence}
                onChange={onToggleSkipSilence}
                className="accent-[var(--ff-accent)]"
              />
            </label>
          </div>
        ) : null}
      </div>

      {/* Center: Speed, -15s, Solid Purple Play, +15s, Sleek Fireflies Scrubber */}
      <div className="flex-1 flex items-center gap-3 min-w-0 max-w-3xl">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              const nextIdx = (RATES.indexOf(playbackRate) + 1) % RATES.length;
              onChangeRate(RATES[nextIdx]);
            }}
            className="px-2 py-0.5 rounded border border-[var(--ff-border)] bg-[var(--ff-bg)] text-[11px] font-bold text-[var(--ff-text)] hover:border-[var(--ff-accent)] cursor-pointer"
            title="Playback speed"
          >
            {playbackRate}x
          </button>

          <button
            onClick={() => onSeek(Math.max(0, currentTime - 15))}
            className="p-1 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer flex items-center gap-0.5 text-[10px] font-semibold"
            title="Rewind 15s"
            aria-label="Rewind 15 seconds"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">15</span>
          </button>

          <button
            onClick={onTogglePlay}
            className="w-8 h-8 rounded-full bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white flex items-center justify-center shadow-xs transition cursor-pointer"
            aria-label={isPlaying ? "Pause playback" : "Start playback"}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 ml-0.5" />
            )}
          </button>

          <button
            onClick={() => onSeek(Math.min(safeDuration, currentTime + 15))}
            className="p-1 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer flex items-center gap-0.5 text-[10px] font-semibold"
            title="Forward 15s"
            aria-label="Forward 15 seconds"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">15</span>
          </button>
        </div>

        {/* Sleek Continuous Progress Scrubber */}
        <div
          ref={barRef}
          onClick={(e) => handleScrub(e.clientX)}
          role="slider"
          aria-label="Audio seek bar"
          aria-valuemin={0}
          aria-valuemax={safeDuration}
          aria-valuenow={Math.floor(currentTime)}
          tabIndex={0}
          className="relative flex-1 h-5 flex items-center cursor-pointer group select-none"
        >
          <div className="w-full h-1.5 rounded-full bg-[var(--ff-surface-muted)] overflow-hidden relative">
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full bg-[var(--ff-accent)] rounded-full transition-all duration-100"
            />
          </div>
          {markers.map((m) => (
            <span
              key={m.id}
              title={m.label}
              style={{ left: `${m.pct}%` }}
              className="absolute w-1.5 h-1.5 rounded-full bg-[#15B79E] -translate-x-1/2 pointer-events-none"
            />
          ))}
          <div
            style={{ left: `${progressPct}%` }}
            className="absolute w-3 h-3 rounded-full bg-[var(--ff-accent)] border-2 border-white shadow-xs -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity"
          />
        </div>
      </div>

      {/* Right: Volume, Download, Star, Comments, Thumbs */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={onToggleMute}
          className="p-1.5 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
          title={isMuted ? "Unmute audio cues" : "Mute audio cues"}
          aria-label="Toggle audio"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <a
          href={api.exportUrl(meetingId, "md")}
          className="hidden sm:inline-flex p-1.5 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
          title="Download Markdown transcript"
        >
          <Download className="w-4 h-4" />
        </a>

        <button
          onClick={onToggleStar}
          className="p-1.5 rounded text-[var(--ff-text-muted)] hover:text-amber-500 cursor-pointer"
          title="Favorite meeting"
        >
          <Star className={`w-4 h-4 ${isStarred ? "fill-amber-400 text-amber-400" : ""}`} />
        </button>

        <button
          onClick={onOpenComments}
          className="hidden sm:inline-flex items-center gap-1 p-1.5 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-accent)] cursor-pointer"
          title="View comments"
        >
          <MessageSquare className="w-4 h-4" />
          {commentCount > 0 ? <span className="text-[11px] font-bold">{commentCount}</span> : null}
        </button>

        <button
          onClick={() =>
            toast("Feedback recorded", "Thanks for rating transcription quality!", "info")
          }
          className="hidden md:inline-flex p-1.5 rounded text-[var(--ff-text-muted)] hover:text-[#15B79E] cursor-pointer"
          title="Helpful transcript"
        >
          <ThumbsUp className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => toast("Feedback recorded", "We'll use this to improve accuracy.", "info")}
          className="hidden md:inline-flex p-1.5 rounded text-[var(--ff-text-muted)] hover:text-[#FE5858] cursor-pointer"
          title="Report transcript issue"
        >
          <ThumbsDown className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
