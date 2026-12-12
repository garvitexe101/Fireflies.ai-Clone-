"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Bot,
  Mail,
  MessageSquare,
  Mic,
  Search,
  Video,
  Database,
  FolderKanban,
  Users,
  Send,
  Globe,
} from "lucide-react";

const ROTATING_WORDS = ["Meetings", "Emails", "Messages"];

const REMEMBER_TABS = [
  {
    id: "notetaker",
    title: "AI Notetaker",
    desc: "Fred records, transcribes, & summarizes meetings with notes, decisions, & action items.",
    badge: "95% Transcription Accuracy",
    previewTitle: "Q4 Product Roadmap & AI Copilot Launch",
    bullets: [
      "P95 streaming latency dropped from 1.8s to 640ms via speculative decoding.",
      "Prioritize SOC2 Type II compliance package & HubSpot CRM sync for GA.",
      "Action: Maya Lin to add transcript-span verification guardrails by Tuesday.",
    ],
  },
  {
    id: "email",
    title: "Email Assistant",
    desc: "Fred catches you up on email, drafts replies, sorts your inbox, and tracks follow-ups.",
    badge: "Gmail & Outlook Sync",
    previewTitle: "Re: Acme Corp 250-Seat Enterprise Renewal",
    bullets: [
      "Drafted personalized follow-up citing Marcus Chen's Okta SAML SSO requirement.",
      "Attached multi-year 15% volume discount order form & security addendum.",
      "Reminder scheduled for Thursday if procurement reply is pending.",
    ],
  },
  {
    id: "slack",
    title: "Slack Assistant",
    desc: "Tag Fred in Slack. He answers, catches people up, and suggests next steps.",
    badge: "#product-launches",
    previewTitle: "@Fred summarize today's engineering standup",
    bullets: [
      "Jordan Brooks shipped HubSpot retry queues in staging.",
      "Priya Patel finalized Q4 webinar deck & launch blog post.",
      "No active release blockers reported.",
    ],
  },
  {
    id: "talk",
    title: "Fireflies Talk",
    desc: "Fred turns your voice into clean text anywhere you work, with free unlimited dictation.",
    badge: "Instant Dictation",
    previewTitle: "Voice-to-Text Note · 162 WPM",
    bullets: [
      "Dictate clean PR descriptions, Slack updates, and customer notes hands-free.",
      "Auto-formats punctuation, bullet points, and technical terms.",
    ],
  },
];

const FIND_TABS = [
  {
    id: "kb",
    title: "Knowledge Base",
    desc: "Fred organizes notes, documents, projects, and conversations, ready whenever you need them.",
    query: "Show Q4 pricing & enterprise security commitments",
    answer: "Pro tier is $18/seat; Enterprise adds unlimited AskFred, Okta SAML SSO, and zero-data-retention LLM guarantees.",
  },
  {
    id: "search",
    title: "Knowledge Search",
    desc: "Ask Fred anything across your documents, messages, meetings, and work apps.",
    query: "What did Acme Corp ask for before expanding to 250 seats?",
    answer: "Marcus Chen requested Okta SAML SSO configuration and weekly churn-risk Slack digests for CS leads.",
  },
  {
    id: "tasks",
    title: "Tasks",
    desc: "Fred tracks action items across meetings, email, and work apps, so nothing gets missed.",
    query: "List open high-priority tasks due this week",
    answer: "3 high-priority items assigned to Jordan Brooks, Maya Lin, and Elena Vance across Product & Sales calls.",
  },
  {
    id: "pa",
    title: "Personal Assistant",
    desc: "Fred sends your daily brief and preps you for every meeting.",
    query: "Prep me for my 3:00 PM FinTech Alpha check-in",
    answer: "Last call covered 640ms latency benchmarks and SOC2 audit readiness. 2 open follow-ups pending.",
  },
  {
    id: "analytics",
    title: "Analytics",
    desc: "Fred tracks deal health, spots risks, and shows trends across customers, projects, & work.",
    query: "Compare team talk-time and question rates over 30 days",
    answer: "Conversations rose 20% vs previous period; positive sentiment averaged 78% with 148 avg WPM.",
  },
];

