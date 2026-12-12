"use client";

import React, { useMemo, useState } from "react";
import {
  Puzzle,
  Video,
  Calendar,
  MessageSquare,
  Database,
  Sparkles,
  Search,
  FolderOpen,
  Mail,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";

const POPULAR_APPS = [
  { name: "Google Meet", category: "Videoconferencing", color: "#15B79E" },
  { name: "Zoom", category: "Videoconferencing", color: "#0EA5E9" },
  { name: "Microsoft Teams", category: "Videoconferencing", color: "#6938EF" },
  { name: "Slack", category: "Collaboration", color: "#EC4899" },
  { name: "HubSpot", category: "CRM", color: "#F97316" },
  { name: "Salesforce", category: "CRM", color: "#0284C7" },
  { name: "Dropbox", category: "Storage", color: "#2563EB" },
];

const INTEGRATIONS = [
  {
    name: "Zoom",
    category: "Videoconferencing",
    desc: "Auto-join scheduled Zoom meetings and sync cloud recordings.",
    icon: Video,
  },
  {
    name: "Google Meet",
    category: "Videoconferencing",
    desc: "Dispatch Fred Notetaker to Google Meet calls automatically.",
    icon: Video,
  },
  {
    name: "Microsoft Teams",
    category: "Videoconferencing",
    desc: "Capture enterprise Teams calls and channel meetings.",
    icon: Video,
  },
  {
    name: "Google Calendar",
    category: "Calendaring",
    desc: "Auto-detect upcoming calls and invitees from your calendar.",
    icon: Calendar,
  },
  {
    name: "Microsoft Outlook",
    category: "Calendaring",
    desc: "Sync Outlook Calendar events with auto-join preferences.",
    icon: Calendar,
  },
  {
    name: "Slack",
    category: "Collaboration",
    desc: "Post AI Super Summaries and action items to team channels.",
    icon: MessageSquare,
  },
  {
    name: "HubSpot CRM",
    category: "CRM",
    desc: "Log call summaries, transcripts, and next steps directly to deals.",
    icon: Database,
  },
  {
    name: "Salesforce",
    category: "CRM",
    desc: "Sync BANT notes and customer call transcripts to opportunities.",
    icon: Database,
  },
  {
    name: "Notion",
    category: "Project Management",
    desc: "Export structured meeting notes and databases to Notion.",
    icon: Puzzle,
  },
  {
    name: "Linear",
    category: "Project Management",
    desc: "Create engineering issues from extracted meeting action items.",
    icon: Puzzle,
  },
  {
    name: "Google Drive & Dropbox",
    category: "Storage",
    desc: "Auto-archive MP4 recordings and PDF transcripts to cloud storage.",
    icon: FolderOpen,
  },
  {
    name: "Gmail",
    category: "Email",
    desc: "Draft follow-up emails directly from AskFred inside your inbox.",
    icon: Mail,
  },
];

export default function IntegrationsPage() {
  const { toast } = useApp();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(INTEGRATIONS.map((i) => i.category)))],
    [],
  );

  const filtered = useMemo(() => {
    return INTEGRATIONS.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (
        search.trim() &&
        !item.name.toLowerCase().includes(search.toLowerCase()) &&
        !item.desc.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [search, category]);

  return (
    <AppShell pageTitle="Integrations">
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[var(--ff-text)]">Integrations Directory</h1>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
              Connect calendars, videoconferencing, CRMs, storage, and project management tools.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ff-lavender)] border border-[var(--ff-lavender-border)] px-3 py-1 text-xs font-semibold text-[var(--ff-accent)] self-start">
            <Sparkles className="w-3.5 h-3.5" />
            OAuth Connectors — Coming Soon
          </span>
        </div>

        {/* Popular Apps Horizontal Row */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
            Popular Apps
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {POPULAR_APPS.map((app) => (
              <button
                key={app.name}
                onClick={() =>
                  toast(
                    `${app.name} — Coming Soon`,
                    "Live OAuth connectors are mocked as placeholders in this release.",
                    "info",
                  )
                }
                className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] hover:border-[var(--ff-accent)] p-3 text-left transition cursor-pointer"
              >
                <div
                  style={{ backgroundColor: `${app.color}20`, color: app.color }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs mb-2"
                >
                  {app.name.slice(0, 2).toUpperCase()}
                </div>
                <p className="text-xs font-bold text-[var(--ff-text)] truncate">{app.name}</p>
                <p className="text-[10px] text-[var(--ff-text-muted)] truncate">{app.category}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Search & Category Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--ff-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search integrations (Zoom, HubSpot, Slack...)"
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] pl-9 pr-3 py-2 text-xs text-[var(--ff-text)]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="sm:w-56 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs text-[var(--ff-text)]"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* 2-Column Integration Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-5 flex items-start justify-between gap-4 hover:border-[var(--ff-lavender-border)] transition"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[var(--ff-lavender)] text-[var(--ff-accent)] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-[var(--ff-text)]">{item.name}</h2>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--ff-surface-muted)] text-[var(--ff-text-muted)]">
                        Coming Soon
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[var(--ff-accent)] mt-0.5">
                      {item.category}
                    </p>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-1">{item.desc}</p>
                  </div>
                </div>

                <button
                  onClick={() =>
                    toast(
                      `${item.name} Integration — Coming Soon`,
                      "External OAuth integrations are mocked as placeholders in this release.",
                      "info",
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border border-[var(--ff-border)] hover:border-[var(--ff-accent)] text-xs font-semibold text-[var(--ff-text)] shrink-0 cursor-pointer"
                >
                  Connect
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
