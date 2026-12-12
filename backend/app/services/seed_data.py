"""Rich seed data populating SQLite with channels, topic trackers, AI skills, and 6 realistic meetings."""

from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    AISkill,
    ActionItem,
    Channel,
    Meeting,
    Participant,
    Playlist,
    SegmentComment,
    SkillOutput,
    Summary,
    Tag,
    TopicTracker,
    TranscriptSegment,
    User,
)
from app.services.auth_service import hash_password
from app.services.transcript_parser import pick_speaker_color


TAG_DEFINITIONS = [
    ("Product", "#6938EF"),
    ("Engineering", "#0EA5E9"),
    ("Security", "#EF4444"),
    ("Sales", "#15B79E"),
    ("Design", "#EC4899"),
    ("Leadership", "#F59E0B"),
]

CHANNEL_DEFINITIONS = [
    ("Product & Engineering", "Roadmap, architecture, and design critiques", False, "#6938EF"),
    ("Sales Calls", "Customer discovery, renewals, and deal reviews", False, "#15B79E"),
    ("Customer Feedback", "Beta design partner insights and feature requests", False, "#0EA5E9"),
    ("Leadership & Hiring", "Executive standups and interview debriefs", True, "#F59E0B"),
]

TOPIC_TRACKER_DEFINITIONS = [
    ("Pricing & Commercials", ["pricing", "tier", "seat", "discount", "renewal", "stripe", "pro"], "#15B79E"),
    ("Security & Compliance", ["soc2", "audit", "encryption", "kms", "sso", "saml", "retention"], "#EF4444"),
    ("Performance & Latency", ["latency", "milliseconds", "640", "p95", "streaming", "indexes", "gpu"], "#6938EF"),
    ("CRM & Integrations", ["hubspot", "salesforce", "slack", "webhook", "okta", "crm"], "#0EA5E9"),
]

AI_SKILL_DEFINITIONS = [
    (
        "Follow-Up Email",
        "Draft a crisp recap email with decisions and action items ready to send to attendees.",
        "Communication",
        "Write a polite, concise post-meeting follow-up email summarizing outcomes and next steps.",
        "#6938EF",
        42,
    ),
    (
        "BANT Sales Qualification",
        "Extract Budget, Authority, Need, and Timeline signals from customer or renewal calls.",
        "Sales",
        "Analyze the call for BANT qualification criteria: Budget, Authority, Need, and Timeline.",
        "#15B79E",
        29,
    ),
    (
        "Executive Brief",
        "Distill a 3-bullet leadership takeaway highlighting metrics, risks, and launch readiness.",
        "Leadership",
        "Produce an executive briefing highlighting key KPIs, risks, and strategic decisions.",
        "#F59E0B",
        18,
    ),
    (
        "Daily Standup Digest",
        "Summarize each participant's completed updates, next priorities, and blockers.",
        "Engineering",
        "Format the meeting into What Was Done, What Is Next, and Blockers per speaker.",
        "#0EA5E9",
        35,
    ),
    (
        "Objection & Risk Detector",
        "Surface customer concerns, compliance gaps, and technical risks mentioned in the transcript.",
        "Sales",
        "List every objection, compliance gap, or delivery risk raised along with timestamps.",
        "#FE5858",
        14,
    ),
    (
        "1:1 Coaching Notes",
        "Capture feedback loops, growth opportunities, and mutual commitments from 1:1 conversations.",
        "Management",
        "Extract coaching moments, feedback, and action commitments.",
        "#EC4899",
        11,
    ),
]


def _hours_ago(hours: float) -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=hours)