const NEXT_TABS = [
  {
    id: "askfred",
    label: "AskFred",
    icon: Sparkles,
    desc: "Ask Fred anything. He finds answers across all your tools and gets the work done.",
    prompt: "What were the content ideas that were discussed for the campaign?",
    response: [
      "How teamwork sparked creativity — Behind-the-scenes of our latest customer launch (Gmail)",
      "640ms latency milestone — Live side-by-side Copilot speed comparison video (Zoom)",
      "Enterprise SOC2 playbook — CIO security guide & zero-retention architecture (Notion)",
    ],
  },
  {
    id: "fredbots",
    label: "FredBots",
    icon: Bot,
    desc: "Put Fred in charge of recurring tasks. He handles the busywork on a schedule.",
    prompt: "Every Friday 4 PM: Send weekly customer feedback digest to #product-leads",
    response: [
      "Scanned 14 recorded customer calls from Mon–Fri.",
      "Extracted top 5 feature requests & sentiment score (81% Positive).",
      "Posted structured digest to Slack #product-leads & updated Linear backlog.",
    ],
  },
  {
    id: "live",
    label: "Live Assist",
    icon: MessageSquare,
    desc: "Fred gives answers, suggestions, and coaching in real time, right inside the call.",
    prompt: "Prospect asked: 'Do you support HIPAA & zero-data-retention?'",
    response: [
      "Live Cue: Yes — SOC 2 Type II, ISO 42001, HIPAA, and zero-data-retention LLM contracts active.",
      "Suggested Battlecard: Share trust.fireflies.ai security whitepaper.",
    ],
  },
  {
    id: "voice",
    label: "Voice Agents",
    icon: Mic,
    desc: "Set it up once, and Fred takes routine calls and interviews at scale.",
    prompt: "Inbound Qualification Agent · 24 calls completed today",
    response: [
      "Collected team size, CRM stack (HubSpot), and target rollout date.",
      "Booked 9 qualified discovery meetings directly via Fireflies Scheduler.",
    ],
  },
];

const ROLE_CARDS = [
  {
    role: "Sales",
    desc: "Prepare for calls, capture customer context, update your CRM, and keep deals moving.",
    accent: "from-[#6938EF] to-[#4F46E5]",
    stat: "Auto-logs BANT & MEDDIC to HubSpot & Salesforce",
  },
  {
    role: "Recruiting",
    desc: "Capture interviews, compare candidates, create scorecards, and keep hiring teams aligned.",
    accent: "from-[#EC4899] to-[#7A5AF8]",
    stat: "Syncs structured scorecards to Greenhouse & Ashby",
  },
  {
    role: "Marketing",
    desc: "Turn customer and team knowledge into insights, content, reports, and campaigns.",
    accent: "from-[#0EA5E9] to-[#6938EF]",
    stat: "Surfaces exact voice-of-customer quotes in seconds",
  },
  {
    role: "Leadership",
    desc: "Get daily briefs, team updates, and quick answers on decisions across all departments.",
    accent: "from-[#F59E0B] to-[#EC4899]",
    stat: "Weekly executive rollups without status meetings",
  },
];

const TESTIMONIALS = [
  {
    name: "Matias Rodsevich",
    role: "CEO @PR Labs",
    quote:
      "Fireflies transformed how our client account managers capture feedback and turn calls into deliverables in minutes.",
    initials: "MR",
  },
  {
    name: "Ed Leon Klinger",
    role: "CEO @Flock",
    quote:
      "Having AskFred search across months of engineering and customer meetings saves our leadership hours every single week.",
    initials: "EK",
  },
  {
    name: "Lee McMahon",
    role: "Co founder @Clara",
    quote:
      "Our sales team never scrambles to take notes anymore. CRM fields and follow-up emails are drafted before the call ends.",
    initials: "LM",
  },
  {
    name: "Achintya Gupta",
    role: "Co founder @Phyllo",
    quote:
      "The transcript accuracy and topic trackers give us instant visibility into enterprise customer objections.",
    initials: "AG",
  },
];

