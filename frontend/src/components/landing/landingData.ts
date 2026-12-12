import { Bot, MessageSquare, Mic, Sparkles } from "lucide-react";

export const ROTATING_WORDS = ["Meetings", "Emails", "Messages"];

export const REMEMBER_TABS = [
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

export const FIND_TABS = [
  {
    id: "kb",
    title: "Knowledge Base",
    desc: "Fred organizes notes, documents, projects, and conversations, ready whenever you need them.",
    query: "Show Q4 pricing & enterprise security commitments",
    answer:
      "Pro tier is $18/seat; Enterprise adds unlimited AskFred, Okta SAML SSO, and zero-data-retention LLM guarantees.",
  },
  {
    id: "search",
    title: "Knowledge Search",
    desc: "Ask Fred anything across your documents, messages, meetings, and work apps.",
    query: "What did Acme Corp ask for before expanding to 250 seats?",
    answer:
      "Marcus Chen requested Okta SAML SSO configuration and weekly churn-risk Slack digests for CS leads.",
  },
  {
    id: "tasks",
    title: "Tasks",
    desc: "Fred tracks action items across meetings, email, and work apps, so nothing gets missed.",
    query: "List open high-priority tasks due this week",
    answer:
      "3 high-priority items assigned to Jordan Brooks, Maya Lin, and Elena Vance across Product & Sales calls.",
  },
  {
    id: "pa",
    title: "Personal Assistant",
    desc: "Fred sends your daily brief and preps you for every meeting.",
    query: "Prep me for my 3:00 PM FinTech Alpha check-in",
    answer:
      "Last call covered 640ms latency benchmarks and SOC2 audit readiness. 2 open follow-ups pending.",
  },
  {
    id: "analytics",
    title: "Analytics",
    desc: "Fred tracks deal health, spots risks, and shows trends across customers, projects, & work.",
    query: "Compare team talk-time and question rates over 30 days",
    answer:
      "Conversations rose 20% vs previous period; positive sentiment averaged 78% with 148 avg WPM.",
  },
];

export const NEXT_TABS = [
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

export const ROLE_CARDS = [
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

export const TESTIMONIALS = [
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
