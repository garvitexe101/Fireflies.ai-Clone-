"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  Mail,
  Moon,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import { FreeLlmConnectionCard } from "@/components/settings/FreeLlmConnectionCard";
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
  const { theme, toggleTheme, toast } = useApp();
  const [scopeTab, setScopeTab] = useState<"personal" | "team">("personal");
  const [section, setSection] = useState<SettingsSection>("ai");

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [trackers, setTrackers] = useState<TopicTracker[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newKeywords, setNewKeywords] = useState("");
  const [enableTeam, setEnableTeam] = useState(true);

  // Persisted user preferences
  const [nameInput, setNameInput] = useState("");
  const [roleInput, setRoleInput] = useState("Product Management");
  const [notetakerName, setNotetakerName] = useState("Fred (Fireflies Notetaker)");
  const [botLanguage, setBotLanguage] = useState("English (US)");
  const [autoJoinRule, setAutoJoinRule] = useState("all_calendar_meetings");
  const [recapRecipients, setRecapRecipients] = useState("everyone_on_invite");
  const [vocabInput, setVocabInput] = useState("");
  const [customVocab, setCustomVocab] = useState<string[]>([
    "Fireflies",
    "AskFred",
    "SOC 2 Type II",
    "BANT",
  ]);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Recording artifacts kept
  const [keepVideo, setKeepVideo] = useState(true);
  const [keepAudio, setKeepAudio] = useState(true);
  const [keepTranscript, setKeepTranscript] = useState(true);
  const [keepSummary, setKeepSummary] = useState(true);

  // Compliance / Email / Live Assist / Knowledge state
  const [complianceChatMsg, setComplianceChatMsg] = useState(true);
  const [compliancePreEmail, setCompliancePreEmail] = useState(true);
  const [complianceText, setComplianceText] = useState(
    "Hi everyone, Fred (Fireflies AI Notetaker) is recording and transcribing this session for shared notes."
  );
  const [emailRecapAutoSend, setEmailRecapAutoSend] = useState(true);
  const [emailActionItemsOnly, setEmailActionItemsOnly] = useState(false);
  const [liveAssistPopout, setLiveAssistPopout] = useState(true);
  const [liveObjectionCues, setLiveObjectionCues] = useState(true);
  const [knowledgeSources, setKnowledgeSources] = useState([
    { id: "kb-1", title: "Enterprise Security & SOC2 Playbook.pdf", status: "Indexed", enabled: true },
    { id: "kb-2", title: "Q3 Pricing & Packaging Battlecard.md", status: "Indexed", enabled: true },
    { id: "kb-3", title: "Customer Onboarding SOPs.docx", status: "Indexed", enabled: false },
  ]);

  // MCP & API state
  const [revealKey, setRevealKey] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const loadTrackers = async () => {
    try {
      const list = await api.listTopicTrackers();
      setTrackers(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadTrackers();
    api
      .me()
      .then((u) => {
        setCurrentUser(u);
        setNameInput(u.name || "");
        setRoleInput(u.role || "Product Management");
        if (u.notetaker_name) setNotetakerName(u.notetaker_name);
        if (u.meeting_language) setBotLanguage(u.meeting_language);
        if (u.auto_join_rule) setAutoJoinRule(u.auto_join_rule);
        if (u.recap_recipients) setRecapRecipients(u.recap_recipients);
        if (u.custom_vocabulary && u.custom_vocabulary.length > 0) {
          setCustomVocab(u.custom_vocabulary);
        }
      })
      .catch(() => {});
  }, []);

  const persistPrefs = async (
    patch: Parameters<typeof api.updatePreferences>[0],
    successMsg = "Settings updated."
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
        "error"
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

  const maskedKey = currentUser?.api_key
    ? `${currentUser.api_key.slice(0, 8)}••••••••••••••••${currentUser.api_key.slice(-4)}`
    : "ff_live_••••••••••••••••";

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

                {/* Custom Vocabulary (Persisted via /api/auth/preferences) */}
                <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[var(--ff-accent)]" />
                      Custom Vocabulary &amp; Domain Glossary
                    </h2>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                      Boost ASR transcription accuracy for internal product codenames, customer acronyms, and speaker terms.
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

                {/* Topic Trackers */}
                <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
                      <Hash className="w-4 h-4 text-[var(--ff-accent)]" />
                      Topic Trackers
                    </h2>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                      Define custom keywords and phrases so Fireflies automatically flags key moments in Smart Search and Analytics.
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
            ) : section === "recording" ? (
              <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)]">
                    Recording &amp; Privacy Preferences
                  </h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Configure Fred Notetaker identity, calendar auto-join rules, and what artifacts Fireflies retains.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                      Notetaker Display Name
                    </label>
                    <input
                      type="text"
                      value={notetakerName}
                      onChange={(e) => setNotetakerName(e.target.value)}
                      className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                      Transcription Language
                    </label>
                    <select
                      value={botLanguage}
                      onChange={(e) => setBotLanguage(e.target.value)}
                      className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
                    >
                      <option value="English (US)">English (US)</option>
                      <option value="English (UK)">English (UK)</option>
                      <option value="Spanish">Spanish</option>
                      <option value="French">French</option>
                      <option value="German">German</option>
                      <option value="Japanese">Japanese</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                      Auto-join Calendar Rule
                    </label>
                    <select
                      value={autoJoinRule}
                      onChange={(e) => setAutoJoinRule(e.target.value)}
                      className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
                    >
                      <option value="all_calendar_meetings">
                        Join all calendar meetings with a video link
                      </option>
                      <option value="only_hosted_meetings">Join only meetings I host</option>
                      <option value="external_meetings_only">Only external meetings</option>
                      <option value="manual_invite_only">
                        Manual invite only (fred@fireflies.ai)
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                      Default Recap Visibility
                    </label>
                    <select
                      value={recapRecipients}
                      onChange={(e) => setRecapRecipients(e.target.value)}
                      className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
                    >
                      <option value="everyone_on_invite">Everyone on the calendar invite</option>
                      <option value="teammates_only">Teammates at company domain</option>
                      <option value="only_me">Only me</option>
                    </select>
                  </div>
                </div>

                {/* What Fireflies Keeps */}
                <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[var(--ff-text)]">What Fireflies Keeps</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    {[
                      { label: "Video Recording", checked: keepVideo, toggle: () => setKeepVideo((v) => !v) },
                      { label: "Audio Recording", checked: keepAudio, toggle: () => setKeepAudio((v) => !v) },
                      { label: "Transcript", checked: keepTranscript, toggle: () => setKeepTranscript((v) => !v) },
                      { label: "AI Summary", checked: keepSummary, toggle: () => setKeepSummary((v) => !v) },
                    ].map((item) => (
                      <label key={item.label} className="flex items-center gap-2 cursor-pointer text-[var(--ff-text-secondary)]">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={item.toggle}
                          className="accent-[var(--ff-accent)]"
                        />
                        {item.label}
                      </label>
                    ))}
                  </div>
                </div>

                <button
                  disabled={savingPrefs}
                  onClick={() =>
                    persistPrefs(
                      {
                        notetaker_name: notetakerName,
                        meeting_language: botLanguage,
                        auto_join_rule: autoJoinRule,
                        recap_recipients: recapRecipients,
                      },
                      "Recording & privacy rules persisted to your account."
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--ff-accent)] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  Save Recording Rules
                </button>
              </section>
            ) : section === "compliance" ? (
              <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[var(--ff-accent)]" />
                    Compliance Notifications
                  </h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Notify meeting attendees automatically before and during recorded calls for GDPR and two-party consent states.
                  </p>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
                  <div>
                    <p className="font-semibold text-[var(--ff-text)]">In-Meeting Chat Greeting</p>
                    <p className="text-[var(--ff-text-muted)] mt-0.5">
                      Post disclosure message in Zoom / Meet / Teams chat when Fred joins.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={complianceChatMsg}
                    onChange={(e) => setComplianceChatMsg(e.target.checked)}
                    className="accent-[var(--ff-accent)]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
                  <div>
                    <p className="font-semibold text-[var(--ff-text)]">Pre-Meeting Email Consent Notice</p>
                    <p className="text-[var(--ff-text-muted)] mt-0.5">
                      Email external guests 15 minutes before the scheduled start time.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={compliancePreEmail}
                    onChange={(e) => setCompliancePreEmail(e.target.checked)}
                    className="accent-[var(--ff-accent)]"
                  />
                </label>

                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                    Custom Disclosure Message
                  </label>
                  <textarea
                    rows={3}
                    value={complianceText}
                    onChange={(e) => setComplianceText(e.target.value)}
                    className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3 text-xs text-[var(--ff-text)]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => toast("Compliance updated", "Disclosure message & triggers saved.")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--ff-accent)] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" /> Save Compliance Settings
                </button>
              </section>
            ) : section === "email" ? (
              <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)]">Email Assistant</h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Automate post-meeting email recaps and follow-up digests directly from Fireflies.
                  </p>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
                  <span className="font-semibold text-[var(--ff-text)]">
                    Send AI Super Summary email immediately after processing
                  </span>
                  <input
                    type="checkbox"
                    checked={emailRecapAutoSend}
                    onChange={(e) => setEmailRecapAutoSend(e.target.checked)}
                    className="accent-[var(--ff-accent)]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
                  <span className="font-semibold text-[var(--ff-text)]">
                    Highlight overdue Action Items in morning digest
                  </span>
                  <input
                    type="checkbox"
                    checked={emailActionItemsOnly}
                    onChange={(e) => setEmailActionItemsOnly(e.target.checked)}
                    className="accent-[var(--ff-accent)]"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => toast("Email Assistant updated", "Recap cadence saved.")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--ff-accent)] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" /> Save Email Preferences
                </button>
              </section>
            ) : section === "live_assist" ? (
              <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)]">Live Assist</h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Real-time AI coaching cards, live transcription overlay, and objection handling cues while a meeting is live.
                  </p>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
                  <div>
                    <p className="font-semibold text-[var(--ff-text)]">Live Transcription Popout</p>
                    <p className="text-[var(--ff-text-muted)]">Stream captions during active Zoom &amp; Google Meet calls.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={liveAssistPopout}
                    onChange={(e) => setLiveAssistPopout(e.target.checked)}
                    className="accent-[var(--ff-accent)]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
                  <div>
                    <p className="font-semibold text-[var(--ff-text)]">Real-Time Battlecard &amp; Objection Cues</p>
                    <p className="text-[var(--ff-text-muted)]">
                      Surface answers from your Knowledge Base when competitors or pricing are mentioned.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={liveObjectionCues}
                    onChange={(e) => setLiveObjectionCues(e.target.checked)}
                    className="accent-[var(--ff-accent)]"
                  />
                </label>
              </section>
            ) : section === "knowledge" ? (
              <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)]">Knowledge Base Grounding</h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Attach playbooks and internal specs so AskFred cites authoritative product facts alongside transcripts.
                  </p>
                </div>

                <div className="divide-y divide-[var(--ff-border)] border border-[var(--ff-border)] rounded-xl overflow-hidden">
                  {knowledgeSources.map((kb) => (
                    <div
                      key={kb.id}
                      className="p-3.5 flex items-center justify-between gap-3 bg-[var(--ff-bg)] text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--ff-text)]">{kb.title}</p>
                        <p className="text-[11px] text-[#15B79E] mt-0.5">{kb.status} · Vector Ready</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setKnowledgeSources((prev) =>
                            prev.map((item) =>
                              item.id === kb.id ? { ...item, enabled: !item.enabled } : item
                            )
                          )
                        }
                        className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                          kb.enabled
                            ? "bg-[var(--ff-accent)] text-white"
                            : "border border-[var(--ff-border)] text-[var(--ff-text-muted)]"
                        }`}
                      >
                        {kb.enabled ? "Enabled" : "Disabled"}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ) : section === "mcp_api" ? (
              <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[var(--ff-accent)]" />
                    Fireflies MCP Server &amp; GraphQL API
                  </h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Connect Claude, Cursor, or Antigravity agents to your transcripts via MCP, or query programmatically with your API key.
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-2">
                  <label className="text-xs font-semibold text-[var(--ff-text)]">
                    MCP Endpoint URL
                  </label>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs font-mono text-[var(--ff-accent)]">
                      https://api.fireflies.ai/mcp
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText("https://api.fireflies.ai/mcp");
                        setCopiedMcp(true);
                        toast("MCP URL copied", "Ready to paste in your MCP client config.");
                        setTimeout(() => setCopiedMcp(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ff-border)] px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {copiedMcp ? <Check className="w-3.5 h-3.5 text-[#15B79E]" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[var(--ff-text)]">
                      Personal API Key
                    </label>
                    <button
                      type="button"
                      onClick={() => setRevealKey((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ff-accent)] cursor-pointer"
                    >
                      {revealKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {revealKey ? "Hide Key" : "Reveal Key"}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs font-mono text-[var(--ff-text)] truncate">
                      {revealKey ? currentUser?.api_key || "ff_live_demo" : maskedKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        if (currentUser?.api_key) {
                          navigator.clipboard?.writeText(currentUser.api_key);
                          toast("API Key copied", "Stored to clipboard.");
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ff-border)] px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Key
                    </button>
                    <button
                      type="button"
                      disabled={savingPrefs}
                      onClick={() =>
                        persistPrefs(
                          { regenerate_api_key: true },
                          "Generated a fresh Fireflies API key."
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--ff-lavender)] text-[var(--ff-accent)] px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                    </button>
                  </div>
                </div>
              </section>
            ) : section === "credits" ? (
              <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
                    <Coins className="w-4 h-4 text-[var(--ff-accent)]" />
                    AI Credits &amp; Usage Breakdown
                  </h2>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Real-time monthly consumption across transcription, AskFred Q&amp;A, and custom AI Apps.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {[
                    { label: "AI Credits Used", value: "142 / 1,000", pct: "14%" },
                    { label: "Transcript Hours", value: "6.4 hrs", pct: "21%" },
                    { label: "AI Skill Runs", value: "38 runs", pct: "19%" },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-2"
                    >
                      <p className="text-[var(--ff-text-muted)]">{stat.label}</p>
                      <p className="text-lg font-bold text-[var(--ff-text)]">{stat.value}</p>
                      <div className="h-1.5 rounded-full bg-[var(--ff-border)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--ff-accent)] rounded-full"
                          style={{ width: stat.pct }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <div className="space-y-5">
                <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
                  <h2 className="text-base font-bold text-[var(--ff-text)]">Account Profile</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                        Role
                      </label>
                      <input
                        type="text"
                        value={roleInput}
                        onChange={(e) => setRoleInput(e.target.value)}
                        className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        disabled
                        value={currentUser?.email || "alex@arcfront.dev"}
                        className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface-muted)] px-3 py-2 text-sm text-[var(--ff-text-muted)]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-[var(--ff-text-muted)] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#15B79E]" />
                      Authenticated Workspace Session ({currentUser?.auth_provider || "demo"})
                    </p>
                    <div className="flex items-center gap-2">
                      <Link
                        href="/onboarding"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ff-border)] px-3.5 py-2 text-xs font-semibold text-[var(--ff-text)] hover:border-[var(--ff-accent)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Replay Onboarding
                      </Link>
                      <button
                        type="button"
                        disabled={savingPrefs}
                        onClick={() =>
                          persistPrefs(
                            { name: nameInput.trim(), role: roleInput.trim() },
                            "Profile details saved."
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ff-accent)] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" /> Save Profile
                      </button>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--ff-text)]">Theme &amp; Appearance</h2>
                    <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                      Toggle between Fireflies crisp Light Mode and Dark Mode.
                    </p>
                  </div>
                  <button
                    onClick={toggleTheme}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] text-xs font-semibold hover:border-[var(--ff-accent)] cursor-pointer"
                  >
                    {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                    {theme === "light" ? "Enable Dark Mode" : "Enable Light Mode"}
                  </button>
                </section>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
