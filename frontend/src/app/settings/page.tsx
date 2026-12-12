"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Bot,
  Coins,
  Hash,
  KeyRound,
  Mail,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import { FreeLlmConnectionCard } from "@/components/settings/FreeLlmConnectionCard";
import {
  AccountSection,
  AiCreditsSection,
  ComplianceSection,
  EmailAssistantSection,
  KnowledgeBaseSection,
  LiveAssistSection,
  McpApiSection,
  RecordingPrivacySection,
} from "@/components/settings/SettingsSections";
import type { AuthUser, TopicTracker } from "@/types/meeting";

type SettingsSection =
  | "recording"
  | "compliance"
  | "email"
  | "ai"
  | "live_assist"
  | "knowledge"
  | "mcp_api"
  | "credits"
  | "account";

const SECTION_ITEMS: {
  id: SettingsSection;
  label: string;
  scope: "both" | "personal" | "team";
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "recording", label: "Recording & Privacy", scope: "both", icon: Bot },
  { id: "compliance", label: "Compliance Notification", scope: "both", icon: ShieldCheck },
  { id: "email", label: "Email Assistant", scope: "personal", icon: Mail },
  { id: "ai", label: "AI Settings & Vocabulary", scope: "both", icon: Sparkles },
  { id: "live_assist", label: "Live Assist", scope: "both", icon: Radio },
  { id: "knowledge", label: "Knowledge Base", scope: "both", icon: BookOpen },
  { id: "mcp_api", label: "MCP & API", scope: "team", icon: KeyRound },
  { id: "credits", label: "AI Credits", scope: "both", icon: Coins },
  { id: "account", label: "Account & Onboarding", scope: "personal", icon: User },
];

