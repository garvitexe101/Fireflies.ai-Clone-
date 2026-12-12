"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LayoutGrid,
  Plus,
  Sparkles,
  Play,
  Loader2,
  X,
  Search,
  Pencil,
  Check,
} from "lucide-react";
import { api } from "@/lib/api";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import { FormattedOutput } from "@/components/ui/FormattedOutput";
import type { AISkill, MeetingListItem, SkillOutput } from "@/types/meeting";

export default function AIAppsPage() {
  const { toast } = useApp();
  const [tab, setTab] = useState<"discover" | "active" | "feed">("discover");
  const [skills, setSkills] = useState<AISkill[]>([]);
  const [selectedSkill, setSelectedSkill] = useState<AISkill | null>(null);
  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [outputs, setOutputs] = useState<SkillOutput[]>([]);
  const [targetMeetingId, setTargetMeetingId] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [latestResult, setLatestResult] = useState<SkillOutput | null>(null);

  // Filters above left list (matching real Fireflies AI Apps)
  const [skillSearch, setSkillSearch] = useState("");
  const [skillCategory, setSkillCategory] = useState("All");

  // Edit prompt inline
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [promptDraft, setPromptDraft] = useState("");

  // Create Skill Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Custom");
  const [newDesc, setNewDesc] = useState("");
  const [newPrompt, setNewPrompt] = useState("");

  const loadAll = async () => {
    try {
      const [skList, mList, outList] = await Promise.all([
        api.listSkills(),
        api.listMeetings({ sort: "newest" }),
        api.listSkillOutputs(),
      ]);
      setSkills(skList);
      setMeetings(mList);
      setOutputs(outList);
      setSelectedSkill((prev) =>
        prev ? skList.find((s) => s.id === prev.id) || skList[0] || null : skList[0] || null
      );
      if (!targetMeetingId && mList.length > 0) setTargetMeetingId(String(mList[0].id));
    } catch {
      toast("Error", "Could not load AI Apps.", "error");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(skills.map((s) => s.category)))],
    [skills]
  );

  const visibleSkills = useMemo(() => {
    return skills.filter((s) => {
      if (tab === "active" && !s.is_active) return false;
      if (skillCategory !== "All" && s.category !== skillCategory) return false;
      if (
        skillSearch.trim() &&
        !s.name.toLowerCase().includes(skillSearch.toLowerCase()) &&
        !s.description.toLowerCase().includes(skillSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [skills, tab, skillCategory, skillSearch]);

  const handleToggleActive = async (skill: AISkill) => {
    try {
      const updated = await api.updateSkill(skill.id, { is_active: !skill.is_active });
      setSkills((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      if (selectedSkill?.id === updated.id) setSelectedSkill(updated);
      toast(updated.is_active ? "Skill enabled" : "Skill disabled", updated.name);
    } catch {
      toast("Error", "Could not toggle skill.", "error");
    }
  };

  const handleSavePrompt = async () => {
    if (!selectedSkill || !promptDraft.trim()) return;
    try {
      const updated = await api.updateSkill(selectedSkill.id, {
        prompt_template: promptDraft.trim(),
      });
      setSkills((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setSelectedSkill(updated);
      setEditingPrompt(false);
      toast("Skill prompt updated", `${updated.name} saved.`);
    } catch {
      toast("Error", "Could not update prompt template.", "error");
    }
  };

  const handleRunSkill = async () => {
    if (!selectedSkill || !targetMeetingId) return;
    setRunning(true);
    try {
      const out = await api.runSkill(Number(targetMeetingId), selectedSkill.id);
      setLatestResult(out);
      await loadAll();
      toast("AI Skill executed", `${out.skill_name} generated for meeting.`);
    } catch {
      toast("Execution failed", "Could not run AI Skill.", "error");
    } finally {
      setRunning(false);
    }
  };

  const handleCreateSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPrompt.trim()) return;
    try {
      const created = await api.createSkill({
        name: newName.trim(),
        category: newCategory,
        description: newDesc.trim() || newPrompt.trim().slice(0, 120),
        prompt_template: newPrompt.trim(),
      });
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      setNewPrompt("");
      await loadAll();
      setSelectedSkill(created);
      toast("Custom Skill Created", `${created.name} is now active.`);
    } catch {
      toast("Failed", "Could not create custom skill.", "error");
    }
  };

  return (
    <AppShell pageTitle="AI Apps & Skills">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 border-b border-[var(--ff-border)] sm:border-b-0">
            {[
              { id: "discover" as const, label: `Discover` },
              {
                id: "active" as const,
                label: `Active Skills (${skills.filter((s) => s.is_active).length})`,
              },
              { id: "feed" as const, label: `Feed (${outputs.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`pb-2 sm:py-1.5 px-1 text-[13px] font-semibold border-b-2 transition cursor-pointer ${
                  tab === t.id
                    ? "border-[var(--ff-accent)] text-[var(--ff-accent)]"
                    : "border-transparent text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white px-4 py-2 text-xs font-semibold cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            Create Skill
          </button>
        </div>

        {tab === "feed" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {outputs.map((out) => (
              <div
                key={out.id}
                className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--ff-lavender)] text-[var(--ff-accent)] text-xs font-semibold">
                    {out.skill_name}
                  </span>
                  <Link
                    href={`/meetings/${out.meeting_id}`}
                    className="text-xs font-semibold text-[var(--ff-accent)] hover:underline"
                  >
                    {out.meeting_title || `Meeting #${out.meeting_id}`} →
                  </Link>
                </div>
                <FormattedOutput content={out.content} />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Skills List with Search + All Skills Dropdown + Toggle Switches */}
            <div className="lg:col-span-5 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] overflow-hidden">
              <div className="p-3 border-b border-[var(--ff-border)] flex items-center gap-2 bg-[var(--ff-bg)]/50">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={skillSearch}
                    onChange={(e) => setSkillSearch(e.target.value)}
                    placeholder="Search skills..."
                    className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] pl-8 pr-2.5 py-1.5 text-xs"
                  />
                </div>
                <select
                  value={skillCategory}
                  onChange={(e) => setSkillCategory(e.target.value)}
                  className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-2.5 py-1.5 text-xs font-semibold"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === "All" ? "All Skills" : cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="divide-y divide-[var(--ff-border)]">
                {visibleSkills.map((sk) => {
                  const active = selectedSkill?.id === sk.id;
                  return (
                    <div
                      key={sk.id}
                      onClick={() => {
                        setSelectedSkill(sk);
                        setLatestResult(null);
                        setEditingPrompt(false);
                      }}
                      className={`p-4 flex items-center justify-between gap-3 cursor-pointer transition ${
                        active ? "bg-[var(--ff-lavender)]/55" : "hover:bg-[var(--ff-bg)]"
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          style={{ backgroundColor: sk.icon_color }}
                          className="w-9 h-9 rounded-lg text-white flex items-center justify-center shrink-0"
                        >
                          <LayoutGrid className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-[var(--ff-text)] truncate">
                              {sk.name}
                            </h3>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--ff-surface-muted)] text-[var(--ff-text-muted)]">
                              {sk.category}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--ff-text-muted)] line-clamp-1 mt-0.5">
                            {sk.description}
                          </p>
                          <p className="text-[11px] text-[var(--ff-text-muted)] mt-1">
                            {sk.usage_count} runs
                          </p>
                        </div>
                      </div>

                      {/* Real Fireflies Pill Toggle Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={sk.is_active}
                        aria-label={`Toggle ${sk.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleActive(sk);
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                          sk.is_active ? "bg-[#6938EF]" : "bg-slate-300 dark:bg-slate-600"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                            sk.is_active ? "translate-x-4.5 ml-0" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Detail & Live Runner */}
            <div className="lg:col-span-7 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-5">
              {selectedSkill ? (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        style={{ backgroundColor: selectedSkill.icon_color }}
                        className="w-11 h-11 rounded-xl text-white flex items-center justify-center"
                      >
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[var(--ff-text)]">
                          {selectedSkill.name}
                        </h2>
                        <p className="text-xs text-[var(--ff-text-muted)]">
                          {selectedSkill.category} · {selectedSkill.usage_count} runs
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setPromptDraft(selectedSkill.prompt_template);
                          setEditingPrompt((v) => !v);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-text)] hover:border-[var(--ff-accent)] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleToggleActive(selectedSkill)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          selectedSkill.is_active
                            ? "bg-[#15B79E] text-white"
                            : "border border-[var(--ff-border)] text-[var(--ff-text)]"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {selectedSkill.is_active ? "Enabled" : "Enable"}
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-[var(--ff-text-secondary)]">
                    {selectedSkill.description}
                  </p>

                  <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 space-y-2">
                    <span className="text-[11px] font-bold uppercase text-[var(--ff-text-muted)]">
                      Prompt Template
                    </span>
                    {editingPrompt ? (
                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          value={promptDraft}
                          onChange={(e) => setPromptDraft(e.target.value)}
                          className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] p-2.5 text-xs font-mono"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingPrompt(false)}
                            className="px-2.5 py-1 text-xs text-[var(--ff-text-muted)]"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleSavePrompt}
                            className="px-3 py-1 rounded-lg bg-[var(--ff-accent)] text-white text-xs font-semibold cursor-pointer"
                          >
                            Save Prompt
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs font-mono text-[var(--ff-text)]">
                        {selectedSkill.prompt_template}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[var(--ff-border)] space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                      Try Skill on a Meeting
                    </h3>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <select
                        value={targetMeetingId}
                        onChange={(e) => setTargetMeetingId(e.target.value)}
                        className="flex-1 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
                      >
                        {meetings.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={handleRunSkill}
                        disabled={running || !targetMeetingId}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {running ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        Try Skill
                      </button>
                    </div>
                  </div>

                  {latestResult ? (
                    <div className="rounded-xl border border-[var(--ff-lavender-border)] bg-[var(--ff-lavender)]/40 p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[var(--ff-accent)]">
                          Generated Output
                        </span>
                        <Link
                          href={`/meetings/${latestResult.meeting_id}`}
                          className="text-[var(--ff-accent)] font-semibold hover:underline"
                        >
                          Open in Notepad →
                        </Link>
                      </div>
                      <FormattedOutput content={latestResult.content} />
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Create Skill Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--ff-border)]">
              <h2 className="text-base font-bold text-[var(--ff-text)]">Create Custom AI Skill</h2>
              <button onClick={() => setCreateOpen(false)}>
                <X className="w-4 h-4 text-[var(--ff-text-muted)]" />
              </button>
            </div>
            <form onSubmit={handleCreateSkill} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                    Skill Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., MEDDIC Deal Scorecard"
                    className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm"
                  >
                    <option>Custom</option>
                    <option>Sales</option>
                    <option>Engineering</option>
                    <option>Leadership</option>
                    <option>Communication</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What does this AI App extract?"
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                  AI Prompt Template *
                </label>
                <textarea
                  rows={4}
                  required
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder="Extract customer metrics, economic buyer, decision criteria..."
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-[var(--ff-text-muted)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--ff-accent)] text-white cursor-pointer"
                >
                  Save Skill
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