function FredMascotSvg({ className = "w-20 h-20" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="fredGlow" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#EEA2FD" />
          <stop offset="45%" stopColor="#7A5AF8" />
          <stop offset="100%" stopColor="#4013F2" />
        </radialGradient>
      </defs>
      {/* Antenna */}
      <line x1="60" y1="10" x2="60" y2="24" stroke="#BDB4FE" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="9" r="5" fill="#EEA2FD" />
      {/* Head / Body */}
      <rect x="24" y="24" width="72" height="64" rx="26" fill="url(#fredGlow)" />
      {/* Visor */}
      <rect x="34" y="38" width="52" height="28" rx="14" fill="#100730" />
      {/* Smiling Eyes */}
      <path d="M46 52 C48 48, 52 48, 54 52" stroke="#EEA2FD" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M66 52 C68 48, 72 48, 74 52" stroke="#EEA2FD" strokeWidth="3.5" strokeLinecap="round" />
      {/* Notebook */}
      <rect x="38" y="84" width="44" height="24" rx="6" fill="#FFFFFF" fillOpacity="0.92" />
      <line x1="46" y1="93" x2="74" y2="93" stroke="#6938EF" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="46" y1="100" x2="66" y2="100" stroke="#BDB4FE" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function FirefliesLanding() {
  const [bannerVisible, setBannerVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [rememberTab, setRememberTab] = useState("notetaker");
  const [findTab, setFindTab] = useState("kb");
  const [nextTab, setNextTab] = useState("askfred");
  const [roleOffset, setRoleOffset] = useState(0);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoSent, setDemoSent] = useState(false);
  const [lang, setLang] = useState("English");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setWordIdx((i) => (i + 1) % ROTATING_WORDS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const activeRemember = REMEMBER_TABS.find((t) => t.id === rememberTab) || REMEMBER_TABS[0];
  const activeFind = FIND_TABS.find((t) => t.id === findTab) || FIND_TABS[0];
  const activeNext = NEXT_TABS.find((t) => t.id === nextTab) || NEXT_TABS[0];

  return (
    <div className="min-h-screen bg-[#0C0218] text-white selection:bg-[#7A5AF8] selection:text-white">
      {/* 1. Top Announcement Strip */}
      {bannerVisible ? (
        <div
          data-notification-strip="true"
          className="relative bg-[#7A5AF8] text-white px-4 py-2 text-center text-xs sm:text-sm flex items-center justify-center gap-2 z-50"
        >
          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#15B79E] text-white uppercase tracking-wide">
            NEW
          </span>
          <span>
            Meet Fireflies Scheduler: free booking links, set up by Fred.{" "}
            <Link href="/login" className="underline font-semibold hover:text-purple-100">
              Get your link →
            </Link>
          </span>
          <button
            onClick={() => setBannerVisible(false)}
            aria-label="Close notification"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* 2. Scroll-Responsive Navigation Bar */}
      <nav
        aria-label="Main"
        className={`sticky top-0 z-40 transition-all duration-200 ${
          scrolled
            ? "bg-white text-[#101828] border-b border-[#EAECF0] shadow-xs"
            : "bg-transparent text-white"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Left Logo + Dropdown Nav */}
          <div className="flex items-center gap-7">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#F62E8E] via-[#CF72FA] to-[#6938EF] flex items-center justify-center text-white font-black text-sm">
                F
              </div>
              <span className="font-bold text-lg tracking-tight">fireflies.ai</span>
            </Link>

            <div className="hidden lg:flex items-center gap-5 text-sm font-medium relative">
              {[
                { key: "product", label: "Product" },
                { key: "solutions", label: "Solutions" },
                { key: "integration", label: "Integration" },
                { key: "resources", label: "Resources" },
              ].map((item) => (
                <div
                  key={item.key}
                  className="relative"
                  onMouseEnter={() => setOpenMenu(item.key)}
                  onMouseLeave={() => setOpenMenu(null)}
                >
                  <button className="inline-flex items-center gap-1 py-2 hover:text-[#7A5AF8] transition cursor-pointer">
                    {item.label}
                    <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                  </button>
                  {openMenu === item.key ? (
                    <div className="absolute left-0 top-full w-64 rounded-xl border border-[#242424] bg-[#141415] text-white shadow-2xl p-3 space-y-1 text-xs z-50">
                      {item.key === "product" &&
                        ["AI Notetaker", "AskFred AI", "Fireflies Talk", "FredBots", "Voice Agents"].map(
                          (sub) => (
                            <Link
                              key={sub}
                              href="/login"
                              className="block px-3 py-2 rounded-lg hover:bg-[#7A5AF8]/20 hover:text-[#BDB4FE]"
                            >
                              {sub}
                            </Link>
                          )
                        )}
                      {item.key === "solutions" &&
                        ["Sales", "Marketing", "Recruiting", "Engineering", "Leadership"].map((sub) => (
                          <Link
                            key={sub}
                            href="/login"
                            className="block px-3 py-2 rounded-lg hover:bg-[#7A5AF8]/20 hover:text-[#BDB4FE]"
                          >
                            {sub}
                          </Link>
                        ))}
                      {item.key === "integration" &&
                        ["Video Conferencing", "Calendar", "CRM (HubSpot, Salesforce)", "Slack & Notion"].map(
                          (sub) => (
                            <Link
                              key={sub}
                              href="/login"
                              className="block px-3 py-2 rounded-lg hover:bg-[#7A5AF8]/20 hover:text-[#BDB4FE]"
                            >
                              {sub}
                            </Link>
                          )
                        )}
                      {item.key === "resources" &&
                        ["Help Center", "Security & SOC2", "Customer Stories", "Blog"].map((sub) => (
                          <Link
                            key={sub}
                            href="/login"
                            className="block px-3 py-2 rounded-lg hover:bg-[#7A5AF8]/20 hover:text-[#BDB4FE]"
                          >
                            {sub}
                          </Link>
                        ))}
                    </div>
                  ) : null}
                </div>
              ))}
              <a href="#security" className="hover:text-[#7A5AF8] transition">
                Enterprise
              </a>
              <a href="#work-handled" className="hover:text-[#7A5AF8] transition">
                Pricing
              </a>
            </div>
          </div>

          {/* Right CTAs */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className={`px-3 py-1.5 text-sm font-semibold transition ${
                scrolled ? "text-[#6938EF] hover:text-[#5925DC]" : "text-white hover:text-purple-200"
              }`}
            >
              Login
            </Link>
            <button
              onClick={() => setDemoModalOpen(true)}
              className="hidden sm:inline-flex px-3.5 py-1.5 rounded text-sm font-semibold bg-white text-[#344054] border border-[#EAECF0] shadow-xs hover:bg-gray-50 transition cursor-pointer"
            >
              Request Demo
            </button>
            <Link
              href="/login"
              className="px-4 py-1.5 rounded text-sm font-semibold bg-[#7A5AF8] hover:bg-[#6938EF] text-white transition"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* 3. Full-Bleed Twilight Night-Sky Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 -mt-16 pt-28">
        {/* Twilight Gradient + Radial Horizon Glow + Mountain Silhouettes */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, #163E9C 0%, #2B4B96 24%, #393C71 48%, #381640 72%, #180625 90%, #0C0218 100%)",
          }}
        />
        <div
          className="absolute left-1/2 top-52 -translate-x-1/2 w-[900px] h-[380px] rounded-full opacity-45 blur-3xl pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, #FF7A3A 0%, #E8428C 42%, #7A5AF8 75%, transparent 100%)",
          }}
        />
        <svg
          viewBox="0 0 1440 240"
          className="absolute bottom-0 left-0 right-0 w-full h-48 opacity-75 pointer-events-none"
          preserveAspectRatio="none"
        >
          <path
            d="M0,180 L240,95 L480,155 L760,60 L1060,145 L1280,85 L1440,140 L1440,240 L0,240 Z"
            fill="#160D37"
          />
          <path
            d="M0,210 L320,130 L640,190 L920,115 L1220,175 L1440,130 L1440,240 L0,240 Z"
            fill="#0C0218"
          />
        </svg>

        <div className="relative max-w-6xl mx-auto px-4 lg:px-8 text-center space-y-6">
          <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-tight leading-[1.22]">
            <span className="inline-flex items-center gap-3 justify-center flex-wrap">
              <span>Meet Fred</span>
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#100730] border border-white/25 shadow-lg">
                <FredMascotSvg className="w-9 h-9" />
              </span>
            </span>
            <br />
            <span>
              Your AI Teammate For{" "}
              <span className="bg-gradient-to-r from-[#EEA2FD] via-[#CF72FA] to-[#BDB4FE] bg-clip-text text-transparent font-semibold">
                {ROTATING_WORDS[wordIdx]}
              </span>
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-[#FAFAFDC7]">
            Transcribe, summarize, search, and analyze all your team conversations automatically across Zoom, Google Meet, Microsoft Teams, and your apps.
          </p>

          <div className="flex items-center justify-center gap-3.5 pt-2 flex-wrap">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white border border-white/30 shadow-lg transition hover:brightness-110"
              style={{
                background:
                  "linear-gradient(90deg, #6C31D9 0%, #5D37F5 48%, #4013F2 100%)",
              }}
            >
              Get Started For Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              onClick={() => setDemoModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-[#F1F1F9]/15 hover:bg-[#F1F1F9]/25 border border-white/15 backdrop-blur-md transition cursor-pointer"
            >
              Request Demo
            </button>
          </div>

          {/* Hero Product Showcase Card */}
          <div className="mt-10 mx-auto max-w-5xl rounded-2xl border border-white/15 bg-[#100730]/85 backdrop-blur-xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
            <div
              className="absolute inset-0 opacity-30 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 50% 80%, #7A5AF8 0%, transparent 65%)",
              }}
            />

            {/* Semicircular Arc of 6 Frosted App Tiles */}
            <div className="relative grid grid-cols-3 sm:grid-cols-6 gap-3 max-w-3xl mx-auto mb-8">
              {[
                { name: "RingCentral", color: "#F97316" },
                { name: "MS Teams", color: "#6938EF" },
                { name: "Zoom", color: "#0EA5E9" },
                { name: "Google Meet", color: "#15B79E" },
                { name: "Webex", color: "#22C55E" },
                { name: "Calendar", color: "#3B82F6" },
              ].map((app, i) => (
                <div
                  key={app.name}
                  className={`rounded-xl border border-white/15 bg-white/10 backdrop-blur-md p-3 flex flex-col items-center gap-1.5 ${
                    i === 2 || i === 3 ? "sm:-translate-y-3" : ""
                  }`}
                >
                  <div
                    style={{ backgroundColor: app.color }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold"
                  >
                    {app.name.slice(0, 2)}
                  </div>
                  <span className="text-[11px] font-medium text-white/90">{app.name}</span>
                </div>
              ))}
            </div>

            {/* Centered 3D Fred Mascot + Live Notepad Preview */}
            <div className="relative flex flex-col items-center gap-4">
              <FredMascotSvg className="w-24 h-24 drop-shadow-2xl" />
              <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-[#141415]/90 p-4 text-left space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#BDB4FE] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Fred captured Q4 Product Roadmap &amp; AI Copilot Launch
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#15B79E]/20 text-[#15B79E] text-[10px] font-bold">
                    AI Summary Ready
                  </span>
                </div>
                <p className="text-xs text-[#FAFAFDC7]">
                  &ldquo;P95 streaming response time dropped from 1.8s to 640ms. Action items assigned to Maya Lin and Jordan Brooks.&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Trusted Companies Bar */}
      <section className="py-12 border-b border-[#242424] bg-[#0C0218]">
        <div className="max-w-5xl mx-auto px-4 text-center space-y-6">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#F3F5FC82]">
            USED ACROSS{" "}
            <span className="bg-gradient-to-r from-[#EEA2FD] to-[#7A5AF8] bg-clip-text text-transparent font-bold">
              1 MILLION+
            </span>{" "}
            COMPANIES
          </p>
          <div className="flex items-center justify-center flex-wrap gap-10 sm:gap-16 opacity-60 text-lg sm:text-xl font-bold tracking-widest text-white">
            <span>COMPASS</span>
            <span>Expedia</span>
            <span>NIKE</span>
            <span>DELTA</span>
          </div>
        </div>
      </section>

      {/* 5. Section 1: Fred Remembers. Never Re-Explain. */}
      <section className="py-20 bg-[#101011] border-b border-[#242424]">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-tight">
              Fred Remembers. Never Re-Explain.
            </h2>
            <p className="text-base text-[#FAFAFDC7]">
              Fred keeps the context from every meeting, so you never have to repeat yourself.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-2.5">
              {REMEMBER_TABS.map((t) => {
                const active = rememberTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setRememberTab(t.id)}
                    className={`w-full text-left rounded-xl p-4 border transition cursor-pointer ${
                      active
                        ? "border-[#7A5AF8] bg-[#7A5AF8]/15"
                        : "border-[#242424] bg-[#141415] hover:border-white/20"
                    }`}
                  >
                    <h3 className="text-sm font-semibold text-white">{t.title}</h3>
                    <p className="text-xs text-[#F3F5FC82] mt-1 leading-relaxed">{t.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#242424] bg-[#141415] p-6 space-y-4 min-h-[300px]">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full bg-[#7A5AF8]/20 text-[#BDB4FE] text-xs font-semibold">
                  {activeRemember.badge}
                </span>
                <Link href="/login" className="text-xs text-[#BDB4FE] hover:underline">
                  Try in app →
                </Link>
              </div>
              <h4 className="text-lg font-semibold text-white">{activeRemember.previewTitle}</h4>
              <ul className="space-y-2.5 pt-2">
                {activeRemember.bullets.map((b, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-sm text-[#FAFAFDC7] bg-[#171819] rounded-xl p-3 border border-[#242424]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#15B79E] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Section 2: Fred Finds Answers */}
      <section className="py-20 bg-[#0C0218] border-b border-[#242424]">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-3">
              <h2 className="text-3xl sm:text-4xl font-medium tracking-tight">
                Fred Finds Answers
              </h2>
              <p className="text-base text-[#FAFAFDC7]">
                Fred organizes your company&apos;s scattered knowledge into one searchable place, and finds anything you need across your apps.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#7A5AF8] hover:bg-[#6938EF] text-white shrink-0 self-start"
            >
              Get Started For Free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 rounded-2xl border border-[#242424] bg-[#141415] p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs text-[#BDB4FE] font-semibold">
                <Search className="w-4 h-4" />
                {activeFind.title}
              </div>
              <div className="rounded-xl bg-[#7A5AF8]/20 border border-[#7A5AF8]/40 p-3.5 text-sm text-white">
                {activeFind.query}
              </div>
              <div className="rounded-xl bg-[#171819] border border-[#242424] p-4 text-sm text-[#FAFAFDC7] leading-relaxed">
                <span className="text-xs font-bold text-[#15B79E] uppercase block mb-1">
                  Grounded Answer
                </span>
                {activeFind.answer}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              {FIND_TABS.map((t) => {
                const active = findTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setFindTab(t.id)}
                    className={`w-full text-left rounded-xl p-3.5 border transition cursor-pointer ${
                      active
                        ? "border-[#7A5AF8] bg-[#7A5AF8]/15"
                        : "border-[#242424] bg-[#141415] hover:border-white/20"
                    }`}
                  >
                    <h3 className="text-sm font-semibold text-white">{t.title}</h3>
                    <p className="text-xs text-[#F3F5FC82] mt-0.5">{t.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Section 3: Fred Handles What's Next */}
      <section className="py-20 bg-[#0C0218] border-b border-[#242424]">
        <div className="max-w-5xl mx-auto px-4 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-tight">
              Fred Handles What&apos;s Next
            </h2>
            <p className="text-base text-[#FAFAFDC7]">
              Turn knowledge into action. Fred handles repetitive tasks, updates your apps, and gets work done for you.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#7A5AF8] hover:bg-[#6938EF] text-white"
            >
              Get Started For Free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {NEXT_TABS.map((t) => {
              const Icon = t.icon;
              const active = nextTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setNextTab(t.id)}
                  className={`text-left pt-3 border-t-2 transition cursor-pointer ${
                    active ? "border-[#7A5AF8]" : "border-[#242424] opacity-75 hover:opacity-100"
                  }`}
                >
                  <Icon className={`w-4 h-4 mb-2 ${active ? "text-[#BDB4FE]" : "text-white/70"}`} />
                  <h3 className="text-sm font-semibold text-white">{t.label}</h3>
                  <p className="text-xs text-[#F3F5FC82] mt-1 leading-relaxed">{t.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Deep Navy Framed AskFred Mockup */}
          <div className="rounded-2xl border border-white/10 bg-[#100730] p-6 sm:p-8 shadow-2xl">
            <div className="max-w-2xl mx-auto rounded-xl border border-white/15 bg-[#141415] p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#BDB4FE]">
                <Sparkles className="w-4 h-4" />
                {activeNext.label}
              </div>
              <div className="flex justify-end">
                <div className="rounded-xl bg-[#5D37F5]/60 px-4 py-2.5 text-xs text-white max-w-md">
                  {activeNext.prompt}
                </div>
              </div>
              <div className="space-y-2 text-xs text-[#FAFAFDC7]">
                {activeNext.response.map((line, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-lg bg-[#171819] p-2.5 border border-[#242424]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#15B79E] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Section 4: Talk To Fred Wherever You Work */}
      <section className="py-20 bg-[#101011] border-b border-[#242424]">
        <div className="max-w-5xl mx-auto px-4 lg:px-8 space-y-8 text-center">
          <div className="max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-tight">
              Talk To Fred Wherever You Work
            </h2>
            <p className="text-base text-[#FAFAFDC7]">
              Ask Fred questions, give instructions, and get things done across your apps, without repeating yourself.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#7A5AF8] hover:bg-[#6938EF] text-white"
            >
              Get Started For Free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div
            className="rounded-2xl p-6 sm:p-10 text-left border border-white/15"
            style={{
              background:
                "linear-gradient(135deg, #163E9C 0%, #392075 55%, #1E0A3C 100%)",
            }}
          >
            <div className="max-w-xl mx-auto rounded-xl border border-white/15 bg-[#141415]/95 p-5 space-y-4 shadow-2xl">
              <div className="flex justify-end">
                <span className="px-3.5 py-2 rounded-xl bg-[#6938EF] text-xs font-medium text-white">
                  Draft follow-up email to Dana.
                </span>
              </div>
              <div className="rounded-xl bg-[#171819] border border-[#242424] p-4 text-xs text-[#FAFAFDC7] space-y-2">
                <p className="font-semibold text-white">
                  Subject: Following up on our Acme call
                </p>
                <p>
                  Hi Dana — thanks for walking through the Q4 rollout timeline today. I&apos;ve attached the SOC2 Type II packet and scheduled Thursday&apos;s Okta SSO setup call.
                </p>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#242424] bg-[#101011] px-3 py-2 text-xs text-[#F3F5FC82]">
                <span>Ask anything...</span>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#171819] text-white/80 text-[11px]">
                    Sonnet 5 ▾
                  </span>
                  <Send className="w-3.5 h-3.5 text-[#7A5AF8]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Section 5: One Fred. Many Roles. */}
      <section className="py-20 bg-[#0C0218] border-b border-[#242424]">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl sm:text-4xl font-medium tracking-tight">
                One Fred. Many Roles.
              </h2>
              <p className="text-base text-[#FAFAFDC7] mt-2">
                Use Fred across sales, recruiting, marketing, and leadership.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setRoleOffset((o) => (o + 3) % ROLE_CARDS.length)}
                aria-label="Previous cards"
                className="p-2 rounded-full border border-[#242424] bg-[#141415] hover:border-[#7A5AF8] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setRoleOffset((o) => (o + 1) % ROLE_CARDS.length)}
                aria-label="Next cards"
                className="p-2 rounded-full border border-[#242424] bg-[#141415] hover:border-[#7A5AF8] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ROLE_CARDS.map((_, idx) => {
              const card = ROLE_CARDS[(idx + roleOffset) % ROLE_CARDS.length];
              return (
                <div
                  key={card.role}
                  className="rounded-2xl border border-[#242424] bg-[#141415] overflow-hidden flex flex-col justify-between"
                >
                  <div className={`h-28 bg-gradient-to-br ${card.accent} p-4 flex items-end justify-between`}>
                    <span className="text-xs font-bold uppercase tracking-wider bg-black/30 px-2.5 py-1 rounded-full">
                      {card.role}
                    </span>
                    <FredMascotSvg className="w-12 h-12" />
                  </div>
                  <div className="p-5 space-y-3">
                    <h3 className="text-base font-semibold text-white">{card.role}</h3>
                    <p className="text-xs text-[#F3F5FC82] leading-relaxed">{card.desc}</p>
                    <p className="text-[11px] font-medium text-[#BDB4FE] pt-2 border-t border-[#242424]">
                      {card.stat}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Section 6: Works With the Tools You Already Use */}
      <section className="py-20 bg-[#101011] border-b border-[#242424]">
        <div className="max-w-5xl mx-auto px-4 lg:px-8 space-y-10 text-center">
          <div className="space-y-3">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-tight">
              Works With the Tools You Already Use
            </h2>
            <p className="text-base text-[#FAFAFDC7]">
              Fred connects with 240+ apps your team works in every day.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-left">
            {[
              { title: "Meetings", tools: "Zoom · Google Meet · MS Teams", icon: Video },
              { title: "Email", tools: "Gmail · Microsoft Outlook", icon: Mail },
              { title: "Collaboration", tools: "Slack · Notion · Confluence", icon: MessageSquare },
              { title: "CRM", tools: "HubSpot · Salesforce · Pipedrive", icon: Database },
              { title: "Project Management", tools: "Jira · Asana · Linear · Trello", icon: FolderKanban },
              { title: "ATS", tools: "BambooHR · Ashby · Greenhouse · Gem", icon: Users },
            ].map((cat) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.title}
                  className="rounded-xl border border-[#242424] bg-[#141415] p-5 space-y-2"
                >
                  <Icon className="w-5 h-5 text-[#BDB4FE]" />
                  <h3 className="text-sm font-semibold text-white">{cat.title}</h3>
                  <p className="text-xs text-[#F3F5FC82]">{cat.tools}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 11. Section 7: Enterprise-Grade Security */}
      <section id="security" className="py-20 bg-[#0C0218] border-b border-[#242424]">
        <div className="max-w-5xl mx-auto px-4 lg:px-8 space-y-10 text-center">
          <div className="max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-tight">
              Enterprise-Grade Security
            </h2>
            <p className="text-base text-[#FAFAFDC7]">
              Fireflies is the preferred platform for CIOs across the Fortune 500, offering robust admin controls and stringent security protocols.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
            {[
              { title: "ISO 42001", desc: "Certified AI management system governance." },
              { title: "SOC 2 Type II", desc: "Audited security, availability, and confidentiality." },
              {
                title: "GDPR & Data Privacy",
                desc: "Transcripts and conversations are never used to train AI models.",
              },
              { title: "HIPAA & FERPA", desc: "Enterprise BAA & healthcare compliance ready." },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-[#242424] bg-[#141415] p-5 space-y-2"
              >
                <ShieldCheck className="w-5 h-5 text-[#15B79E]" />
                <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                <p className="text-xs text-[#F3F5FC82] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 12. Section 8: Trusted by Teams Everywhere */}
      <section className="py-20 bg-[#101011] border-b border-[#242424]">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 space-y-10">
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight text-center">
            Trusted by Teams Everywhere
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="rounded-xl border border-[#242424] bg-[#141415] p-5 flex flex-col justify-between gap-5"
              >
                <p className="text-xs text-[#FAFAFDC7] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                <div className="flex items-center gap-3 pt-3 border-t border-[#242424]">
                  <span className="w-8 h-8 rounded-full bg-[#6938EF] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {t.initials}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">{t.name}</p>
                    <p className="text-[11px] text-[#F3F5FC82]">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 13. Bottom CTA Banner: Work, Handled. */}
      <section id="work-handled" className="py-16 px-4 bg-[#0C0218]">
        <div
          className="max-w-5xl mx-auto rounded-2xl border border-white/15 p-10 sm:p-14 text-center space-y-5"
          style={{
            background: "linear-gradient(180deg, #381640 0%, #242B7A 65%, #163E9C 100%)",
          }}
        >
          <h2 className="text-3xl sm:text-5xl font-medium tracking-tight">Work, Handled.</h2>
          <p className="max-w-xl mx-auto text-sm sm:text-base text-[#FAFAFDC7]">
            Capture knowledge, find answers, create content, and get things done across your apps, all with Fireflies.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white border border-white/30"
              style={{
                background:
                  "linear-gradient(90deg, #6C31D9 0%, #5D37F5 48%, #4013F2 100%)",
              }}
            >
              Get Started
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              onClick={() => setDemoModalOpen(true)}
              className="px-6 py-3 rounded-lg text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/15 cursor-pointer"
            >
              Request Demo
            </button>
          </div>
        </div>
      </section>

      {/* 14. Pure Black 5-Column Footer */}
      <footer className="bg-black border-t border-[#242424] pt-14 pb-10 px-4 lg:px-8 text-xs text-[#F3F5FC82]">
        <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8 pb-12 border-b border-[#242424]">
          <div className="space-y-2.5">
            <h4 className="text-white font-semibold mb-3">Product</h4>
            {["Features", "AI Notetaker", "AskFred", "Fireflies Talk", "FredBots", "Voice Agents", "Scheduler", "Trust Center"].map(
              (l) => (
                <Link key={l} href="/login" className="block hover:text-white">
                  {l}
                </Link>
              )
            )}
          </div>
          <div className="space-y-2.5">
            <h4 className="text-white font-semibold mb-3">Use Cases</h4>
            {["Sales", "Marketing", "Recruiting", "Product & Research", "Engineering", "Leadership"].map(
              (l) => (
                <Link key={l} href="/login" className="block hover:text-white">
                  {l}
                </Link>
              )
            )}
          </div>
          <div className="space-y-2.5">
            <h4 className="text-white font-semibold mb-3">Integrations</h4>
            {["All integrations", "Video Conferencing", "Calendar", "CRM", "Collaboration", "Storage"].map(
              (l) => (
                <Link key={l} href="/login" className="block hover:text-white">
                  {l}
                </Link>
              )
            )}
          </div>
          <div className="space-y-2.5">
            <h4 className="text-white font-semibold mb-3">Company &amp; Learn</h4>
            {["About Us", "Security", "Careers", "Help Center", "Blog", "Community"].map((l) => (
              <Link key={l} href="/login" className="block hover:text-white">
                {l}
              </Link>
            ))}
          </div>
          <div className="space-y-2.5">
            <h4 className="text-white font-semibold mb-3">Download &amp; Help</h4>
            {["Chrome Extension", "Desktop App", "iOS & Android", "Contact Support", "Privacy Policy"].map(
              (l) => (
                <Link key={l} href="/login" className="block hover:text-white">
                  {l}
                </Link>
              )
            )}
          </div>
        </div>

        <div className="max-w-6xl mx-auto pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded bg-gradient-to-br from-[#F62E8E] to-[#6938EF] text-white font-bold flex items-center justify-center text-[11px]">
              F
            </span>
            <span>© 2026 Fireflies.ai Corp. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Globe className="w-3.5 h-3.5" />
            {["English", "Español", "Deutsch", "Français"].map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`cursor-pointer ${
                  lang === l ? "text-white font-semibold" : "hover:text-white"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Request Demo Modal */}
      {demoModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setDemoModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#242424] bg-[#141415] p-6 space-y-4 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Request an Enterprise Demo</h3>
              <button onClick={() => setDemoModalOpen(false)}>
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
            {demoSent ? (
              <div className="py-4 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-[#15B79E] mx-auto" />
                <p className="text-sm font-semibold">Demo Request Logged</p>
                <p className="text-xs text-gray-400">
                  Want to explore right now? Sign in on the next screen with one click.
                </p>
                <Link
                  href="/login"
                  className="mt-2 inline-block px-4 py-2 rounded-lg bg-[#7A5AF8] text-xs font-semibold text-white"
                >
                  Continue to Login →
                </Link>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setDemoSent(true);
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  placeholder="Work email (e.g. alex@company.com)"
                  className="w-full rounded-lg border border-[#242424] bg-[#0C0218] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Team size (e.g. 50-200)"
                  className="w-full rounded-lg border border-[#242424] bg-[#0C0218] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#7A5AF8] hover:bg-[#6938EF] text-sm font-semibold cursor-pointer"
                >
                  Schedule Demo
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
