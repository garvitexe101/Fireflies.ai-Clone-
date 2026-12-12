"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Hash, Plus, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import { AppShell } from "@/components/layout/AppShell";
import type { Tag } from "@/types/meeting";

export default function TopicsPage() {
  const { toast } = useApp();
  const [tags, setTags] = useState<Tag[]>([]);
  const [newTagName, setNewTagName] = useState("");
  const [loading, setLoading] = useState(true);

  const loadTags = async () => {
    try {
      const list = await api.listTags();
      setTags(list);
    } catch {
      toast("Error", "Could not load topic tags.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTags();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    try {
      await api.createTag(newTagName.trim());
      setNewTagName("");
      await loadTags();
      toast("Topic created", `#${newTagName.trim()} is now available.`);
    } catch {
      toast("Failed", "Could not create topic.", "error");
    }
  };

  return (
    <AppShell pageTitle="Topics">
      <div className="max-w-5xl mx-auto px-4 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--ff-text)]">Topics &amp; Channels</h1>
            <p className="text-sm text-[var(--ff-text-muted)] mt-0.5">
              Organize meetings by department, project, or custom topic trackers.
            </p>
          </div>

          <form onSubmit={handleCreate} className="flex items-center gap-2">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="New topic name..."
              className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Topic
            </button>
          </form>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tags.map((t) => (
              <Link
                key={t.id}
                href={`/meetings?tag=${encodeURIComponent(t.name)}`}
                className="group rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] hover:border-[var(--ff-accent)] p-5 transition flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{ backgroundColor: `${t.color}20`, color: t.color }}
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                    >
                      <Hash className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="text-base font-bold text-[var(--ff-text)] group-hover:text-[var(--ff-accent)]">
                        {t.name}
                      </h2>
                      <p className="text-xs text-[var(--ff-text-muted)]">
                        {t.meeting_count} meeting{t.meeting_count === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--ff-text-muted)] group-hover:text-[var(--ff-accent)] transition" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
