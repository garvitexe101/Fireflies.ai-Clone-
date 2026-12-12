# Meeting Notes & Transcription Platform (Fireflies.ai Clone)

A full-stack replica of **Fireflies.ai** built with **Next.js 15 (TypeScript)**, **FastAPI (Python)**, and **SQLite (SQLAlchemy 2.0)**. Recreates Fireflies's public marketing experience, demo authentication & role-based onboarding flow, Home Dashboard, `# Channels` Meetings Library, 4-part Meeting Notepad (Smart Search Rail, AI Super Summary & AI Skills, Interactive Transcript & AskFred, Synced Waveform Media Player), Soundbite Playlists, Conversation Intelligence Analytics, and Dark/Light theme.

**Live Demo:** [https://fireflies-ai-clone-five.vercel.app](https://fireflies-ai-clone-five.vercel.app)  
**GitHub Repository:** [https://github.com/garvitexe101/Fireflies.ai-Clone-](https://github.com/garvitexe101/Fireflies.ai-Clone-)  
**Demo Workspace Credentials:** `alex@arcfront.dev` / `fireflies123` (or click **Continue with Demo Workspace** on `/login`).

---

## Project Directory Structure

```text
.
├── vercel.json                       # Vercel Services routing (Next.js frontend + FastAPI backend)
├── backend/
│   ├── app/
│   │   ├── config.py                 # Typed environment settings (DB, Auth secret, LLM keys)
│   │   ├── database.py               # SQLAlchemy engine, WAL pragmas & Vercel /tmp fallback
│   │   ├── models.py                 # ORM models (Users, Meetings, Segments, Summaries, Playlists)
│   │   ├── schemas.py                # Pydantic v2 request/response contracts
│   │   ├── main.py                   # FastAPI entrypoint, CORS, lifespan & DB bootstrap middleware
│   │   ├── routers/
│   │   │   ├── auth.py               # Login, register, onboarding, preferences & logout
│   │   │   ├── meetings.py           # Meetings CRUD, upload parsing, search, export & skills
│   │   │   ├── segments.py           # Transcript segment edits, speaker rename & comments
│   │   │   ├── action_items.py       # Per-meeting action item CRUD
│   │   │   ├── tags.py               # Workspace tags router
│   │   │   └── workspace.py          # Channels, trackers, skills, tasks, analytics, AskFred & LLM config
│   │   └── services/
│   │       ├── auth_service.py       # PBKDF2 hashing & HMAC-SHA256 Edge-compatible JWT tokens
│   │       ├── transcript_parser.py  # Plain-text, VTT, SRT & JSON speaker transcript parser
│   │       ├── meeting_service.py    # Transactional meeting ingestion & cascade queries
│   │       ├── ai_analyzer.py        # Gemini/Groq/OpenRouter LLM dispatcher + grounded NLP fallback
│   │       └── seed_data.py          # Realistic initial meetings, channels, skills & playlists
│   └── tests/
│       └── test_api.py               # End-to-end FastAPI + SQLite API integration test suite
└── frontend/
    └── src/
        ├── middleware.ts             # Next.js Middleware (Node.js runtime) auth & onboarding guard (Web Crypto HMAC)
        ├── lib/                      # Typed API client (api.ts) & formatting helpers (format.ts)
        ├── types/                    # Shared TypeScript interfaces matching backend Pydantic schemas
        ├── app/                      # Next.js App Router pages (/, /login, /onboarding, /home, /meetings, /soundbites, /askfred, /ai-apps, /analytics, /tasks, /status, /integrations, /settings, /team, /topics)
        └── components/               # Feature-grouped UI (landing, auth, home, layout, meetings, notepad, modals, settings, providers)
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Lucide Icons |
| **Auth Middleware** | Next.js Middleware (`runtime: "nodejs"`, `Web Crypto HMAC-SHA256`) + HTTPOnly session cookie |
| **Backend** | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0, `httpx` |
| **Database** | SQLite with WAL mode & foreign-key enforcement (`PRAGMA foreign_keys=ON`) |
| **AI & LLM Engine** | Multi-provider LLM dispatcher (Google Gemini `gemini-3.5-flash-lite`, Groq Llama 3.3 70B, OpenRouter `:free`, OpenAI) + deterministic offline NLP fallback |
| **Deployment** | Vercel Services (`vercel.json` routing Next.js `frontend/` + FastAPI `backend/`) |

---

## Architecture Overview

```mermaid
flowchart LR
  Browser["Browser (React UI)"] -->|"Page Routes"| Middleware["Next.js Middleware\n(Verify HMAC-SHA256 Cookie)"]
  Middleware -->|"Authorized"| Frontend["Next.js 15 App Router"]
  Middleware -->|"Unauthenticated / Un-onboarded"| AuthGate["/login or /onboarding"]
  Frontend -->|"/api/* (Same-Origin Rewrite)"| API["FastAPI Backend (/api)"]
  API -->|"Auth / CRUD / Analytics"| Services["Services Layer\n(auth, meeting, parser, seed)"]
  Services -->|"SQLAlchemy 2.0 ORM"| DB[("SQLite DB")]
  API -->|"Summaries, Skills, AskFred"| Analyzer["AI Analyzer Dispatcher\n(_complete_with_llm)"]
  Analyzer -->|"Live Key"| CloudLLM["Gemini / Groq / OpenRouter"]
  Analyzer -->|"Zero-Config Fallback"| LocalNLP["Grounded Regex + Citation Engine"]
```

### Key Architectural Decisions
- **Same-Origin `/api/*` Routing**: Next.js rewrites (`next.config.ts` locally, `vercel.json` Services rewrites in production) proxy browser API calls cleanly on the same domain so HTTPOnly `ff_session` cookies share effortlessly between Next.js Middleware and FastAPI without CORS cookie issues.
- **Role-Based Onboarding Gate**: Newly registered users start with `onboarding_completed = false`, embedded directly inside the signed JWT payload (`"onboarded": false`). Next.js Middleware redirects them to `/onboarding` until they choose their role, tools, and language.
- **Modular Transcript Parsing & Multi-Format Export**: Supports uploading `.txt`, `.vtt`, `.srt`, and `.json` files alongside raw pasted speaker text cleanly parsed by `transcript_parser.py`, plus client/server exporting to `.md`, `.txt`, `.json`, `.srt`, `.csv`, and printable PDF.
- **Unified LLM Dispatcher + Deterministic Fallback**: If a Gemini (`AQ.` / `AIza`), Groq, or OpenRouter API key is provided, summaries, skills, and AskFred Q&A use live LLM inference with strict timestamp normalization (`_to_seconds`). When no API key is set, the built-in grounded NLP engine powers every AI route seamlessly.

---

## Database Schema (SQLite)

1. **`users`**: Workspace profile, hashed PBKDF2-HMAC-SHA256 credentials, `role`, `job_title`, `onboarding_completed`, `tools_used` (JSON), `meeting_language`, `auto_join_rule`, `recap_recipients`, `custom_vocabulary` (JSON), `notetaker_name`, `api_key`.
2. **`channels`**: Shared/private `# Channels` (`id`, `name`, `description`, `is_private`, `color`).
3. **`meetings`**: Meeting metadata (`id`, `title`, `description`, `meeting_date`, `duration_seconds`, `platform`, `status`, `host_name`, `is_shared`, `is_starred`, `channel_id` FK -> `channels`).
4. **`participants`**: Per-meeting speakers (`id`, `meeting_id` FK, `name`, `email`, `role`, `avatar_color`, `talk_time_seconds`).
5. **`transcript_segments`**: Ordered utterance rows (`id`, `meeting_id` FK, `speaker_name`, `start_time`, `end_time`, `text`, `is_highlighted`, `is_soundbite`, `soundbite_title`, `sequence_order`).
6. **`summaries`**: 1:1 with `meetings` (`overview`, `key_topics` JSON chapters, `keywords` JSON, `notes` JSON, `sentiment_score` JSON, `template_name`, `user_rating`, `generated_by`).
7. **`action_items`**: Tasks linked to `meetings` (`text`, `assignee`, `due_date`, `priority`, `is_completed`, `timestamp_ref`).
8. **`segment_comments`**: Threaded comments linked to `transcript_segments` and `meetings`.
9. **`tags` & `meeting_tags`**: Many-to-many topic tags for filtering.
10. **`topic_trackers`**: Keyword rules scanned across meetings for Smart Search and Analytics.
11. **`ai_skills` & `skill_outputs`**: Reusable prompt templates (`AI Apps`) and persisted outputs per meeting.
12. **`playlists` & `playlist_segments`**: Curated highlight reels linked many-to-many to soundbite `transcript_segments`.

---

## API Overview

| Group | Endpoints | Purpose |
| --- | --- | --- |
| **Auth & Onboarding** | `POST /api/auth/login`, `/register`, `/oauth-demo`, `/onboarding`, `/logout`; `GET /api/auth/me`; `PATCH /api/auth/preferences` | Cookie-backed sessions, role onboarding, user settings & Custom Vocabulary |
| **Meetings CRUD & Search** | `GET / POST /api/meetings`; `GET / PATCH / DELETE /api/meetings/{id}`; `GET /api/meetings/search`; `GET /api/meetings/{id}/export` | Filtering, sorting, transcript ingestion, metadata edits, multi-format export |
| **Transcripts & Comments** | `POST /api/meetings/{id}/segments`; `PATCH /api/segments/{id}`; `POST /api/meetings/{id}/speakers/rename`; `POST / DELETE /api/segments/{id}/comments` | Inline transcript edits, Find & Replace, speaker renaming, soundbite clipping, comments |
| **Action Items & AI** | `POST/PATCH/DELETE` on action items; `PATCH/POST /api/meetings/{id}/summary*`; `POST /api/meetings/{id}/ask`; `POST /api/ask`; `GET/POST /api/llm/*` | Task management, AI Super Summary regeneration, AskFred Q&A, live LLM configuration |
| **Workspace Resources** | `/api/channels`, `/api/tags`, `/api/topic-trackers`, `/api/skills`, `/api/playlists`, `/api/analytics`, `/api/tasks`, `/api/health` | Channels, Topic Trackers, AI Apps, Soundbite Playlists, WPM/talk-time analytics |

---

## Assignment Coverage & Assumptions

### Implemented Core & Bonus Workflows
- **Core Workflows**: Meetings dashboard (search/filter/sort/bulk channel move/row `⋯` menu/Meeting Info), interactive Notepad (`Smart Search`, synced audio scrubber & clickable timestamps, inline transcript edits, Find & Replace), AI Super Summary (`Concise | Detailed` toggle, template regeneration, editable overview, Action Items CRUD), onboarding role wizard, notifications/toasts, and expanded Personal/Team Settings.
- **Bonus Features**: Threaded comments, highlighted bookmarks, Soundbite Playlists (`/soundbites`), `.md`/`.txt`/`.pdf`/`.json`/`.srt`/`.csv` exports, `Ctrl+K` global cross-meeting search, Channels & Topic Tracker filtering, AskFred AI Chat (`Ctrl+J`, per-meeting + global + AI Skills), Conversation Analytics, and Light/Dark Mode.

### Mocked / "Coming Soon" Sections
- **Live Bot Joining & Real-Time STT**: Dispatch modal (`/status` and navbar `Bot`) and Voice Agent call filters are clearly tagged `"Coming Soon"`.
- **Media File Transcription & Video Stage**: Uploading `.mp3`/`.wav`/`.mp4` generates a simulated timestamped transcript (real `.txt`/`.vtt`/`.srt`/`.json` transcript files parse verbatim).
- **External OAuth Connectors & Team Collaboration**: CRM/Conferencing OAuth integrations (`/integrations`, Notepad `Push to Apps`), email recap sending, and multi-user team invites (`/team`) operate as interactive UI placeholders.

### Assumptions Made
- SQLite runs locally with `WAL` mode and automatically uses writable `/tmp/fireflies_clone.db` in Vercel Serverless mode (unless `POSTGRES_URL` / `DATABASE_URL` is configured). Ephemeral serverless containers re-seed cleanly on cold starts.
- Seed data (`seed_data.py`) provisions `alex@arcfront.dev` (`fireflies123`), 6 multi-speaker meetings with natural 136–162 WPM timing, 4 channels, 4 topic trackers, 6 AI skills, and 2 curated playlists on first startup.

---

## Local Setup

### 1. Backend (FastAPI)
```bash
cd backend
python -m pip install -r requirements.txt
cp .env.example .env
# Optional: Add GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY in backend/.env
python -m uvicorn app.main:app --reload --port 8000
```
Run backend tests:
```bash
cd backend
python -m pytest -v
```

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 3. Deploy to Vercel
This repository includes a root [vercel.json](vercel.json) defining Vercel Services (`frontend/` + FastAPI `backend/`):
```bash
vercel deploy --prod
```
Configure `AUTH_SECRET` (matching across project settings) and optional `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` as encrypted Vercel environment variables.
