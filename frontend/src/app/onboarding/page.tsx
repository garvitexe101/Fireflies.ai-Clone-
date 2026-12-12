"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Calendar,
  Check,
  Code2,
  Globe,
  Headphones,
  Loader2,
  LogOut,
  Megaphone,
  Plus,
  Rocket,
  Settings2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import type { AuthUser } from "@/types/meeting";

const ROLE_OPTIONS = [
  {
    id: "Product Management",
    label: "Product Management",
    subtitle: "Roadmaps, user interviews & sprints",
    icon: Rocket,
  },
  {
    id: "Engineering",
    label: "Engineering",
    subtitle: "Architecture reviews, standups & RFCs",
    icon: Code2,
  },
  {
    id: "Sales",
    label: "Sales",
    subtitle: "Discovery calls, demos & CRM sync",
    icon: TrendingUp,
  },
  {
    id: "Customer Success",
    label: "Customer Success",
    subtitle: "QBRs, onboarding & account handoffs",
    icon: Headphones,
  },
  {
    id: "Marketing",
    label: "Marketing",
    subtitle: "Campaign syncs & customer voice",
    icon: Megaphone,
  },
  {
    id: "Recruiting & HR",
    label: "Recruiting & HR",
    subtitle: "Candidate interviews & scorecards",
    icon: UserCheck,
  },
  {
    id: "Founder / Executive",
    label: "Founder / Executive",
    subtitle: "Leadership, board & investor syncs",
    icon: Briefcase,
  },
  {
    id: "Operations",
    label: "Operations",
    subtitle: "Cross-functional execution & SOPs",
    icon: Settings2,
  },
];

const TOOL_OPTIONS = [
  "Zoom",
  "Google Meet",
  "Microsoft Teams",
  "Slack",
  "HubSpot",
  "Salesforce",
  "Linear",
  "Notion",
  "Jira",
  "Asana",
  "ClickUp",
  "Zapier",
];

const AUTO_JOIN_OPTIONS = [
  {
    id: "all_calendar_meetings",
    label: "All calendar meetings with a video link",
    hint: "Recommended — never miss notes on Zoom, Meet, or Teams calls.",
    recommended: true,
  },
  {
    id: "only_hosted_meetings",
    label: "Only meetings I host",
    hint: "Join meetings where your calendar account is the organizer.",
    recommended: false,
  },
  {
    id: "external_meetings_only",
    label: "Only external meetings",
    hint: "Join when participants outside your company domain are invited.",
    recommended: false,
  },
  {
    id: "manual_invite_only",
    label: "Ask me / Manual invite only",
    hint: "Only join when invited via fred@fireflies.ai or live dashboard URL.",
    recommended: false,
  },
];

const RECAP_OPTIONS = [
  { id: "everyone_on_invite", label: "Everyone on the calendar invite" },
  { id: "teammates_only", label: "Only teammates at my company domain" },
  { id: "only_me", label: "Only me" },
];

const LANGUAGES = [
  "English (US)",
  "English (UK)",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Japanese",
  "Hindi",
];

const REFERRAL_SOURCES = [
  "Google Search",
  "LinkedIn",
  "Colleague or Friend",
  "YouTube",
  "Product Hunt",
  "AI Newsletter",
];

