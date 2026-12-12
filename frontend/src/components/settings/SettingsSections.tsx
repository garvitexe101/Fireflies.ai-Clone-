"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Coins,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import type { AuthUser } from "@/types/meeting";

type PersistPrefsFn = (
  patch: {
    name?: string;
    role?: string;
    meeting_language?: string;
    auto_join_rule?: string;
    recap_recipients?: string;
    notetaker_name?: string;
    custom_vocabulary?: string[];
    regenerate_api_key?: boolean;
  },
  successMsg?: string,
) => Promise<void>;

function usePersistedSetting<T>(
  storageKey: string,
  initialValue: T,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initialValue);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved !== null) setValue(JSON.parse(saved) as T);
    } catch {
      // ignore storage errors in restricted contexts
    }
  }, [storageKey]);

  const updateValue: React.Dispatch<React.SetStateAction<T>> = (updater) => {
    setValue((prev) => {
      const next = typeof updater === "function" ? (updater as (p: T) => T)(prev) : updater;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  return [value, updateValue];
}

export function RecordingPrivacySection({
  user,
  saving,
  onSave,
}: {
  user: AuthUser | null;
  saving: boolean;
  onSave: PersistPrefsFn;
}) {
  const [notetakerName, setNotetakerName] = useState(
    user?.notetaker_name || "Fred (Fireflies Notetaker)",
  );
  const [language, setLanguage] = useState(user?.meeting_language || "English (US)");
  const [autoJoinRule, setAutoJoinRule] = useState(user?.auto_join_rule || "all_calendar_meetings");
  const [recapRecipients, setRecapRecipients] = useState(
    user?.recap_recipients || "everyone_on_invite",
  );
  const [keepVideo, setKeepVideo] = usePersistedSetting("ff_pref_keep_video", true);
  const [keepAudio, setKeepAudio] = usePersistedSetting("ff_pref_keep_audio", true);
  const [keepTranscript, setKeepTranscript] = usePersistedSetting("ff_pref_keep_transcript", true);
  const [keepSummary, setKeepSummary] = usePersistedSetting("ff_pref_keep_summary", true);

  return (
    <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-5">
      <div>
        <h2 className="text-base font-bold text-[var(--ff-text)]">
          Recording &amp; Privacy Preferences
        </h2>
        <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
          Configure Fred Notetaker identity, calendar auto-join rules, and what artifacts Fireflies
          retains.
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
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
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
            <option value="manual_invite_only">Manual invite only (fred@fireflies.ai)</option>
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

      <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-2.5">
        <p className="text-xs font-bold text-[var(--ff-text)]">What Fireflies Keeps</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            { label: "Video Recording", checked: keepVideo, toggle: () => setKeepVideo((v) => !v) },
            { label: "Audio Recording", checked: keepAudio, toggle: () => setKeepAudio((v) => !v) },
            {
              label: "Transcript",
              checked: keepTranscript,
              toggle: () => setKeepTranscript((v) => !v),
            },
            { label: "AI Summary", checked: keepSummary, toggle: () => setKeepSummary((v) => !v) },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center gap-2 cursor-pointer text-[var(--ff-text-secondary)]"
            >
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
        disabled={saving}
        onClick={() =>
          onSave(
            {
              notetaker_name: notetakerName,
              meeting_language: language,
              auto_join_rule: autoJoinRule,
              recap_recipients: recapRecipients,
            },
            "Recording & privacy rules persisted to your account.",
          )
        }
        className="inline-flex items-center gap-2 rounded-xl bg-[var(--ff-accent)] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        Save Recording Rules
      </button>
    </section>
  );
}

export function ComplianceSection() {
  const { toast } = useApp();
  const [chatGreeting, setChatGreeting] = usePersistedSetting("ff_pref_compliance_chat", true);
  const [preEmail, setPreEmail] = usePersistedSetting("ff_pref_compliance_email", true);
  const [disclosureText, setDisclosureText] = usePersistedSetting(
    "ff_pref_compliance_text",
    "Hi everyone, Fred (Fireflies AI Notetaker) is recording and transcribing this session for shared notes.",
  );

  return (
    <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[var(--ff-accent)]" />
          Compliance Notifications
        </h2>
        <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
          Notify meeting attendees automatically before and during recorded calls for GDPR and
          two-party consent states.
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
          checked={chatGreeting}
          onChange={(e) => setChatGreeting(e.target.checked)}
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
          checked={preEmail}
          onChange={(e) => setPreEmail(e.target.checked)}
          className="accent-[var(--ff-accent)]"
        />
      </label>

      <div>
        <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
          Custom Disclosure Message
        </label>
        <textarea
          rows={3}
          value={disclosureText}
          onChange={(e) => setDisclosureText(e.target.value)}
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
  );
}

export function EmailAssistantSection() {
  const { toast } = useApp();
  const [autoSend, setAutoSend] = usePersistedSetting("ff_pref_email_autosend", true);
  const [actionItemsOnly, setActionItemsOnly] = usePersistedSetting(
    "ff_pref_email_action_only",
    false,
  );

  return (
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
          checked={autoSend}
          onChange={(e) => setAutoSend(e.target.checked)}
          className="accent-[var(--ff-accent)]"
        />
      </label>

      <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
        <span className="font-semibold text-[var(--ff-text)]">
          Highlight overdue Action Items in morning digest
        </span>
        <input
          type="checkbox"
          checked={actionItemsOnly}
          onChange={(e) => setActionItemsOnly(e.target.checked)}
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
  );
}

export function LiveAssistSection() {
  const [popout, setPopout] = usePersistedSetting("ff_pref_live_popout", true);
  const [objectionCues, setObjectionCues] = usePersistedSetting("ff_pref_live_cues", true);

  return (
    <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-[var(--ff-text)]">Live Assist</h2>
        <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
          Real-time AI coaching cards, live transcription overlay, and objection handling cues while
          a meeting is live.
        </p>
      </div>

      <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
        <div>
          <p className="font-semibold text-[var(--ff-text)]">Live Transcription Popout</p>
          <p className="text-[var(--ff-text-muted)]">
            Stream captions during active Zoom &amp; Google Meet calls.
          </p>
        </div>
        <input
          type="checkbox"
          checked={popout}
          onChange={(e) => setPopout(e.target.checked)}
          className="accent-[var(--ff-accent)]"
        />
      </label>

      <label className="flex items-center justify-between rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-3.5 text-xs cursor-pointer">
        <div>
          <p className="font-semibold text-[var(--ff-text)]">
            Real-Time Battlecard &amp; Objection Cues
          </p>
          <p className="text-[var(--ff-text-muted)]">
            Surface answers from your Knowledge Base when competitors or pricing are mentioned.
          </p>
        </div>
        <input
          type="checkbox"
          checked={objectionCues}
          onChange={(e) => setObjectionCues(e.target.checked)}
          className="accent-[var(--ff-accent)]"
        />
      </label>
    </section>
  );
}

export function KnowledgeBaseSection() {
  const [sources, setSources] = usePersistedSetting("ff_pref_kb_sources", [
    { id: "kb-sec", title: "Enterprise Security & SOC2 Playbook.pdf", enabled: true },
    { id: "kb-price", title: "Q3 Pricing & Packaging Battlecard.md", enabled: true },
    { id: "kb-sop", title: "Customer Onboarding SOPs.docx", enabled: false },
  ]);

  return (
    <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-[var(--ff-text)]">Knowledge Base Grounding</h2>
        <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
          Attach playbooks and internal specs so AskFred cites authoritative product facts alongside
          transcripts.
        </p>
      </div>

      <div className="divide-y divide-[var(--ff-border)] border border-[var(--ff-border)] rounded-xl overflow-hidden">
        {sources.map((kb) => (
          <div
            key={kb.id}
            className="p-3.5 flex items-center justify-between gap-3 bg-[var(--ff-bg)] text-xs"
          >
            <div>
              <p className="font-semibold text-[var(--ff-text)]">{kb.title}</p>
              <p className="text-[11px] text-[#15B79E] mt-0.5">Indexed · Vector Ready</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSources((prev) =>
                  prev.map((item) =>
                    item.id === kb.id ? { ...item, enabled: !item.enabled } : item,
                  ),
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
  );
}

export function McpApiSection({
  user,
  saving,
  onSave,
}: {
  user: AuthUser | null;
  saving: boolean;
  onSave: PersistPrefsFn;
}) {
  const { toast } = useApp();
  const [revealKey, setRevealKey] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const maskedKey = user?.api_key
    ? `${user.api_key.slice(0, 8)}••••••••••••••••${user.api_key.slice(-4)}`
    : "ff_live_••••••••••••••••";

  return (
    <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-5">
      <div>
        <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[var(--ff-accent)]" />
          Fireflies MCP Server &amp; GraphQL API
        </h2>
        <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
          Connect Claude, Cursor, or Antigravity agents to your transcripts via MCP, or query
          programmatically with your API key.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-2">
        <label className="text-xs font-semibold text-[var(--ff-text)]">MCP Endpoint URL</label>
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
            {copiedMcp ? (
              <Check className="w-3.5 h-3.5 text-[#15B79E]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Copy
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[var(--ff-text)]">Personal API Key</label>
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
            {revealKey ? user?.api_key || "ff_live_demo" : maskedKey}
          </code>
          <button
            type="button"
            onClick={() => {
              if (user?.api_key) {
                navigator.clipboard?.writeText(user.api_key);
                toast("API Key copied", "Stored to clipboard.");
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--ff-border)] px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Copy Key
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              onSave({ regenerate_api_key: true }, "Generated a fresh Fireflies API key.")
            }
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--ff-lavender)] text-[var(--ff-accent)] px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Regenerate
          </button>
        </div>
      </div>
    </section>
  );
}

export function AiCreditsSection() {
  return (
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
  );
}

export function AccountSection({
  user,
  saving,
  onSave,
}: {
  user: AuthUser | null;
  saving: boolean;
  onSave: PersistPrefsFn;
}) {
  const { theme, toggleTheme } = useApp();
  const [nameInput, setNameInput] = useState(user?.name || "Alex Rivera");
  const [roleInput, setRoleInput] = useState(user?.role || "Product Management");

  return (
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
              value={user?.email || "alex@arcfront.dev"}
              className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface-muted)] px-3 py-2 text-sm text-[var(--ff-text-muted)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[var(--ff-text-muted)] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#15B79E]" />
            Authenticated Workspace Session ({user?.auth_provider || "demo"})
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
              disabled={saving}
              onClick={() =>
                onSave({ name: nameInput.trim(), role: roleInput.trim() }, "Profile details saved.")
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
  );
}
