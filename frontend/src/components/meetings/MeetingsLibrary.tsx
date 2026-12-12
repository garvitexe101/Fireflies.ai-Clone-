"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Search,
  Trash2,
  Pencil,
  Plus,
  ArrowUpDown,
  FileText,
  Users,
  ChevronRight,
  Hash,
  Lock,
  Upload,
  Star,
  FolderKanban,
  Filter,
  Mic,
  MoreHorizontal,
  Share2,
  Link2,
  Download,
  Info,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  formatDuration,
  formatMeetingDate,
  getDateGroupLabel,
  getInitials,
  platformLabel,
} from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";
import { AppShell } from "@/components/layout/AppShell";
import { CreateMeetingModal } from "@/components/modals/CreateMeetingModal";
import { EditMeetingModal } from "@/components/modals/EditMeetingModal";
import { MeetingInfoModal } from "@/components/modals/MeetingInfoModal";
import type { Channel, MeetingListItem, Tag } from "@/types/meeting";

type DatePreset = "all" | "today" | "week" | "month";
type ScopeType = "all" | "my" | "shared" | "uploads" | "voice";

export function MeetingsLibrary() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useApp();

  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);

  const [scope, setScope] = useState<ScopeType>((searchParams.get("scope") as ScopeType) || "all");
  const [selectedChannelId, setSelectedChannelId] = useState<number | null>(
    searchParams.get("channel") ? Number(searchParams.get("channel")) : null,
  );
  const [channelSearch, setChannelSearch] = useState("");
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelPrivate, setNewChannelPrivate] = useState(false);

  const [search, setSearch] = useState("");
  const [participantFilter, setParticipantFilter] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>(searchParams.get("tag") || "");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "duration" | "title">("newest");
  const [showFilters, setShowFilters] = useState(false);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkMoveChannelId, setBulkMoveChannelId] = useState("");
  const [rowMenuId, setRowMenuId] = useState<number | null>(null);
  const [infoMeeting, setInfoMeeting] = useState<MeetingListItem | null>(null);
  const [createOpen, setCreateOpen] = useState(searchParams.get("new") === "1");
  const [createMode, setCreateMode] = useState<"upload" | "paste" | "manual">(
    (searchParams.get("mode") as "upload" | "paste" | "manual") || "upload",
  );
  const [editingMeeting, setEditingMeeting] = useState<MeetingListItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (scope === "voice") {
        setMeetings([]);
        setLoading(false);
        return;
      }

      let dateFrom: string | undefined;
      const now = new Date();
      if (datePreset === "today") {
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      } else if (datePreset === "week") {
        dateFrom = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
      } else if (datePreset === "month") {
        dateFrom = new Date(now.getTime() - 30 * 24 * 3600 * 1000).toISOString();
      }

      const [meetingList, tagList, channelList] = await Promise.all([
        api.listMeetings({
          search: search.trim() || undefined,
          participant: participantFilter || undefined,
          tag: selectedTag || undefined,
          channel_id: selectedChannelId ?? undefined,
          scope: scope !== "all" ? (scope as "my" | "shared" | "uploads") : undefined,
          date_from: dateFrom,
          sort,
        }),
        api.listTags(),
        api.listChannels(),
      ]);
      setMeetings(meetingList);
      setTags(tagList);
      setChannels(channelList);
    } catch (err) {
      toast(
        "Could not load meetings",
        err instanceof Error ? err.message : "Make sure the FastAPI backend is running.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [search, participantFilter, selectedTag, selectedChannelId, scope, datePreset, sort, toast]);

  useEffect(() => {
    const t = setTimeout(loadData, 120);
    return () => clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    const tagParam = searchParams.get("tag");
    if (tagParam !== null) setSelectedTag(tagParam);
    const scopeParam = searchParams.get("scope") as ScopeType | null;
    if (scopeParam) setScope(scopeParam);
    if (searchParams.get("new") === "1") {
      setCreateMode((searchParams.get("mode") as "upload" | "paste" | "manual") || "upload");
      setCreateOpen(true);
    }
  }, [searchParams]);

  const uniqueParticipants = useMemo(() => {
    const set = new Set<string>();
    meetings.forEach((m) => m.participants.forEach((p) => set.add(p.name)));
    return Array.from(set).sort();
  }, [meetings]);

  const filteredChannels = useMemo(() => {
    const q = channelSearch.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter((c) => c.name.toLowerCase().includes(q));
  }, [channels, channelSearch]);

  const groupedMeetings = useMemo(() => {
    if (sort !== "newest" && sort !== "oldest") {
      return [{ label: "All Matching Meetings", items: meetings }];
    }
    const groups = new Map<string, MeetingListItem[]>();
    meetings.forEach((m) => {
      const label = getDateGroupLabel(m.meeting_date);
      const arr = groups.get(label) || [];
      arr.push(m);
      groups.set(label, arr);
    });
    return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
  }, [meetings, sort]);

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(selectedIds.map((id) => api.deleteMeeting(id)));
      toast("Meetings deleted", `${selectedIds.length} meeting(s) removed.`);
      setSelectedIds([]);
      await loadData();
    } catch {
      toast("Bulk delete failed", "Could not delete selected meetings.", "error");
    }
  };

  const handleDelete = async (m: MeetingListItem) => {
    try {
      await api.deleteMeeting(m.id);
      toast("Meeting deleted", `"${m.title}" was removed.`);
      await loadData();
    } catch {
      toast("Delete failed", "Could not delete meeting", "error");
    }
  };

  const handleToggleStar = async (m: MeetingListItem) => {
    try {
      await api.updateMeeting(m.id, { is_starred: !m.is_starred });
      await loadData();
    } catch {
      toast("Error", "Could not update favorite status.", "error");
    }
  };

  const handleBulkMoveToChannel = async (channelId: number) => {
    if (selectedIds.length === 0 || !channelId) return;
    try {
      await Promise.all(selectedIds.map((id) => api.updateMeeting(id, { channel_id: channelId })));
      const targetChannel = channels.find((c) => c.id === channelId);
      toast(
        "Moved to channel",
        `${selectedIds.length} meeting(s) moved to #${targetChannel?.name || "channel"}.`,
      );
      setSelectedIds([]);
      setBulkMoveChannelId("");
      await loadData();
    } catch {
      toast("Move failed", "Could not move selected meetings.", "error");
    }
  };

  const handleMoveMeetingToChannel = async (m: MeetingListItem, channelId: number) => {
    try {
      await api.updateMeeting(m.id, { channel_id: channelId });
      const ch = channels.find((c) => c.id === channelId);
      toast("Channel updated", `"${m.title}" moved to #${ch?.name || "channel"}.`);
      setRowMenuId(null);
      await loadData();
      if (infoMeeting && infoMeeting.id === m.id) {
        setInfoMeeting({ ...m, channel_id: channelId, channel_name: ch?.name || null });
      }
    } catch {
      toast("Error", "Could not move meeting to channel.", "error");
    }
  };

  const handleQuickDownload = async (m: MeetingListItem) => {
    try {
      const detail = await api.getMeeting(m.id);
      const md = [
        `# ${detail.title}`,
        `Date: ${formatMeetingDate(detail.meeting_date)}`,
        "",
        "## Overview",
        detail.summary?.overview || detail.description || "",
        "",
        "## Transcript",
        ...detail.transcript_segments.map((s) => `**${s.speaker_name}**: ${s.text}`),
      ].join("\n");
      const blob = new Blob([md], { type: "text/markdown" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${detail.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.md`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Export downloaded", `Saved Markdown summary for "${m.title}".`);
      setRowMenuId(null);
    } catch {
      toast("Download failed", "Could not export meeting notes.", "error");
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    try {
      const ch = await api.createChannel({
        name: newChannelName.trim(),
        is_private: newChannelPrivate,
      });
      setNewChannelName("");
      setCreatingChannel(false);
      setSelectedChannelId(ch.id);
      setScope("all");
      await loadData();
      toast("Channel created", `#${ch.name} is ready.`);
    } catch {
      toast("Failed", "Could not create channel.", "error");
    }
  };

  return (
    <AppShell
      pageTitle="Meetings"
      onNewMeetingClick={() => {
        setCreateMode("upload");
        setCreateOpen(true);
      }}
    >
      <div className="flex min-h-[calc(100vh-3.25rem)]">
        {/* Fireflies Secondary Channels Sidebar */}
        <aside className="hidden md:flex w-52 shrink-0 border-r border-[var(--ff-border)] bg-[var(--ff-surface)] flex-col p-3 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={channelSearch}
              onChange={(e) => setChannelSearch(e.target.value)}
              placeholder="Search channels"
              className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] pl-8 pr-2.5 py-1.5 text-xs text-[var(--ff-text)] focus:outline-none focus:ring-1 focus:ring-[var(--ff-accent)]"
            />
          </div>

          <div className="space-y-0.5 text-xs font-medium">
            {[
              { id: "my" as const, label: "My Meetings", icon: Hash },
              { id: "all" as const, label: "All Meetings", icon: FolderKanban },
              { id: "shared" as const, label: "Shared With Me", icon: Users },
              { id: "voice" as const, label: "Voice Agent Meetings", icon: Mic },
              { id: "uploads" as const, label: "Uploads", icon: Upload },
            ].map((item) => {
              const Icon = item.icon;
              const active = scope === item.id && selectedChannelId === null;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setScope(item.id);
                    setSelectedChannelId(null);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition cursor-pointer ${
                    active
                      ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                      : "text-[var(--ff-text-secondary)] hover:bg-[var(--ff-surface-muted)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* All Channels List */}
          <div className="pt-2 border-t border-[var(--ff-border)] flex-1 overflow-y-auto space-y-1">
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-muted)]">
                All channels
              </span>
              <button
                onClick={() => setCreatingChannel((v) => !v)}
                className="p-1 rounded hover:bg-[var(--ff-surface-muted)] text-[var(--ff-text-muted)] hover:text-[var(--ff-accent)] cursor-pointer"
                title="Create channel"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {creatingChannel ? (
              <form
                onSubmit={handleCreateChannel}
                className="p-2 rounded-lg bg-[var(--ff-bg)] border border-[var(--ff-border)] space-y-2 mb-2"
              >
                <input
                  type="text"
                  required
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="Channel name"
                  className="w-full rounded border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2 py-1 text-xs"
                />
                <label className="flex items-center gap-1.5 text-[11px] text-[var(--ff-text-muted)]">
                  <input
                    type="checkbox"
                    checked={newChannelPrivate}
                    onChange={(e) => setNewChannelPrivate(e.target.checked)}
                    className="accent-[var(--ff-accent)]"
                  />
                  Private channel
                </label>
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setCreatingChannel(false)}
                    className="px-2 py-0.5 text-[11px] text-[var(--ff-text-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-2 py-0.5 rounded bg-[var(--ff-accent)] text-white text-[11px] font-semibold"
                  >
                    Add
                  </button>
                </div>
              </form>
            ) : null}

            {filteredChannels.map((ch) => {
              const active = selectedChannelId === ch.id;
              return (
                <button
                  key={ch.id}
                  onClick={() => {
                    setSelectedChannelId(active ? null : ch.id);
                    setScope("all");
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                    active
                      ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                      : "text-[var(--ff-text-secondary)] hover:bg-[var(--ff-surface-muted)]"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {ch.is_private ? (
                      <Lock className="w-3 h-3 shrink-0 text-[var(--ff-text-muted)]" />
                    ) : (
                      <Hash className="w-3.5 h-3.5 shrink-0" style={{ color: ch.color }} />
                    )}
                    <span className="truncate">{ch.name}</span>
                  </span>
                  <span className="text-[10px] text-[var(--ff-text-muted)]">
                    {ch.meeting_count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Flat Tabular Meetings List */}
        <div className="flex-1 min-w-0 bg-[var(--ff-surface)]">
          {/* Top Controls Strip */}
          <div className="px-5 py-3 border-b border-[var(--ff-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: "all" as const, label: "All Meetings" },
                { id: "my" as const, label: "Hosted by me" },
                { id: "shared" as const, label: "Shared with me" },
                { id: "uploads" as const, label: "Uploads" },
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => {
                    setScope(pill.id);
                    setSelectedChannelId(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    scope === pill.id && selectedChannelId === null
                      ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                      : "text-[var(--ff-text-secondary)] hover:bg-[var(--ff-surface-muted)]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter meetings..."
                  className="w-44 sm:w-56 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] pl-8 pr-2.5 py-1.5 text-xs text-[var(--ff-text)] focus:outline-none focus:ring-1 focus:ring-[var(--ff-accent)]"
                />
              </div>

              <button
                onClick={() => setShowFilters((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                  showFilters
                    ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                    : "border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text)]"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                Filters
              </button>

              <button
                onClick={() => {
                  setCreateMode("upload");
                  setCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
            </div>
          </div>

          {/* Expandable Filter Row */}
          {showFilters || selectedTag || participantFilter || datePreset !== "all" ? (
            <div className="px-5 py-2.5 border-b border-[var(--ff-border)] bg-[var(--ff-bg)] flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Users className="w-3 h-3 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <select
                  value={participantFilter}
                  onChange={(e) => setParticipantFilter(e.target.value)}
                  className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] pl-7 pr-2 py-1 text-xs"
                >
                  <option value="">All Participants</option>
                  {uniqueParticipants.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="relative">
                <Calendar className="w-3 h-3 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <select
                  value={datePreset}
                  onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                  className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] pl-7 pr-2 py-1 text-xs"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="week">Last 7 Days</option>
                  <option value="month">Last 30 Days</option>
                </select>
              </div>
              <div className="relative">
                <ArrowUpDown className="w-3 h-3 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <select
                  value={sort}
                  onChange={(e) =>
                    setSort(e.target.value as "newest" | "oldest" | "duration" | "title")
                  }
                  className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] pl-7 pr-2 py-1 text-xs"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="duration">Longest First</option>
                  <option value="title">Title A–Z</option>
                </select>
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {tags.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedTag(selectedTag === t.name ? "" : t.name)}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                      selectedTag === t.name
                        ? "bg-[var(--ff-lavender)] border-[var(--ff-lavender-border)] text-[var(--ff-accent)]"
                        : "bg-[var(--ff-surface)] border-[var(--ff-border)] text-[var(--ff-text-muted)]"
                    }`}
                  >
                    #{t.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Uploads Dropzone */}
          {scope === "uploads" ? (
            <div className="p-5 border-b border-[var(--ff-border)]">
              <button
                type="button"
                onClick={() => {
                  setCreateMode("upload");
                  setCreateOpen(true);
                }}
                className="w-full rounded-xl border-2 border-dashed border-[var(--ff-lavender-border)] bg-[var(--ff-lavender)]/60 hover:bg-[var(--ff-lavender)] p-7 text-center transition cursor-pointer"
              >
                <Upload className="w-8 h-8 text-[var(--ff-accent)] mx-auto mb-2" />
                <p className="text-sm font-bold text-[var(--ff-text)]">
                  Upload audio, video, or transcript recordings
                </p>
                <p className="text-xs text-[var(--ff-text-muted)] mt-1">
                  Supports .txt, .vtt, .srt, .json (plus simulated .mp3, .wav, .m4a, .mp4, .webm)
                </p>
                <span className="mt-3 inline-block px-4 py-1.5 rounded-lg bg-[var(--ff-accent)] text-white text-xs font-semibold">
                  Browse Files
                </span>
              </button>
            </div>
          ) : null}

          {/* Bulk Selection Strip */}
          {selectedIds.length > 0 ? (
            <div className="px-5 py-2 border-b border-[var(--ff-border)] bg-[var(--ff-lavender)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--ff-accent)]">
                {selectedIds.length} meeting(s) selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {channels.length > 0 ? (
                  <select
                    value={bulkMoveChannelId}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBulkMoveChannelId(e.target.value);
                      if (val) handleBulkMoveToChannel(val);
                    }}
                    aria-label="Bulk move to channel"
                    className="rounded-lg border border-[var(--ff-accent)]/30 bg-[var(--ff-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ff-text)] cursor-pointer"
                  >
                    <option value="">Move to Channel...</option>
                    {channels.map((c) => (
                      <option key={c.id} value={c.id}>
                        # {c.name}
                      </option>
                    ))}
                  </select>
                ) : null}
                <button
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1 rounded text-[var(--ff-text-secondary)] cursor-pointer"
                >
                  Clear
                </button>
                <button
                  onClick={handleBulkDelete}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#FE5858] text-white font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Selected
                </button>
              </div>
            </div>
          ) : null}

          {/* Flat Fireflies Table Header */}
          <div className="hidden lg:grid grid-cols-12 items-center px-5 py-2 border-b border-[var(--ff-border)] bg-[var(--ff-bg)]/60 text-[11px] font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
            <span className="col-span-5 pl-6">Meeting</span>
            <span className="col-span-2">Channel</span>
            <span className="col-span-2">Date &amp; Time</span>
            <span className="col-span-1">Duration</span>
            <span className="col-span-2 text-right">Actions</span>
          </div>

          {/* Flat Tabular Date-Grouped Rows */}
          {loading ? (
            <div className="p-6 space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-lg bg-[var(--ff-surface-muted)] animate-pulse"
                />
              ))}
            </div>
          ) : scope === "voice" ? (
            <div className="p-14 text-center space-y-2">
              <Mic className="w-9 h-9 text-[var(--ff-accent)] mx-auto opacity-80" />
              <h3 className="text-sm font-bold text-[var(--ff-text)]">
                Voice Agent Meetings — Coming Soon
              </h3>
              <p className="text-xs text-[var(--ff-text-muted)] max-w-md mx-auto">
                Automated outbound &amp; inbound AI Voice Agent call transcripts will appear in this
                channel once enabled.
              </p>
            </div>
          ) : meetings.length === 0 ? (
            <div className="p-14 text-center space-y-2">
              <FileText className="w-9 h-9 text-[var(--ff-accent)] mx-auto opacity-80" />
              <h3 className="text-sm font-bold text-[var(--ff-text)]">No meetings found</h3>
              <p className="text-xs text-[var(--ff-text-muted)]">
                Clear your filters or upload a new transcript to create a Fireflies Notepad.
              </p>
            </div>
          ) : (
            <div>
              {groupedMeetings.map((group) => (
                <section key={group.label}>
                  <div className="px-5 py-2 bg-[var(--ff-bg)]/40 border-b border-[var(--ff-border)] text-[11px] font-bold text-[var(--ff-text-muted)]">
                    {group.label} · {group.items.length} Meeting
                    {group.items.length === 1 ? "" : "s"}
                  </div>

                  <div className="divide-y divide-[var(--ff-border)]">
                    {group.items.map((m) => {
                      const checked = selectedIds.includes(m.id);
                      return (
                        <div
                          key={m.id}
                          className="group grid grid-cols-1 lg:grid-cols-12 items-center gap-2 px-5 py-3 hover:bg-[var(--ff-lavender)]/30 transition"
                        >
                          {/* Meeting Title + Square Avatar */}
                          <div className="lg:col-span-5 flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleSelect(m.id)}
                              className="rounded accent-[var(--ff-accent)] cursor-pointer shrink-0"
                              aria-label={`Select ${m.title}`}
                            />
                            <div
                              style={{
                                backgroundColor: m.participants[0]?.avatar_color || "#6938EF",
                              }}
                              className="w-7 h-7 rounded-md text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                            >
                              {getInitials(m.host_name || m.title)}
                            </div>
                            <Link href={`/meetings/${m.id}`} className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-[var(--ff-text)] group-hover:text-[var(--ff-accent)] truncate">
                                {m.title}
                              </p>
                              <p className="text-[11px] text-[var(--ff-text-muted)] truncate">
                                {platformLabel(m.platform)} ·{" "}
                                {m.participants.map((p) => p.name).join(", ")}
                              </p>
                            </Link>
                          </div>

                          {/* Channel */}
                          <div className="lg:col-span-2 pl-7 lg:pl-0">
                            {m.channel_name ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--ff-lavender)] text-[var(--ff-accent)] text-[11px] font-medium truncate max-w-full">
                                # {m.channel_name}
                              </span>
                            ) : (
                              <span className="text-xs text-[var(--ff-text-muted)]">—</span>
                            )}
                          </div>

                          {/* Date & Time */}
                          <div className="lg:col-span-2 pl-7 lg:pl-0 text-xs text-[var(--ff-text-secondary)]">
                            {formatMeetingDate(m.meeting_date)}
                          </div>

                          {/* Duration */}
                          <div className="lg:col-span-1 pl-7 lg:pl-0 text-xs text-[var(--ff-text-muted)] font-mono">
                            {formatDuration(m.duration_seconds)}
                          </div>

                          {/* Actions */}
                          <div className="lg:col-span-2 flex items-center justify-end gap-1 relative">
                            <button
                              onClick={() => handleToggleStar(m)}
                              className="p-1.5 rounded text-[var(--ff-text-muted)] hover:text-amber-500 cursor-pointer"
                              title="Star meeting"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  m.is_starred ? "fill-amber-400 text-amber-400" : ""
                                }`}
                              />
                            </button>
                            <button
                              onClick={() => setInfoMeeting(m)}
                              className="p-1.5 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                              title="Meeting info"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                            <div className="relative">
                              <button
                                onClick={() =>
                                  setRowMenuId((prev) => (prev === m.id ? null : m.id))
                                }
                                className="p-1.5 rounded text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                                title="More actions"
                                aria-label={`Actions for ${m.title}`}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              {rowMenuId === m.id ? (
                                <div className="absolute right-0 mt-1 w-52 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-1.5 z-40 text-xs">
                                  <button
                                    onClick={() => {
                                      setInfoMeeting(m);
                                      setRowMenuId(null);
                                    }}
                                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ff-surface-muted)] text-left cursor-pointer"
                                  >
                                    <Info className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />{" "}
                                    Meeting Info
                                  </button>
                                  <button
                                    onClick={async () => {
                                      await api.updateMeeting(m.id, { is_shared: !m.is_shared });
                                      navigator.clipboard?.writeText(
                                        `${window.location.origin}/meetings/${m.id}`,
                                      );
                                      toast(
                                        m.is_shared ? "Set to private" : "Shared with team",
                                        "Meeting link copied to clipboard.",
                                      );
                                      setRowMenuId(null);
                                      await loadData();
                                    }}
                                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ff-surface-muted)] text-left cursor-pointer"
                                  >
                                    <Share2 className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
                                    {m.is_shared ? "Make Private" : "Share & Copy Link"}
                                  </button>
                                  <button
                                    onClick={() => {
                                      navigator.clipboard?.writeText(
                                        `${window.location.origin}/meetings/${m.id}`,
                                      );
                                      toast("Link copied", "Meeting URL copied.");
                                      setRowMenuId(null);
                                    }}
                                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ff-surface-muted)] text-left cursor-pointer"
                                  >
                                    <Link2 className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />{" "}
                                    Copy Link
                                  </button>
                                  <button
                                    onClick={() => handleQuickDownload(m)}
                                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ff-surface-muted)] text-left cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />{" "}
                                    Download Notes (.md)
                                  </button>
                                  {channels.length > 0 ? (
                                    <div className="px-2.5 py-1.5 border-y border-[var(--ff-border)] my-1">
                                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ff-text-muted)] mb-1">
                                        Move to Channel
                                      </p>
                                      <select
                                        value={m.channel_id ?? ""}
                                        onChange={(e) => {
                                          const cid = Number(e.target.value);
                                          if (cid) handleMoveMeetingToChannel(m, cid);
                                        }}
                                        className="w-full rounded border border-[var(--ff-border)] bg-[var(--ff-bg)] px-2 py-1 text-[11px] cursor-pointer"
                                      >
                                        <option value="" disabled>
                                          Select channel...
                                        </option>
                                        {channels.map((ch) => (
                                          <option key={ch.id} value={ch.id}>
                                            # {ch.name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  ) : null}
                                  <button
                                    onClick={() => {
                                      setEditingMeeting(m);
                                      setRowMenuId(null);
                                    }}
                                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ff-surface-muted)] text-left cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />{" "}
                                    Rename
                                  </button>
                                  <button
                                    onClick={() => {
                                      setRowMenuId(null);
                                      handleDelete(m);
                                    }}
                                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[#FE5858] hover:bg-[#FE5858]/10 text-left font-medium cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              ) : null}
                            </div>
                            <Link
                              href={`/meetings/${m.id}`}
                              className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md text-xs font-semibold text-[var(--ff-accent)] hover:bg-[var(--ff-lavender)]"
                            >
                              Details
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      <CreateMeetingModal
        open={createOpen}
        defaultMode={createMode}
        defaultChannelId={selectedChannelId ?? undefined}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => router.push(`/meetings/${created.id}`)}
      />

      <EditMeetingModal
        open={Boolean(editingMeeting)}
        meeting={editingMeeting}
        onClose={() => setEditingMeeting(null)}
        onSaved={loadData}
      />

      <MeetingInfoModal
        meeting={infoMeeting}
        channels={channels}
        onClose={() => setInfoMeeting(null)}
        onMoveChannel={handleMoveMeetingToChannel}
      />
    </AppShell>
  );
}