def seed_database_if_empty(db: Session) -> None:
    """Seed demo user, channels, topic trackers, AI skills, meetings, transcripts, summaries, tasks, and comments."""
    existing_user = db.scalar(select(User.id).limit(1))
    if existing_user is None:
        db.add(
            User(
                name="Alex Rivera",
                email="alex@arcfront.dev",
                password_hash=hash_password("fireflies123"),
                role="Product Manager",
                job_title="VP of Product",
                avatar_color="#6938EF",
                auth_provider="email",
                onboarding_completed=True,
                tools_used=["Slack", "HubSpot", "Zoom", "Google Meet", "Linear"],
                custom_vocabulary=["AskFred", "Fireflies", "SOC2", "P95", "Speculative Decoding"],
            )
        )
        db.flush()

    existing = db.scalar(select(Meeting.id).limit(1))
    if existing is not None:
        db.commit()
        return

    tag_map: dict[str, Tag] = {}
    for name, color in TAG_DEFINITIONS:
        tag = Tag(name=name, color=color)
        db.add(tag)
        tag_map[name] = tag

    channel_map: dict[str, Channel] = {}
    for name, desc, is_priv, color in CHANNEL_DEFINITIONS:
        ch = Channel(name=name, description=desc, is_private=is_priv, color=color)
        db.add(ch)
        channel_map[name] = ch

    for title, keywords, color in TOPIC_TRACKER_DEFINITIONS:
        db.add(TopicTracker(title=title, keywords=keywords, color=color, enabled_for_team=True))

    skill_map: dict[str, AISkill] = {}
    for name, desc, cat, prompt, color, usage in AI_SKILL_DEFINITIONS:
        sk = AISkill(
            name=name,
            description=desc,
            category=cat,
            prompt_template=prompt,
            icon_color=color,
            is_active=True,
            usage_count=usage,
        )
        db.add(sk)
        skill_map[name] = sk

    db.flush()

    meetings_payload = [
        {
            "title": "Q4 Product Roadmap & AI Copilot Launch",
            "description": "Cross-functional sync on Copilot GA milestones, beta telemetry, and enterprise pricing tiers.",
            "meeting_date": _hours_ago(3),
            "duration_seconds": 318,
            "platform": "zoom",
            "channel": "Product & Engineering",
            "host_name": "Alex Rivera",
            "is_shared": False,
            "is_starred": True,
            "tags": ["Product", "Engineering"],
            "participants": [
                ("Alex Rivera", "alex@arcfront.dev", "VP of Product"),
                ("Maya Lin", "maya@arcfront.dev", "Staff ML Engineer"),
                ("Jordan Brooks", "jordan@arcfront.dev", "Engineering Lead"),
                ("Priya Patel", "priya@arcfront.dev", "Product Marketing"),
            ],
            "segments": [
                ("Alex Rivera", 0.0, 22.0, "Thanks everyone for joining on time. Today we want to lock the scope for our Q4 AI Copilot general availability release and review the beta adoption numbers from our design partners.", False, False, None),
                ("Maya Lin", 22.5, 48.0, "Our latency benchmarks look really promising. P95 streaming response time dropped from 1.8 seconds down to 640 milliseconds after switching to speculative decoding and caching workspace embeddings.", True, True, "P95 Latency Drop to 640ms"),
                ("Jordan Brooks", 48.5, 76.0, "That speedup also cut our GPU inference spend by roughly 28 percent. On the platform side, our rate-limiting middleware and audit logging pipeline are already running in staging.", False, False, None),
                ("Priya Patel", 76.5, 105.0, "From the 18 enterprise design partners in beta, 14 asked for SOC2 compliance documentation and customizable summary templates before rolling out company-wide.", True, False, None),
                ("Alex Rivera", 105.5, 134.0, "Good catch. Let's make custom summary templates a fast-follow in sprint two, and prioritize the SOC2 package plus one-click CRM sync for the GA launch checklist.", False, False, None),
                ("Jordan Brooks", 134.5, 165.0, "We can ship the HubSpot and Salesforce webhook connectors by next Wednesday. I'll pair with Maya on retry queues so failed deliveries never drop meeting notes.", False, False, None),
                ("Maya Lin", 165.5, 196.0, "Sounds good. I'll also add guardrails for hallucinated action items by requiring a direct transcript span match before surfacing any task in the UI.", True, True, "Grounded Action Item Guardrails"),
                ("Priya Patel", 196.5, 228.0, "Love that accuracy angle—it differentiates us immediately. I'll draft the launch blog post and customer webinar deck by Friday so we can review messaging early next week.", False, False, None),
                ("Alex Rivera", 228.5, 260.0, "Let's also check pricing. We're proposing a Pro tier at $18 per seat and an Enterprise tier with unlimited AskFred queries and custom retention policies.", False, False, None),
                ("Jordan Brooks", 260.5, 290.0, "Feature flags for Pro vs Enterprise entitlements are ready in our billing service. We just need Stripe webhook verification tested end-to-end.", False, False, None),
                ("Alex Rivera", 290.5, 318.0, "Awesome alignment. Let's reconvene Thursday for the staging demo and sign-off. Thanks team!", False, False, None),
            ],
            "summary": {
                "overview": "The product, engineering, and marketing leads aligned on the Q4 AI Copilot GA launch scope. Latency optimizations reduced P95 response times from 1.8s to 640ms and lowered inference costs by 28%. The team prioritized grounded action-item verification, CRM webhook reliability, and SOC2 readiness ahead of general availability.",
                "keywords": ["AI Copilot", "Latency", "SOC2", "CRM Sync", "Pricing Tiers", "Guardrails", "Stripe", "GA Launch"],
                "key_topics": [
                    {"title": "Beta Telemetry & Latency Wins", "start_time": 0.0, "end_time": 76.0, "summary": "Reviewed P95 latency reduction to 640ms and 28% inference cost savings."},
                    {"title": "Enterprise Readiness & CRM Sync", "start_time": 76.5, "end_time": 196.0, "summary": "Addressed SOC2 requests, HubSpot/Salesforce connectors, and hallucination guardrails."},
                    {"title": "Pricing & Launch Timeline", "start_time": 196.5, "end_time": 318.0, "summary": "Aligned on Pro ($18/seat) and Enterprise tiers plus Thursday staging sign-off."},
                ],
                "notes": [
                    {"topic": "Performance & Reliability", "points": ["[00:22] P95 streaming latency improved from 1.8s to 640ms.", "[00:48] Inference compute spend decreased by 28%.", "[02:14] Retry queues will prevent dropped CRM webhook deliveries."]},
                    {"topic": "Go-To-Market & Pricing", "points": ["[01:16] 14 of 18 design partners requested SOC2 documentation.", "[03:48] Pro tier priced at $18/seat; Enterprise adds unlimited AskFred queries."]},
                ],
                "sentiment_score": {"positive": 78, "neutral": 18, "negative": 4},
            },
            "action_items": [
                ("Ship HubSpot and Salesforce webhook connectors with retry queues", "Jordan Brooks", "Next Wednesday", "high", False, 134.5),
                ("Add transcript-span verification guardrails for extracted action items", "Maya Lin", "Next Tuesday", "high", False, 165.5),
                ("Draft Q4 Copilot launch blog post and customer webinar deck", "Priya Patel", "This Friday", "medium", True, 196.5),
                ("Run end-to-end Stripe entitlement webhook tests in staging", "Jordan Brooks", "Thursday", "medium", False, 260.5),
            ],
            "comments": [
                (1, "Alex Rivera", "Let's highlight this 640ms latency benchmark in the launch keynote deck."),
                (6, "Priya Patel", "Customers love knowing action items are backed by exact transcript citations."),
            ],
            "skill_output": (
                "Executive Brief",
                "### Executive Brief — Q4 AI Copilot Launch\n- **Velocity & Cost Win:** P95 latency dropped from 1.8s to 640ms while cutting GPU spend by 28%.\n- **Enterprise Gate:** SOC2 docs + HubSpot/Salesforce CRM sync locked for GA.\n- **Pricing:** Pro ($18/seat) & Enterprise (unlimited AskFred) verified behind Stripe feature flags.",
            ),
        },
        {
            "title": "Acme Corp Enterprise Renewal & Expansion Call",
            "description": "Quarterly business review with Acme Corp covering 250-seat expansion and SSO onboarding.",
            "meeting_date": _hours_ago(22),
            "duration_seconds": 252,
            "platform": "google_meet",
            "channel": "Sales Calls",
            "host_name": "Elena Vance",
            "is_shared": True,
            "is_starred": True,
            "tags": ["Sales", "Product"],
            "participants": [
                ("Elena Vance", "elena@arcfront.dev", "Account Executive"),
                ("Marcus Chen", "marcus@acmecorp.io", "VP Engineering, Acme"),
                ("Alex Rivera", "alex@arcfront.dev", "VP of Product"),
            ],
            "segments": [
                ("Elena Vance", 0.0, 26.0, "Hi Marcus, great seeing you again! Thanks for carving out time to review Acme Corp's usage over the last quarter and discuss expanding to your customer success org.", False, False, None),
                ("Marcus Chen", 26.5, 58.0, "Thanks Elena. Our engineering and product teams are now logging over 400 recorded calls a week. Having searchable transcripts cut our sprint handoff prep in half.", True, True, "400+ Calls/Week & 50% Faster Handoffs"),
                ("Alex Rivera", 58.5, 92.0, "That's awesome to hear, Marcus. Are there any friction points when onboarding new squads or sharing call clips with stakeholders?", False, False, None),
                ("Marcus Chen", 92.5, 130.0, "Two things: first, we need Okta SAML SSO before expanding from 90 seats to 250 seats. Second, our CS leads want automated weekly digest emails for churn-risk keywords.", True, False, None),
                ("Elena Vance", 130.5, 162.0, "Okta SAML SSO is included in our Enterprise plan, and our solutions team can help configure your identity provider in under an hour.", False, False, None),
                ("Alex Rivera", 162.5, 198.0, "And for churn-risk keyword alerts, our Topic Channels feature already tracks custom keyword trackers across all team meetings—we can enable a Slack digest hook for your CS channel.", False, False, None),
                ("Marcus Chen", 198.5, 228.0, "Perfect. If you send over the 250-seat annual renewal order form with a 15 percent multi-year volume discount, I can route it through procurement this week.", True, True, "250-Seat Renewal Commitment"),
                ("Elena Vance", 228.5, 252.0, "I'll send the updated order form and SAML setup guide by end of day today. Really appreciate the partnership, Marcus!", False, False, None),
            ],
            "summary": {
                "overview": "Acme Corp reported strong adoption (400+ weekly recorded calls and 50% faster sprint handoffs) and committed to expanding from 90 to 250 seats pending Okta SAML SSO and churn-risk Slack alerts.",
                "keywords": ["Acme Corp", "Renewal", "250 Seats", "Okta SSO", "Topic Channels", "Discount", "Customer Success"],
                "key_topics": [
                    {"title": "Q3 Adoption & ROI Metrics", "start_time": 0.0, "end_time": 58.0, "summary": "Acme logs 400+ meetings weekly with 50% reduction in sprint handoff prep."},
                    {"title": "Enterprise Expansion Requirements", "start_time": 58.5, "end_time": 198.0, "summary": "Scoped Okta SAML SSO and Topic Channels Slack alerts for CS teams."},
                    {"title": "Commercial Terms & Next Steps", "start_time": 198.5, "end_time": 252.0, "summary": "Agreed to send 250-seat multi-year order form with 15% volume discount."},
                ],
                "notes": [
                    {"topic": "Expansion Drivers", "points": ["[01:32] Expanding from 90 to 250 seats across Engineering, Product, and CS.", "[01:32] Requires Okta SAML SSO and weekly churn-risk keyword alerts."]},
                    {"topic": "Commercials", "points": ["[03:18] Multi-year renewal with 15% volume discount requested for procurement."]},
                ],
                "sentiment_score": {"positive": 82, "neutral": 15, "negative": 3},
            },
            "action_items": [
                ("Send 250-seat multi-year order form with 15% volume discount", "Elena Vance", "Today EOD", "high", False, 198.5),
                ("Share Okta SAML SSO configuration guide with Acme IT", "Elena Vance", "Today EOD", "high", True, 130.5),
                ("Enable Topic Channels Slack digest for Acme CS workspace", "Alex Rivera", "Tomorrow", "medium", False, 162.5),
            ],
            "comments": [
                (1, "Elena Vance", "Great quote for our upcoming Q4 enterprise case study."),
            ],
            "skill_output": (
                "BANT Sales Qualification",
                "### BANT Sales Qualification — Acme Corp\n- **Budget:** 250-seat annual multi-year renewal with 15% volume discount.\n- **Authority:** Marcus Chen (VP Engineering) routing through procurement this week.\n- **Need:** Okta SAML SSO + automated churn-risk Slack digests.\n- **Timeline:** Order form sent EOD today; procurement kickoff this week.",
            ),
        },
        {
            "title": "Arcfront Design System & Fireflies UX Review",
            "description": "Design critique covering the Meeting Notepad split-pane layout, transcript search highlights, and dark mode contrast.",
            "meeting_date": _hours_ago(49),
            "duration_seconds": 215,
            "platform": "zoom",
            "channel": "Customer Feedback",
            "host_name": "Alex Rivera",
            "is_shared": False,
            "is_starred": False,
            "tags": ["Design", "Product"],
            "participants": [
                ("Sofia Morales", "sofia@arcfront.dev", "Principal Product Designer"),
                ("Liam O'Connor", "liam@arcfront.dev", "Frontend Architect"),
                ("Alex Rivera", "alex@arcfront.dev", "VP of Product"),
            ],
            "segments": [
                ("Sofia Morales", 0.0, 28.0, "Let's walk through the updated Meeting Notepad specs. The biggest win in user testing was putting AI Summary in the center and interactive AskFred plus Transcript tabs on the right.", False, False, None),
                ("Liam O'Connor", 28.5, 62.0, "From an implementation perspective, keeping the sticky waveform player pinned at the bottom ensures users can scrub audio without losing their scroll position in either pane.", False, False, None),
                ("Alex Rivera", 62.5, 96.0, "How did participants react to the Smart Search & Talktime drawer? Did it feel cramped on 13-inch laptops?", False, False, None),
                ("Sofia Morales", 96.5, 132.0, "Making the left smart-panel collapsible via the 44px icon rail solved that completely. Users collapse it while reading deep transcripts and pop it back open for speaker WPM and filters.", True, True, "Collapsible Smart Panel Pattern"),
                ("Liam O'Connor", 132.5, 170.0, "Also for light and dark mode, I standardized surface tokens on crisp #FFFFFF and #F4F3FF lavender tints with our signature #6938EF violet accent so highlighted matches stay AA contrast compliant.", False, False, None),
                ("Sofia Morales", 170.5, 215.0, "Perfect. I'll finalize the Figma component tokens and share the interactive prototype link in Slack before tomorrow's frontend kickoff.", False, False, None),
            ],
            "summary": {
                "overview": "Reviewed the Fireflies-inspired Meeting Notepad UI. Confirmed the 3-pane Smart Search / Summary / AskFred-Transcript split, sticky bottom audio bar, collapsible icon rail, and #6938EF lavender-accented token system.",
                "keywords": ["Notepad UI", "Split View", "AskFred", "Dark Mode", "Waveform Player", "Figma", "Contrast"],
                "key_topics": [
                    {"title": "Split-Pane Notepad Architecture", "start_time": 0.0, "end_time": 62.0, "summary": "Validated center summary / right transcript tabs with sticky bottom audio scrubber."},
                    {"title": "Smart Panel Icon Rail & Contrast", "start_time": 62.5, "end_time": 215.0, "summary": "Approved collapsible Smart Search rail and #6938EF lavender palette tokens."},
                ],
                "notes": [
                    {"topic": "UX Decisions", "points": ["[00:28] Sticky bottom waveform player preserves reading context.", "[01:36] Collapsible Smart Search rail prevents crowding on 13-inch screens."]},
                ],
                "sentiment_score": {"positive": 80, "neutral": 18, "negative": 2},
            },
            "action_items": [
                ("Publish finalized Figma tokens and contrast sheet", "Sofia Morales", "Tomorrow", "medium", True, 170.5),
                ("Implement synchronized transcript auto-scroll with bottom audio bar", "Liam O'Connor", "Friday", "high", False, 28.5),
            ],
            "comments": [],
            "skill_output": None,
        },
        {
            "title": "Enterprise Security & SOC2 Type II Audit Readiness",
            "description": "Infrastructure review of encryption at rest, key rotation, and access audit logs ahead of external audit.",
            "meeting_date": _hours_ago(92),
            "duration_seconds": 210,
            "platform": "google_meet",
            "channel": "Product & Engineering",
            "host_name": "Devon Brooks",
            "is_shared": True,
            "is_starred": False,
            "tags": ["Security", "Engineering"],
            "participants": [
                ("Devon Brooks", "devon@arcfront.dev", "Head of Security"),
                ("Jordan Brooks", "jordan@arcfront.dev", "Engineering Lead"),
                ("Maya Lin", "maya@arcfront.dev", "Staff ML Engineer"),
            ],
            "segments": [
                ("Devon Brooks", 0.0, 35.0, "Our SOC2 Type II observation window starts on the first of next month. Let's verify every control around transcript storage, encryption keys, and vendor sub-processors.", False, False, None),
                ("Jordan Brooks", 35.5, 72.0, "All SQLite/Postgres volumes and audio object buckets use AES-256 encryption at rest with automated 90-day KMS key rotation enabled across production.", False, False, None),
                ("Maya Lin", 72.5, 112.0, "For LLM inference calls, we signed zero-data-retention agreements so customer transcripts are never stored or used for foundation model training.", True, True, "Zero-Data-Retention LLM Guarantee"),
                ("Devon Brooks", 112.5, 148.0, "One gap flagged in our dry run: admin impersonation and meeting export events need immutable timestamps in the centralized audit log.", False, False, None),
                ("Jordan Brooks", 148.5, 182.0, "Easy fix. I'll add structured audit middleware to the export and delete endpoints this sprint and wire alerts into our SIEM.", False, False, None),
                ("Devon Brooks", 182.5, 210.0, "Great, once that PR lands we're 100% green for the external auditors.", False, False, None),
            ],
            "summary": {
                "overview": "Completed pre-audit verification for SOC2 Type II. Confirmed AES-256 encryption with 90-day KMS rotation and zero-data-retention LLM inference agreements. Identified one remaining task to emit immutable audit events on meeting exports and deletions.",
                "keywords": ["SOC2", "AES-256", "KMS Rotation", "Zero Retention", "Audit Logs", "SIEM"],
                "key_topics": [
                    {"title": "Encryption & LLM Privacy Controls", "start_time": 0.0, "end_time": 112.0, "summary": "Verified AES-256 at rest and zero-data-retention LLM contracts."},
                    {"title": "Export Audit Logging Gap", "start_time": 112.5, "end_time": 210.0, "summary": "Scoped audit middleware for export and delete endpoints."},
                ],
                "notes": [
                    {"topic": "Compliance Checklist", "points": ["[00:35] 90-day KMS key rotation active.", "[01:12] Zero-data-retention signed for AI providers.", "[01:52] Need immutable audit trail on transcript exports."]},
                ],
                "sentiment_score": {"positive": 68, "neutral": 28, "negative": 4},
            },
            "action_items": [
                ("Add immutable audit log events to export and delete API endpoints", "Jordan Brooks", "This Friday", "high", False, 148.5),
                ("Upload signed LLM zero-data-retention addendum to Vanta", "Devon Brooks", "Monday", "medium", True, 72.5),
            ],
            "comments": [],
            "skill_output": None,
        },
        {
            "title": "Backend Architecture Sync: FastAPI & SQLite Scaling",
            "description": "Deep-dive on API contracts, transcript parsing pipelines (.vtt/.txt/.json), and indexed search performance.",
            "meeting_date": _hours_ago(140),
            "duration_seconds": 195,
            "platform": "teams",
            "channel": "Product & Engineering",
            "host_name": "Alex Rivera",
            "is_shared": False,
            "is_starred": False,
            "tags": ["Engineering"],
            "participants": [
                ("Jordan Brooks", "jordan@arcfront.dev", "Engineering Lead"),
                ("Liam O'Connor", "liam@arcfront.dev", "Frontend Architect"),
                ("Maya Lin", "maya@arcfront.dev", "Staff ML Engineer"),
            ],
            "segments": [
                ("Jordan Brooks", 0.0, 32.0, "Let's finalize the FastAPI schema and SQLite tables for the meetings workspace so frontend and backend stay cleanly decoupled.", False, False, None),
                ("Liam O'Connor", 32.5, 68.0, "On the Next.js side, we need a lightweight list endpoint returning participant avatars, channel chips, and action-item counts without loading full transcript blobs.", False, False, None),
                ("Jordan Brooks", 68.5, 106.0, "Agreed. `/api/meetings` returns compact summaries and counts, while `/api/meetings/{id}` hydrates full segments, comments, chapters, and action items in a single query.", False, False, None),
                ("Maya Lin", 106.5, 148.0, "For uploaded files, our parser supports WebVTT, SRT, structured JSON, and raw `Speaker: text` lines, automatically estimating timestamps when missing.", True, False, None),
                ("Liam O'Connor", 148.5, 195.0, "Clean contract. Let's also expose a `/api/meetings/search` endpoint for instant Ctrl+K global search across meeting titles, summaries, and spoken quotes.", False, False, None),
            ],
            "summary": {
                "overview": "Aligned on FastAPI + SQLite API contracts, separating lightweight library list payloads from full meeting detail hydration, multi-format transcript ingestion (.vtt/.srt/.json/.txt), and Ctrl+K global search.",
                "keywords": ["FastAPI", "SQLite", "API Design", "WebVTT", "Global Search", "Next.js"],
                "key_topics": [
                    {"title": "REST API Payload Separation", "start_time": 0.0, "end_time": 106.0, "summary": "Defined compact list endpoint vs full Notepad detail endpoint."},
                    {"title": "Multi-Format Ingestion & Search", "start_time": 106.5, "end_time": 195.0, "summary": "Confirmed VTT/SRT/JSON/TXT parser and Ctrl+K global transcript search."},
                ],
                "notes": [
                    {"topic": "Architecture", "points": ["[01:08] SQLite WAL mode + foreign key cascades enabled.", "[02:28] Global Ctrl+K search across quotes and summaries."]},
                ],
                "sentiment_score": {"positive": 74, "neutral": 24, "negative": 2},
            },
            "action_items": [
                ("Implement multi-format transcript parser unit tests", "Maya Lin", "Wednesday", "medium", True, 106.5),
                ("Wire Ctrl+K global search modal in Next.js top navbar", "Liam O'Connor", "Thursday", "medium", False, 148.5),
            ],
            "comments": [],
            "skill_output": None,
        },
        {
            "title": "Weekly Leadership Standup & Q4 Hiring Pipeline",
            "description": "Executive weekly check-in covering engineering hiring funnel, burn rate, and customer NPS trends.",
            "meeting_date": _hours_ago(210),
            "duration_seconds": 175,
            "platform": "zoom",
            "channel": "Leadership & Hiring",
            "host_name": "Alex Rivera",
            "is_shared": True,
            "is_starred": False,
            "tags": ["Leadership", "Product"],
            "participants": [
                ("Alex Rivera", "alex@arcfront.dev", "VP of Product"),
                ("Elena Vance", "elena@arcfront.dev", "Account Executive"),
                ("Devon Brooks", "devon@arcfront.dev", "Head of Security"),
            ],
            "segments": [
                ("Alex Rivera", 0.0, 38.0, "Quick round-robin on this week's priorities. Product NPS climbed to 64 this month, driven mostly by faster transcript loading and AskFred accuracy.", False, False, None),
                ("Elena Vance", 38.5, 82.0, "Pipeline is up 22 percent quarter-over-quarter. Three mid-market prospects are waiting on our HubSpot native sync demo next week.", False, False, None),
                ("Devon Brooks", 82.5, 128.0, "We have two senior fullstack candidates entering final architecture rounds on Thursday. Both showed strong TypeScript and Python systems depth.", False, False, None),
                ("Alex Rivera", 128.5, 175.0, "Fantastic momentum across the board. Let's keep our hiring bar high and focus on shipping a rock-solid Q4 release.", False, False, None),
            ],
            "summary": {
                "overview": "Leadership reviewed strong monthly metrics: product NPS reached 64, sales pipeline grew 22% QoQ, and two senior fullstack candidates advanced to final interviews.",
                "keywords": ["NPS", "Pipeline", "Hiring", "Fullstack", "Q4 Release"],
                "key_topics": [
                    {"title": "NPS & Sales Pipeline Update", "start_time": 0.0, "end_time": 82.0, "summary": "NPS hit 64 and sales pipeline increased 22% QoQ."},
                    {"title": "Engineering Hiring Pipeline", "start_time": 82.5, "end_time": 175.0, "summary": "Two senior fullstack candidates scheduled for Thursday final rounds."},
                ],
                "notes": [
                    {"topic": "Metrics", "points": ["[00:00] NPS climbed to 64.", "[00:38] Pipeline grew 22% QoQ."]},
                ],
                "sentiment_score": {"positive": 84, "neutral": 14, "negative": 2},
            },
            "action_items": [
                ("Schedule HubSpot sync demo for three mid-market prospects", "Elena Vance", "Next Monday", "medium", False, 38.5),
                ("Finalize Thursday final-round architecture rubric", "Devon Brooks", "Wednesday", "low", True, 82.5),
            ],
            "comments": [],
            "skill_output": None,
        },
    ]

    SPEAKER_WPM = {
        "Alex Rivera": 148,
        "Maya Lin": 162,
        "Jordan Brooks": 139,
        "Priya Patel": 156,
        "Elena Vance": 152,
        "Marcus Chen": 144,
        "Sofia Morales": 158,
        "Liam O'Connor": 146,
        "Devon Brooks": 136,
    }

    for item in meetings_payload:
        # Re-time segments cleanly according to each speaker's natural speaking cadence (136–162 WPM)
        timed_segments: list[tuple[str, float, float, str, bool, bool, str | None]] = []
        cursor = 0.0
        for spk, _orig_start, _orig_end, text, is_hl, is_sb, sb_title in item["segments"]:
            wpm = SPEAKER_WPM.get(spk, 145)
            words = max(5, len(text.split()))
            dur = round(max(4.0, (words / wpm) * 60.0), 1)
            start_t = round(cursor, 1)
            end_t = round(cursor + dur, 1)
            timed_segments.append((spk, start_t, end_t, text, is_hl, is_sb, sb_title))
            cursor = end_t + 0.5

        segments_raw = timed_segments
        speaker_talk: dict[str, int] = {}
        for spk, start, end, *_ in segments_raw:
            speaker_talk[spk] = speaker_talk.get(spk, 0) + max(1, int(round(end - start)))

        total_meeting_dur = max(60, int(round(cursor)))

        ch = channel_map.get(item["channel"])
        meeting = Meeting(
            title=item["title"],
            description=item["description"],
            meeting_date=item["meeting_date"],
            duration_seconds=total_meeting_dur,
            platform=item["platform"],
            status="completed",
            host_name=item["host_name"],
            is_shared=item["is_shared"],
            is_starred=item["is_starred"],
            channel_id=ch.id if ch else None,
        )
        meeting.tags = [tag_map[t] for t in item["tags"] if t in tag_map]
        db.add(meeting)
        db.flush()

        for idx, (name, email, role) in enumerate(item["participants"]):
            db.add(
                Participant(
                    meeting_id=meeting.id,
                    name=name,
                    email=email,
                    role=role,
                    avatar_color=pick_speaker_color(idx),
                    talk_time_seconds=speaker_talk.get(name, 30),
                )
            )

        segment_objs: list[TranscriptSegment] = []
        for idx, (speaker, start, end, text, is_hl, is_sb, sb_title) in enumerate(segments_raw):
            seg = TranscriptSegment(
                meeting_id=meeting.id,
                speaker_name=speaker,
                start_time=start,
                end_time=end,
                text=text,
                is_highlighted=is_hl,
                is_soundbite=is_sb,
                soundbite_title=sb_title,
                sequence_order=idx,
            )
            db.add(seg)
            segment_objs.append(seg)
        db.flush()

        s_data = item["summary"]
        db.add(
            Summary(
                meeting_id=meeting.id,
                overview=s_data["overview"],
                key_topics=s_data["key_topics"],
                keywords=s_data["keywords"],
                notes=s_data["notes"],
                sentiment_score=s_data["sentiment_score"],
                template_name="General Summary",
                generated_by="fireflies-ai",
            )
        )

        for text, assignee, due, priority, completed, ts_ref in item["action_items"]:
            db.add(
                ActionItem(
                    meeting_id=meeting.id,
                    text=text,
                    assignee=assignee,
                    due_date=due,
                    priority=priority,
                    is_completed=completed,
                    timestamp_ref=ts_ref,
                )
            )

        for seg_idx, author, content in item["comments"]:
            if 0 <= seg_idx < len(segment_objs):
                db.add(
                    SegmentComment(
                        segment_id=segment_objs[seg_idx].id,
                        meeting_id=meeting.id,
                        author_name=author,
                        content=content,
                    )
                )

        if item.get("skill_output"):
            sk_name, sk_content = item["skill_output"]
            sk = skill_map.get(sk_name)
            if sk:
                db.add(
                    SkillOutput(
                        meeting_id=meeting.id,
                        skill_id=sk.id,
                        skill_name=sk.name,
                        content=sk_content,
                    )
                )

    # Seed sample Playlists from existing soundbites
    soundbite_segs = db.scalars(
        select(TranscriptSegment).where(TranscriptSegment.is_soundbite.is_(True))
    ).all()
    if soundbite_segs:
        pl1 = Playlist(
            name="Customer Praise & ROI Clips",
            description="Key enterprise buyer quotes and renewal highlights.",
            access_level="Teammates & Anyone with Link",
            created_by="Alex Rivera",
            segments=[s for s in soundbite_segs if "400+" in (s.soundbite_title or "") or "250-Seat" in (s.soundbite_title or "")][:3],
        )
        pl2 = Playlist(
            name="Engineering Architecture Highlights",
            description="Latency benchmarks, LLM guardrails, and SOC2 wins.",
            access_level="Teammates only",
            created_by="Maya Lin",
            segments=[s for s in soundbite_segs if "Latency" in (s.soundbite_title or "") or "Guardrails" in (s.soundbite_title or "") or "Zero-Data" in (s.soundbite_title or "")][:4],
        )
        db.add_all([pl1, pl2])

    db.commit()
