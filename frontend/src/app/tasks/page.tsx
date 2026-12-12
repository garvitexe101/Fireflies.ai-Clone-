"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckSquare, Square, Clock, Trash2, Search, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import type { GlobalTaskItem } from "@/types/meeting";

export default function TasksPage() {
  const { toast } = useApp();
  const [tasks, setTasks] = useState<GlobalTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"open" | "done" | "all">("open");
  const [search, setSearch] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");

  const loadTasks = async () => {
    try {
      const list = await api.listAllTasks();
      setTasks(list);
    } catch {
      toast("Error", "Could not load action items.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const assignees = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (t.assignee) set.add(t.assignee);
    });
    return Array.from(set).sort();
  }, [tasks]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter === "open" && t.is_completed) return false;
      if (statusFilter === "done" && !t.is_completed) return false;
      if (assigneeFilter && t.assignee !== assigneeFilter) return false;
      if (
        search.trim() &&
        !t.text.toLowerCase().includes(search.toLowerCase()) &&
        !t.meeting_title.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, statusFilter, assigneeFilter, search]);

  const handleToggle = async (t: GlobalTaskItem) => {
    try {
      await api.updateActionItem(t.id, { is_completed: !t.is_completed });
      await loadTasks();
    } catch {
      toast("Error", "Could not update task.", "error");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteActionItem(id);
      await loadTasks();
      toast("Task deleted");
    } catch {
      toast("Error", "Could not delete task.", "error");
    }
  };

  return (
    <AppShell pageTitle="Tasks">
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[var(--ff-text)]">Action Items &amp; Tasks</h1>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
              Track and complete AI-extracted follow-ups across every recorded meeting.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--ff-surface)] border border-[var(--ff-border)]">
            {[
              {
                id: "open" as const,
                label: `Open (${tasks.filter((t) => !t.is_completed).length})`,
              },
              {
                id: "done" as const,
                label: `Completed (${tasks.filter((t) => t.is_completed).length})`,
              },
              { id: "all" as const, label: `All (${tasks.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                    : "text-[var(--ff-text-muted)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--ff-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or meeting titles..."
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] pl-9 pr-3 py-2 text-xs text-[var(--ff-text)]"
            />
          </div>
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="sm:w-56 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs text-[var(--ff-text)]"
          >
            <option value="">All Assignees</option>
            {assignees.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] divide-y divide-[var(--ff-border)]">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--ff-text-muted)]">
              Loading tasks...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--ff-text-muted)]">
              No action items match your filters.
            </div>
          ) : (
            filtered.map((t) => (
              <div
                key={t.id}
                className="p-4 flex items-start justify-between gap-4 hover:bg-[var(--ff-bg)] transition"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    onClick={() => handleToggle(t)}
                    className="mt-0.5 shrink-0 cursor-pointer"
                  >
                    {t.is_completed ? (
                      <CheckSquare className="w-4 h-4 text-[#15B79E]" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--ff-text-muted)] hover:text-[var(--ff-accent)]" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        t.is_completed
                          ? "line-through text-[var(--ff-text-muted)]"
                          : "text-[var(--ff-text)]"
                      }`}
                    >
                      {t.text}
                    </p>
                    <div className="flex items-center flex-wrap gap-2.5 mt-1.5 text-xs text-[var(--ff-text-muted)]">
                      <Link
                        href={`/meetings/${t.meeting_id}${t.timestamp_ref ? `?t=${Math.floor(t.timestamp_ref)}` : ""}`}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--ff-accent)] hover:underline"
                      >
                        {t.meeting_title}
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                      {t.assignee ? <span>· Owner: {t.assignee}</span> : null}
                      {t.due_date ? <span>· Due: {t.due_date}</span> : null}
                      {t.timestamp_ref !== null ? (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[11px]">
                          <Clock className="w-3 h-3" />
                          {formatTimestamp(t.timestamp_ref)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                      t.priority === "high"
                        ? "bg-[#FE5858]/10 text-[#FE5858]"
                        : t.priority === "medium"
                          ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          : "bg-slate-500/10 text-slate-500"
                    }`}
                  >
                    {t.priority}
                  </span>
                  <button
                    onClick={() => handleDelete(t.id)}
                    className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:text-[#FE5858] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
