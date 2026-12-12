"use client";

import React from "react";
import { Users, UserPlus, Shield, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";

const TEAM_MEMBERS = [
  {
    name: "Alex Rivera",
    email: "alex@arcfront.dev",
    role: "Workspace Owner (Logged In)",
    initials: "AR",
    color: "#6C47FF",
  },
  {
    name: "Maya Lin",
    email: "maya@arcfront.dev",
    role: "Staff ML Engineer",
    initials: "ML",
    color: "#0EA5E9",
  },
  {
    name: "Jordan Brooks",
    email: "jordan@arcfront.dev",
    role: "Engineering Lead",
    initials: "JB",
    color: "#10B981",
  },
  {
    name: "Elena Vance",
    email: "elena@arcfront.dev",
    role: "Account Executive",
    initials: "EV",
    color: "#EC4899",
  },
];

export default function TeamPage() {
  const { toast } = useApp();

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--ff-text)]">Team &amp; Sharing</h1>
            <p className="text-sm text-[var(--ff-text-muted)] mt-0.5">
              Manage workspace members, shared channels, and meeting access permissions.
            </p>
          </div>
          <button
            onClick={() =>
              toast(
                "Team Invites — Coming Soon",
                "Multi-user auth and real-time collaboration are mocked in this build.",
                "info",
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--ff-accent)] text-white px-4 py-2 text-sm font-semibold cursor-pointer self-start"
          >
            <UserPlus className="w-4 h-4" />
            Invite Teammate
          </button>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--ff-text)]">
            <strong>Team Sharing &amp; Collaboration — Coming Soon:</strong> This workspace assumes
            a default logged-in user (<strong>Alex Rivera</strong>). Role-based permissions and live
            multiplayer editing are planned next.
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] divide-y divide-[var(--ff-border)]">
          <div className="px-5 py-3.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--ff-text-muted)]">
            <Users className="w-4 h-4" />
            Workspace Directory ({TEAM_MEMBERS.length})
          </div>
          {TEAM_MEMBERS.map((member) => (
            <div key={member.email} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  style={{ backgroundColor: member.color }}
                  className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center"
                >
                  {member.initials}
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--ff-text)]">{member.name}</p>
                  <p className="text-xs text-[var(--ff-text-muted)]">{member.email}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[var(--ff-surface-muted)] text-[var(--ff-text-muted)]">
                <Shield className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
                {member.role}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