const STEP_LABELS = [
  "Meeting Settings",
  "Your Role",
  "Invite Coworkers",
  "Finish Setup",
];

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useApp();

  const nextUrl = (() => {
    const raw = searchParams.get("next");
    if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
    return "/home";
  })();

  const [step, setStep] = useState(1);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Step 1 state
  const [autoJoinRule, setAutoJoinRule] = useState("all_calendar_meetings");
  const [recapRecipients, setRecapRecipients] = useState("everyone_on_invite");
  const [calendarProvider, setCalendarProvider] = useState<"Google Calendar" | "Outlook Calendar">(
    "Google Calendar"
  );

  // Step 2 state
  const [selectedRole, setSelectedRole] = useState("Product Management");
  const [jobTitle, setJobTitle] = useState("");
  const [selectedTools, setSelectedTools] = useState<string[]>([
    "Zoom",
    "Google Meet",
    "Slack",
  ]);

  // Step 3 state
  const [inviteInput, setInviteInput] = useState("");
  const [invitedEmails, setInvitedEmails] = useState<string[]>([]);

  // Step 4 state
  const [meetingLanguage, setMeetingLanguage] = useState("English (US)");
  const [referralSource, setReferralSource] = useState("Google Search");
  const [connectZoom, setConnectZoom] = useState(true);
  const [connectMeet, setConnectMeet] = useState(true);

  useEffect(() => {
    api
      .me()
      .then((me) => {
        setUser(me);
        if (me.role) setSelectedRole(me.role);
        if (me.job_title) setJobTitle(me.job_title);
        if (me.tools_used?.length) setSelectedTools(me.tools_used);
        if (me.auto_join_rule) setAutoJoinRule(me.auto_join_rule);
        if (me.recap_recipients) setRecapRecipients(me.recap_recipients);
        if (me.meeting_language) setMeetingLanguage(me.meeting_language);
        if (me.referral_source) setReferralSource(me.referral_source);
      })
      .catch(() => {
        // Middleware guards unauthenticated routes; ignore fallback fetch race
      });
  }, []);

  const toggleTool = (tool: string) => {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((item) => item !== tool) : [...prev, tool]
    );
  };

  const addInvite = (emailToAdd?: string) => {
    const clean = (emailToAdd ?? inviteInput).trim().toLowerCase();
    if (!clean || !clean.includes("@")) return;
    if (!invitedEmails.includes(clean)) {
      setInvitedEmails((prev) => [...prev, clean]);
    }
    if (!emailToAdd) setInviteInput("");
  };

  const handleFinish = async () => {
    setSubmitting(true);
    try {
      await api.completeOnboarding({
        role: selectedRole,
        job_title: jobTitle.trim() || undefined,
        tools_used: selectedTools,
        auto_join_rule: autoJoinRule,
        recap_recipients: recapRecipients,
        meeting_language: meetingLanguage,
        referral_source: referralSource,
        invited_emails: invitedEmails,
      });
      toast("Setup complete", "Your Fireflies workspace is customized and ready.");
      router.push(nextUrl);
      router.refresh();
    } catch (err) {
      toast(
        "Unable to save setup",
        err instanceof Error ? err.message : "Please try again.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => undefined);
    router.push("/login");
    router.refresh();
  };

  return (
    <div
      className="min-h-screen w-full text-white flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 20% 10%, rgba(122, 90, 248, 0.22) 0%, #0D0B14 55%, #07060B 100%)",
      }}
    >
      {/* Top Bar */}
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FF3D8A] via-[#A855F7] to-[#6938EF] flex items-center justify-center shadow-md shadow-[#7A5AF8]/30">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight text-white">fireflies.ai</span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[11px] text-[#D4D6FF]">
            <ShieldCheck className="w-3 h-3 text-[#7A5AF8]" /> Workspace Setup
          </span>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <span className="hidden sm:inline text-xs text-[#98A2B3]">
              Signed in as <strong className="text-white">{user.email}</strong>
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs text-[#D0D5DD] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Switch account
          </button>
        </div>
      </header>

      {/* Main Wizard Card */}
      <main className="max-w-3xl w-full mx-auto my-6">
        {/* Progress Stepper */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = step > num;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (num <= step) setStep(num);
                }}
                className={`text-left rounded-xl px-3 py-2.5 border transition ${
                  active
                    ? "border-[#7A5AF8] bg-[#7A5AF8]/15"
                    : done
                    ? "border-[#15B79E]/40 bg-[#15B79E]/10 cursor-pointer"
                    : "border-white/10 bg-white/[0.02] opacity-60 cursor-default"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span
                    className={
                      active
                        ? "text-[#BDB4FE]"
                        : done
                        ? "text-[#15B79E]"
                        : "text-[#98A2B3]"
                    }
                  >
                    Step {num}
                  </span>
                  {done ? <Check className="w-3.5 h-3.5 text-[#15B79E]" /> : null}
                </div>
                <p className="text-xs font-medium text-white truncate mt-0.5">{label}</p>
              </button>
            );
          })}
        </div>

        <section className="rounded-3xl border border-white/10 bg-[#131217]/95 backdrop-blur-xl shadow-2xl p-6 sm:p-8 space-y-6">
          {step === 1 ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Review your meeting settings
                </h1>
                <p className="text-sm text-[#98A2B3] mt-1">
                  Tell Fred notetaker which calendar calls to join and who should receive AI summaries.
                </p>
              </div>

              {/* Calendar Connection Banner */}
              <div className="rounded-2xl border border-white/10 bg-[#1A1922] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#7A5AF8]/20 text-[#BDB4FE] flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">Calendar Sync Connected</p>
                    <p className="text-xs text-[#98A2B3]">
                      {calendarProvider} events will automatically sync into Fireflies Home.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 bg-[#0D0B14] p-1 rounded-xl border border-white/10">
                  {(["Google Calendar", "Outlook Calendar"] as const).map((cal) => (
                    <button
                      key={cal}
                      type="button"
                      onClick={() => setCalendarProvider(cal)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                        calendarProvider === cal
                          ? "bg-[#7A5AF8] text-white"
                          : "text-[#98A2B3] hover:text-white"
                      }`}
                    >
                      {cal}
                    </button>
                  ))}
                </div>
              </div>

              {/* Auto-Join Options */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#BDB4FE]">
                  Auto-Join Meetings
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {AUTO_JOIN_OPTIONS.map((opt) => {
                    const selected = autoJoinRule === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAutoJoinRule(opt.id)}
                        className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
                          selected
                            ? "border-[#7A5AF8] bg-[#7A5AF8]/15"
                            : "border-white/10 bg-[#191820] hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-white">{opt.label}</span>
                          {opt.recommended ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#15B79E]/20 text-[#15B79E] font-semibold">
                              Recommended
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#98A2B3] mt-1 leading-relaxed">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recap Recipients */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#BDB4FE]">
                  Send Meeting Recaps To
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {RECAP_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRecapRecipients(opt.id)}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium text-left transition cursor-pointer ${
                        recapRecipients === opt.id
                          ? "border-[#7A5AF8] bg-[#7A5AF8]/20 text-white"
                          : "border-white/10 bg-[#191820] text-[#D0D5DD] hover:border-white/25"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  What is your role?
                </h1>
                <p className="text-sm text-[#98A2B3] mt-1">
                  Fireflies tailors AI summary templates, AskFred insights, and recommended AI Apps to your workflow.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ROLE_OPTIONS.map((role) => {
                  const Icon = role.icon;
                  const selected = selectedRole === role.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => setSelectedRole(role.id)}
                      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                        selected
                          ? "border-[#7A5AF8] bg-[#7A5AF8]/20 shadow-sm shadow-[#7A5AF8]/20"
                          : "border-white/10 bg-[#191820] hover:border-white/25"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          selected
                            ? "bg-[#7A5AF8] text-white"
                            : "bg-white/5 text-[#BDB4FE]"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">{role.label}</p>
                        <p className="text-xs text-[#98A2B3] truncate mt-0.5">{role.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D0D5DD] mb-1.5">
                  Job Title (optional)
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Senior Product Manager, Account Executive"
                  className="w-full rounded-xl border border-white/15 bg-[#191820] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#7A5AF8]"
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#BDB4FE]">
                  Which tools do you use?
                </label>
                <div className="flex flex-wrap gap-2">
                  {TOOL_OPTIONS.map((tool) => {
                    const active = selectedTools.includes(tool);
                    return (
                      <button
                        key={tool}
                        type="button"
                        onClick={() => toggleTool(tool)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                          active
                            ? "border-[#7A5AF8] bg-[#7A5AF8]/25 text-white"
                            : "border-white/15 bg-[#191820] text-[#D0D5DD] hover:border-white/30"
                        }`}
                      >
                        {active ? <Check className="w-3 h-3 text-[#BDB4FE]" /> : null}
                        {tool}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Collaborate with your team
                </h1>
                <p className="text-sm text-[#98A2B3] mt-1">
                  Invite teammates to share meeting channels, soundbite playlists, and AskFred knowledge across calls. You can skip this step anytime.
                </p>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-medium text-[#D0D5DD]">
                  Invite Coworkers by Email
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={inviteInput}
                    onChange={(e) => setInviteInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addInvite();
                      }
                    }}
                    placeholder="teammate@company.com"
                    className="flex-1 rounded-xl border border-white/15 bg-[#191820] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#7A5AF8]"
                  />
                  <button
                    type="button"
                    onClick={() => addInvite()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] px-4 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>

                {invitedEmails.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {invitedEmails.map((mail) => (
                      <span
                        key={mail}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#7A5AF8]/20 border border-[#7A5AF8]/40 px-3 py-1 text-xs text-white"
                      >
                        <Users className="w-3 h-3 text-[#BDB4FE]" />
                        {mail}
                        <button
                          type="button"
                          onClick={() =>
                            setInvitedEmails((prev) => prev.filter((item) => item !== mail))
                          }
                          className="text-[#98A2B3] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="rounded-2xl border border-white/10 bg-[#191820] p-4 space-y-2.5">
                  <p className="text-xs font-medium text-[#98A2B3]">
                    Quick-add workspace teammates
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {["sarah@arcfront.dev", "marcus@arcfront.dev", "priya@arcfront.dev"].map(
                      (suggested) => {
                        const added = invitedEmails.includes(suggested);
                        return (
                          <button
                            key={suggested}
                            type="button"
                            onClick={() => addInvite(suggested)}
                            disabled={added}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs text-[#D0D5DD] disabled:opacity-45 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> {suggested}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Finish your setup
                </h1>
                <p className="text-sm text-[#98A2B3] mt-1">
                  Set your default transcription language and jump straight into your meetings workspace.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#D0D5DD] mb-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#BDB4FE]" />
                    Choose your meeting language
                  </label>
                  <select
                    value={meetingLanguage}
                    onChange={(e) => setMeetingLanguage(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#191820] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7A5AF8]"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#191820] p-4 flex flex-col justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Video className="w-4 h-4 text-[#7A5AF8]" /> Conference App Connectors
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setConnectZoom((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                        connectZoom
                          ? "border-[#15B79E]/60 bg-[#15B79E]/15 text-[#15B79E]"
                          : "border-white/10 text-[#98A2B3]"
                      }`}
                    >
                      Zoom {connectZoom ? "Connected" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectMeet((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                        connectMeet
                          ? "border-[#15B79E]/60 bg-[#15B79E]/15 text-[#15B79E]"
                          : "border-white/10 text-[#98A2B3]"
                      }`}
                    >
                      Google Meet {connectMeet ? "Connected" : "Paused"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#BDB4FE]">
                  How did you hear about Fireflies?
                </label>
                <div className="flex flex-wrap gap-2">
                  {REFERRAL_SOURCES.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setReferralSource(src)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                        referralSource === src
                          ? "border-[#7A5AF8] bg-[#7A5AF8]/25 text-white"
                          : "border-white/15 bg-[#191820] text-[#D0D5DD] hover:border-white/30"
                      }`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#7A5AF8]/30 bg-[#7A5AF8]/10 p-4 text-xs text-[#D4D6FF] space-y-1">
                <p className="font-semibold text-white">Summary of your profile</p>
                <p>
                  Role: <strong>{selectedRole}</strong>
                  {jobTitle ? ` (${jobTitle})` : ""} · Language: <strong>{meetingLanguage}</strong> ·{" "}
                  Auto-Join: <strong>{autoJoinRule.replace(/_/g, " ")}</strong>
                </p>
              </div>
            </div>
          ) : null}

          {/* Footer Action Row */}
          <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2.5 text-sm font-medium text-[#D0D5DD] transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <span className="text-xs text-[#98A2B3]">Takes under 30 seconds</span>
            )}

            <div className="flex items-center gap-3">
              {step === 3 ? (
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="text-xs text-[#98A2B3] hover:text-white underline px-2 py-1 cursor-pointer"
                >
                  Not now
                </button>
              ) : null}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(4, s + 1))}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] px-5 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleFinish}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7A5AF8] to-[#5B4CE2] hover:opacity-95 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#7A5AF8]/25 transition cursor-pointer disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Launch Fireflies Workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-4xl w-full mx-auto text-center text-[11px] text-[#667085]">
        No billing setup required — jump directly into meetings, transcripts, playlists, and AskFred.
      </footer>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0D0B14]" />}>
      <OnboardingContent />
    </Suspense>
  );
}
