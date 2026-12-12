"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  Bookmark,
  Copy,
  ExternalLink,
  FolderPlus,
  Globe,
  ListMusic,
  Lock,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { api } from "@/lib/api";
import { formatTimestamp, getInitials } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";
import type { Playlist, PlaylistSegmentItem } from "@/types/meeting";

interface EnrichedClip extends PlaylistSegmentItem {
  meeting_title?: string;
}

const ACCESS_LABELS: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  team: { label: "Team", icon: Users },
  private: { label: "Private", icon: Lock },
  public: { label: "Public Link", icon: Globe },
};

export default function SoundbitesPage() {
  const { toast } = useApp();

  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [allSoundbites, setAllSoundbites] = useState<EnrichedClip[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<"playlist" | "all">("playlist");
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [playingClipId, setPlayingClipId] = useState<number | null>(null);

  // New playlist modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newAccess, setNewAccess] = useState<"team" | "private" | "public">("team");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pls, meetings] = await Promise.all([api.listPlaylists(), api.listMeetings()]);
      setPlaylists(pls);
      setSelectedPlaylistId((prev) =>
        prev && pls.some((p) => p.id === prev) ? prev : (pls[0]?.id ?? null),
      );

      const meetingsWithClips = meetings.filter((m) => m.soundbite_count > 0);
      const details = await Promise.all(
        meetingsWithClips.map((m) => api.getMeeting(m.id).catch(() => null)),
      );

      const clips: EnrichedClip[] = [];
      for (const detail of details) {
        if (!detail) continue;
        for (const seg of detail.transcript_segments) {
          if (seg.is_soundbite) {
            clips.push({
              id: seg.id,
              meeting_id: seg.meeting_id,
              speaker_name: seg.speaker_name,
              start_time: seg.start_time,
              end_time: seg.end_time,
              text: seg.text,
              soundbite_title: seg.soundbite_title,
              meeting_title: detail.title,
            });
          }
        }
      }
      setAllSoundbites(clips);
    } catch (err) {
      toast(
        "Failed to load soundbites",
        err instanceof Error ? err.message : "Could not fetch playlists.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-advance / stop simulated clip playback after 4 seconds
  useEffect(() => {
    if (playingClipId === null) return;
    const timer = setTimeout(() => setPlayingClipId(null), 4000);
    return () => clearTimeout(timer);
  }, [playingClipId]);

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId],
  );

  const meetingTitleMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const clip of allSoundbites) {
      if (clip.meeting_title) map.set(clip.meeting_id, clip.meeting_title);
    }
    return map;
  }, [allSoundbites]);

  const displayedClips: EnrichedClip[] = useMemo(() => {
    const base =
      activeView === "all"
        ? allSoundbites
        : (activePlaylist?.segments ?? []).map((seg) => ({
            ...seg,
            meeting_title: meetingTitleMap.get(seg.meeting_id),
          }));

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        (c.soundbite_title || "").toLowerCase().includes(q) ||
        c.text.toLowerCase().includes(q) ||
        c.speaker_name.toLowerCase().includes(q) ||
        (c.meeting_title || "").toLowerCase().includes(q),
    );
  }, [activeView, allSoundbites, activePlaylist, meetingTitleMap, searchQuery]);

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const created = await api.createPlaylist({
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        access_level: newAccess,
      });
      setPlaylists((prev) => [created, ...prev]);
      setSelectedPlaylistId(created.id);
      setActiveView("playlist");
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      toast("Playlist created", `"${created.name}" is ready for soundbite clips.`);
    } catch (err) {
      toast(
        "Create failed",
        err instanceof Error ? err.message : "Could not create playlist.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlaylist = async (playlist: Playlist) => {
    try {
      await api.deletePlaylist(playlist.id);
      const nextList = playlists.filter((p) => p.id !== playlist.id);
      setPlaylists(nextList);
      if (selectedPlaylistId === playlist.id) {
        setSelectedPlaylistId(nextList[0]?.id ?? null);
      }
      toast("Playlist deleted", `"${playlist.name}" removed.`);
    } catch {
      toast("Error", "Could not delete playlist.", "error");
    }
  };

  const handleAddToPlaylist = async (playlistId: number, segmentId: number) => {
    try {
      const updated = await api.addSegmentToPlaylist(playlistId, segmentId);
      setPlaylists((prev) => prev.map((pl) => (pl.id === updated.id ? updated : pl)));
      toast("Clip added", `Added soundbite to "${updated.name}".`);
    } catch {
      toast("Error", "Could not add soundbite to playlist.", "error");
    }
  };

  const handleRemoveFromPlaylist = async (playlistId: number, segmentId: number) => {
    try {
      const updated = await api.removeSegmentFromPlaylist(playlistId, segmentId);
      setPlaylists((prev) => prev.map((pl) => (pl.id === updated.id ? updated : pl)));
      toast("Clip removed", `Removed soundbite from "${updated.name}".`);
    } catch {
      toast("Error", "Could not remove soundbite from playlist.", "error");
    }
  };

  const totalClipsInActive = displayedClips.length;
  const totalSeconds = displayedClips.reduce(
    (sum, c) => sum + Math.max(1, c.end_time - c.start_time),
    0,
  );

  return (
    <AppShell
      pageTitle="Soundbites & Playlists"
      headerActions={
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ff-accent)] hover:opacity-95 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5" /> New Playlist
        </button>
      }
    >
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Top Hero Strip */}
        <div className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[var(--ff-accent-soft)] text-[var(--ff-accent)] flex items-center justify-center shrink-0">
              <AudioLines className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[var(--ff-text)]">
                Soundbites &amp; Curated Playlists
              </h1>
              <p className="text-xs text-[var(--ff-text-secondary)] mt-0.5">
                Clip golden customer quotes, architecture decisions, and coachable call moments into
                shareable highlight reels.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveView("playlist")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition cursor-pointer ${
                activeView === "playlist"
                  ? "border-[var(--ff-accent)] bg-[var(--ff-accent-soft)] text-[var(--ff-accent)]"
                  : "border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-secondary)]"
              }`}
            >
              <ListMusic className="w-3.5 h-3.5" /> Playlists ({playlists.length})
            </button>
            <button
              onClick={() => setActiveView("all")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition cursor-pointer ${
                activeView === "all"
                  ? "border-[var(--ff-accent)] bg-[var(--ff-accent-soft)] text-[var(--ff-accent)]"
                  : "border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-secondary)]"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" /> All Soundbites ({allSoundbites.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Sidebar: Playlists Directory */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                Your Playlists
              </h2>
              <button
                onClick={() => setCreateOpen(true)}
                className="text-xs font-semibold text-[var(--ff-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Create
              </button>
            </div>

            {loading ? (
              <div className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 text-center text-xs text-[var(--ff-text-muted)]">
                Loading playlists...
              </div>
            ) : playlists.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 text-center space-y-2">
                <p className="text-xs font-medium text-[var(--ff-text)]">No playlists yet</p>
                <button
                  onClick={() => setCreateOpen(true)}
                  className="text-xs font-semibold text-[var(--ff-accent)] hover:underline cursor-pointer"
                >
                  Create your first playlist
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {playlists.map((pl) => {
                  const active = activeView === "playlist" && pl.id === selectedPlaylistId;
                  const meta = ACCESS_LABELS[pl.access_level] || ACCESS_LABELS.team;
                  const AccessIcon = meta.icon;
                  return (
                    <div
                      key={pl.id}
                      onClick={() => {
                        setSelectedPlaylistId(pl.id);
                        setActiveView("playlist");
                      }}
                      className={`group rounded-2xl border p-4 transition cursor-pointer ${
                        active
                          ? "border-[var(--ff-accent)] bg-[var(--ff-accent-soft)]/50 shadow-sm"
                          : "border-[var(--ff-border)] bg-[var(--ff-surface)] hover:border-[var(--ff-accent)]/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--ff-text)] truncate">
                            {pl.name}
                          </h3>
                          {pl.description ? (
                            <p className="text-xs text-[var(--ff-text-secondary)] line-clamp-2 mt-1">
                              {pl.description}
                            </p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePlaylist(pl);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-[var(--ff-text-muted)] hover:text-[#FE5858] transition cursor-pointer"
                          title="Delete playlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[var(--ff-border)] text-[11px] text-[var(--ff-text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <AccessIcon className="w-3 h-3" /> {meta.label}
                        </span>
                        <span className="font-semibold text-[var(--ff-text)]">
                          {pl.segments.length} clip{pl.segments.length === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right Panel: Selected Playlist / All Soundbites */}
          <section className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)]">
                    {activeView === "all"
                      ? "All Workspace Soundbites"
                      : activePlaylist?.name || "Select a Playlist"}
                  </h2>
                  <p className="text-xs text-[var(--ff-text-secondary)] mt-0.5">
                    {totalClipsInActive} clip{totalClipsInActive === 1 ? "" : "s"} ·{" "}
                    {formatTimestamp(totalSeconds)} total highlight runtime
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {activeView === "playlist" && activePlaylist ? (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `${window.location.origin}/soundbites?playlist=${activePlaylist.id}`,
                        );
                        toast("Playlist link copied", "Share URL copied to clipboard.");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface-muted)] hover:bg-[var(--ff-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ff-text)] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Share Playlist
                    </button>
                  ) : null}
                  {displayedClips[0] ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPlayingClipId((prev) =>
                          prev === displayedClips[0].id ? null : displayedClips[0].id,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ff-accent)] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Play Reel
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Filter Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--ff-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter clips by title, speaker, or quote text..."
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] pl-10 pr-4 py-2 text-xs text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
                />
              </div>

              {/* Clips List */}
              {displayedClips.length === 0 ? (
                <div className="py-12 text-center space-y-2 border border-dashed border-[var(--ff-border)] rounded-2xl">
                  <Sparkles className="w-6 h-6 text-[var(--ff-accent)] mx-auto" />
                  <p className="text-sm font-medium text-[var(--ff-text)]">No soundbites found</p>
                  <p className="text-xs text-[var(--ff-text-muted)] max-w-md mx-auto">
                    Open any meeting transcript, click the Soundbite clip icon next to a quote, and
                    add it directly to any playlist.
                  </p>
                  <Link
                    href="/meetings"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ff-accent)] hover:underline pt-1"
                  >
                    Browse Meetings <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedClips.map((clip) => {
                    const isPlaying = playingClipId === clip.id;
                    const duration = Math.round(Math.max(1, clip.end_time - clip.start_time));
                    return (
                      <article
                        key={`${activeView}-${activePlaylist?.id ?? "all"}-${clip.id}`}
                        className={`rounded-2xl border p-4 transition space-y-3 ${
                          isPlaying
                            ? "border-[var(--ff-accent)] bg-[var(--ff-accent-soft)]/35"
                            : "border-[var(--ff-border)] bg-[var(--ff-bg)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                setPlayingClipId((prev) => (prev === clip.id ? null : clip.id))
                              }
                              className="w-9 h-9 rounded-xl bg-[var(--ff-accent)] text-white flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90"
                              title={isPlaying ? "Pause clip" : "Play soundbite"}
                            >
                              {isPlaying ? (
                                <Pause className="w-4 h-4" />
                              ) : (
                                <Play className="w-4 h-4 ml-0.5" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold text-[var(--ff-text)] truncate">
                                {clip.soundbite_title || "Soundbite Highlight"}
                              </h3>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ff-text-muted)]">
                                <span className="inline-flex items-center gap-1 font-medium text-[var(--ff-text)]">
                                  <span className="w-4 h-4 rounded-full bg-[var(--ff-accent-soft)] text-[var(--ff-accent)] text-[9px] font-bold inline-flex items-center justify-center">
                                    {getInitials(clip.speaker_name)}
                                  </span>
                                  {clip.speaker_name}
                                </span>
                                <span>·</span>
                                <span className="font-mono text-[var(--ff-accent)]">
                                  {formatTimestamp(clip.start_time)} -{" "}
                                  {formatTimestamp(clip.end_time)}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-[#101828] text-white font-mono text-[10px]">
                                  {duration}s
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/meetings/${clip.meeting_id}?t=${Math.floor(clip.start_time)}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ff-text-secondary)] hover:text-[var(--ff-text)]"
                            >
                              {clip.meeting_title || `Meeting #${clip.meeting_id}`}
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(
                                  `${window.location.origin}/meetings/${clip.meeting_id}?t=${Math.floor(
                                    clip.start_time,
                                  )}`,
                                );
                                toast("Link copied", "Soundbite deep link copied.");
                              }}
                              className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                              title="Copy clip URL"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {activeView === "playlist" && activePlaylist ? (
                              <button
                                type="button"
                                onClick={() => handleRemoveFromPlaylist(activePlaylist.id, clip.id)}
                                className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:text-[#FE5858] cursor-pointer"
                                title="Remove from playlist"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[var(--ff-text-secondary)] pl-11">
                          &ldquo;{clip.text}&rdquo;
                        </p>

                        {isPlaying ? (
                          <div className="pl-11">
                            <div className="h-1.5 rounded-full bg-[var(--ff-border)] overflow-hidden">
                              <div className="h-full w-2/3 bg-[var(--ff-accent)] animate-pulse rounded-full" />
                            </div>
                          </div>
                        ) : null}

                        {activeView === "all" && playlists.length > 0 ? (
                          <div className="pl-11 flex items-center gap-2">
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                const pid = Number(e.target.value);
                                if (pid) {
                                  handleAddToPlaylist(pid, clip.id);
                                  e.target.value = "";
                                }
                              }}
                              className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1 text-[11px] text-[var(--ff-text)] cursor-pointer"
                            >
                              <option value="" disabled>
                                + Add to playlist...
                              </option>
                              {playlists.map((pl) => (
                                <option key={pl.id} value={pl.id}>
                                  {pl.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Create Playlist Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--ff-text)]">
                Create Soundbite Playlist
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePlaylist} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-secondary)] mb-1">
                  Playlist Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Enterprise Pricing Feedback"
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3.5 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-secondary)] mb-1">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Highlights from customer calls and product syncs..."
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3.5 py-2 text-xs text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-secondary)] mb-1">
                  Visibility
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["team", "private", "public"] as const).map((acc) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => setNewAccess(acc)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize cursor-pointer ${
                        newAccess === acc
                          ? "border-[var(--ff-accent)] bg-[var(--ff-accent-soft)] text-[var(--ff-accent)]"
                          : "border-[var(--ff-border)] text-[var(--ff-text-secondary)]"
                      }`}
                    >
                      {acc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-[var(--ff-border)] px-4 py-2 text-xs font-semibold text-[var(--ff-text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[var(--ff-accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {saving ? "Creating..." : "Create Playlist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