export default function SettingsPage() {
  const { toast } = useApp();
  const [scopeTab, setScopeTab] = useState<"personal" | "team">("personal");
  const [section, setSection] = useState<SettingsSection>("ai");

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [trackers, setTrackers] = useState<TopicTracker[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newKeywords, setNewKeywords] = useState("");
  const [enableTeam, setEnableTeam] = useState(true);

  const [vocabInput, setVocabInput] = useState("");
  const [customVocab, setCustomVocab] = useState<string[]>([
    "Fireflies",
    "AskFred",
    "SOC 2 Type II",
    "BANT",
  ]);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadTrackers = async () => {
    try {
      const list = await api.listTopicTrackers();
      setTrackers(list);
    } catch {
      // Non-fatal if workspace trackers fail during initial load
    }
  };

  useEffect(() => {
    loadTrackers();
    api
      .me()
      .then((u) => {
        setCurrentUser(u);
        if (u.custom_vocabulary && u.custom_vocabulary.length > 0) {
          setCustomVocab(u.custom_vocabulary);
        }
      })
      .catch(() => {});
  }, []);

  const persistPrefs = async (
    patch: Parameters<typeof api.updatePreferences>[0],
    successMsg = "Settings updated.",
  ) => {
    setSavingPrefs(true);
    try {
      const updated = await api.updatePreferences(patch);
      setCurrentUser(updated);
      if (updated.custom_vocabulary) setCustomVocab(updated.custom_vocabulary);
      toast("Preferences saved", successMsg);
    } catch (err) {
      toast(
        "Update failed",
        err instanceof Error ? err.message : "Could not save preferences.",
        "error",
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleAddVocabTerm = async () => {
    const clean = vocabInput.trim();
    if (!clean) return;
    if (customVocab.some((v) => v.toLowerCase() === clean.toLowerCase())) {
      setVocabInput("");
      return;
    }
    const next = [...customVocab, clean];
    setCustomVocab(next);
    setVocabInput("");
    await persistPrefs({ custom_vocabulary: next }, `Added "${clean}" to Custom Vocabulary.`);
  };

  const handleRemoveVocabTerm = async (term: string) => {
    const next = customVocab.filter((t) => t !== term);
    setCustomVocab(next);
    await persistPrefs({ custom_vocabulary: next }, `Removed "${term}".`);
  };

  const handleCreateTracker = async (e: React.FormEvent) => {
    e.preventDefault();
    const kws = newKeywords
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!newTitle.trim() || kws.length === 0) return;
    try {
      await api.createTopicTracker({
        title: newTitle.trim(),
        keywords: kws,
        enabled_for_team: enableTeam,
      });
      setNewTitle("");
      setNewKeywords("");
      await loadTrackers();
      toast("Topic Tracker saved", `"${newTitle.trim()}" will scan all meetings.`);
    } catch {
      toast("Error", "Could not create topic tracker.", "error");
    }
  };

  const handleDeleteTracker = async (id: number) => {
    try {
      await api.deleteTopicTracker(id);
      await loadTrackers();
      toast("Topic Tracker removed");
    } catch {
      toast("Error", "Could not delete topic tracker.", "error");
    }
  };

  return (
    <AppShell pageTitle="Settings">
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Fireflies Settings Sub-Sidebar */}
          <aside className="lg:col-span-3 rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-3 space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--ff-surface-muted)]">
              <button
                onClick={() => setScopeTab("personal")}
                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  scopeTab === "personal"
                    ? "bg-[var(--ff-surface)] text-[var(--ff-accent)] shadow-xs"
                    : "text-[var(--ff-text-muted)]"
                }`}
              >
                Personal
              </button>
              <button
                onClick={() => setScopeTab("team")}
                className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  scopeTab === "team"
                    ? "bg-[var(--ff-surface)] text-[var(--ff-accent)] shadow-xs"
                    : "text-[var(--ff-text-muted)]"
                }`}
              >
                Team
              </button>
            </div>

            <nav className="space-y-1 text-xs font-medium">
              {SECTION_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setSection(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition cursor-pointer ${
                      active
                        ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                        : "text-[var(--ff-text-secondary)] hover:bg-[var(--ff-surface-muted)]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {scopeTab === "team" && item.scope === "team" ? (
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[var(--ff-accent)]/15 text-[var(--ff-accent)]">
                        Team
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Settings Detail Panel */}
          <div className="lg:col-span-9 space-y-5">
            {section === "ai" ? (
              <>
                <FreeLlmConnectionCard />

                <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[var(--ff-accent)]" />
                      Custom Vocabulary &amp; Domain Glossary
                    </h2>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                      Boost ASR transcription accuracy for internal product codenames, customer
                      acronyms, and speaker terms.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={vocabInput}
                      onChange={(e) => setVocabInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddVocabTerm();
                        }
                      }}
                      placeholder="Add term (e.g. Kubernetes, Arcfront, SOC2)"
                      className="flex-1 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3.5 py-2 text-xs text-[var(--ff-text)]"
                    />
                    <button
                      type="button"
                      disabled={savingPrefs}
                      onClick={handleAddVocabTerm}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ff-accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Term
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {customVocab.map((term) => (
                      <span
                        key={term}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ff-border)] bg-[var(--ff-lavender)]/60 px-3 py-1 text-xs font-medium text-[var(--ff-accent)]"
                      >
                        {term}
                        <button
                          type="button"
                          onClick={() => handleRemoveVocabTerm(term)}
                          className="hover:text-[#FE5858] cursor-pointer"
                          aria-label={`Remove ${term}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
                      <Hash className="w-4 h-4 text-[var(--ff-accent)]" />
                      Topic Trackers
                    </h2>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                      Define custom keywords and phrases so Fireflies automatically flags key
                      moments in Smart Search and Analytics.
                    </p>
                  </div>

                  <form
                    onSubmit={handleCreateTracker}
                    className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                          Tracker Title *
                        </label>
                        <input
                          type="text"
                          required
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="e.g., Churn Risks"
                          className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                          Keywords (comma-separated) *
                        </label>
                        <input
                          type="text"
                          required
                          value={newKeywords}
                          onChange={(e) => setNewKeywords(e.target.value)}
                          placeholder="cancel, competitor, budget freeze"
                          className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs text-[var(--ff-text-secondary)]">
                        <input
                          type="checkbox"
                          checked={enableTeam}
                          onChange={(e) => setEnableTeam(e.target.checked)}
                          className="accent-[var(--ff-accent)]"
                        />
                        Enable for teammates ({scopeTab} scope)
                      </label>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Save Topic
                      </button>
                    </div>
                  </form>

                  <div className="divide-y divide-[var(--ff-border)] border border-[var(--ff-border)] rounded-xl overflow-hidden">
                    {trackers.map((tr) => (
                      <div
                        key={tr.id}
                        className="p-3.5 flex items-center justify-between gap-3 bg-[var(--ff-surface)]"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[var(--ff-text)]">
                            {tr.title}{" "}
                            <span className="text-xs font-normal text-[var(--ff-accent)]">
                              ({tr.hit_count} matches)
                            </span>
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {tr.keywords.map((kw) => (
                              <span
                                key={kw}
                                className="px-2 py-0.5 rounded-full bg-[var(--ff-lavender)] text-[var(--ff-accent)] text-[11px]"
                              >
                                {kw}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteTracker(tr.id)}
                          className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:text-[#FE5858] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            ) : null}

            {section === "recording" ? (
              <RecordingPrivacySection
                key={`rec-${currentUser?.id ?? 0}`}
                user={currentUser}
                saving={savingPrefs}
                onSave={persistPrefs}
              />
            ) : null}

            {section === "compliance" ? <ComplianceSection /> : null}
            {section === "email" ? <EmailAssistantSection /> : null}
            {section === "live_assist" ? <LiveAssistSection /> : null}
            {section === "knowledge" ? <KnowledgeBaseSection /> : null}

            {section === "mcp_api" ? (
              <McpApiSection user={currentUser} saving={savingPrefs} onSave={persistPrefs} />
            ) : null}

            {section === "credits" ? <AiCreditsSection /> : null}

            {section === "account" ? (
              <AccountSection
                key={`acc-${currentUser?.id ?? 0}`}
                user={currentUser}
                saving={savingPrefs}
                onSave={persistPrefs}
              />
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
