"""AI summary, chapter/topic extraction, action item detection, AI Skills runner, and AskFred Q&A."""

from __future__ import annotations

import json
import os
import re
from collections import Counter
from pathlib import Path
from typing import Any

import httpx

from app.config import Settings, get_settings
from app.services.transcript_parser import ParsedSegment

BACKEND_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"

LLM_CATALOG: dict[str, dict[str, str]] = {
    "gemini": {
        "label": "Google Gemini (Free Tier)",
        "default_model": "gemini-3.5-flash-lite",
        "signup_url": "https://aistudio.google.com/apikey",
        "free_tier_note": "Free API key via Google AI Studio — no credit card needed.",
        "key_attr": "gemini_api_key",
        "model_attr": "gemini_model",
        "env_key": "GEMINI_API_KEY",
        "env_model": "GEMINI_MODEL",
    },
    "groq": {
        "label": "Groq Llama 3.3 70B (Free Tier)",
        "default_model": "llama-3.3-70b-versatile",
        "signup_url": "https://console.groq.com/keys",
        "free_tier_note": "Ultra-fast inference free tier via Groq Cloud.",
        "key_attr": "groq_api_key",
        "model_attr": "groq_model",
        "env_key": "GROQ_API_KEY",
        "env_model": "GROQ_MODEL",
    },
    "openrouter": {
        "label": "OpenRouter Community (:free models)",
        "default_model": "meta-llama/llama-3.3-70b-instruct:free",
        "signup_url": "https://openrouter.ai/keys",
        "free_tier_note": "Free community quota on :free open-weights models.",
        "key_attr": "openrouter_api_key",
        "model_attr": "openrouter_model",
        "env_key": "OPENROUTER_API_KEY",
        "env_model": "OPENROUTER_MODEL",
    },
    "openai": {
        "label": "OpenAI GPT-4o Mini",
        "default_model": "gpt-4o-mini",
        "signup_url": "https://platform.openai.com/api-keys",
        "free_tier_note": "Pay-as-you-go or starter credits.",
        "key_attr": "openai_api_key",
        "model_attr": "openai_model",
        "env_key": "OPENAI_API_KEY",
        "env_model": "OPENAI_MODEL",
    },
}

PROVIDER_PRIORITY = ("gemini", "groq", "openrouter", "openai")

STOP_WORDS = {
    "the", "and", "that", "this", "with", "for", "are", "was", "were", "have",
    "has", "had", "from", "they", "them", "their", "what", "when", "where",
    "which", "will", "would", "could", "should", "about", "into", "your", "you",
    "our", "we", "can", "just", "like", "also", "more", "some", "very", "here",
    "there", "then", "than", "been", "being", "make", "sure", "want", "need",
    "know", "think", "going", "really", "actually", "right", "okay", "yeah",
    "yes", "well", "good", "great", "let", "lets", "next", "back", "one", "two",
    "all", "not", "but", "out", "use", "get", "got", "how", "who", "why", "its",
}

ACTION_PATTERNS = [
    re.compile(r"\b(?:i'll|i will|we'll|we will|we need to|need to|let's|action item|follow up|make sure to|going to|can you|please)\b", re.I),
]

POSITIVE_WORDS = {"great", "good", "excellent", "excited", "happy", "love", "awesome", "clean", "ready", "success", "ship", "approved", "agree", "solid", "fast"}
NEGATIVE_WORDS = {"blocker", "issue", "problem", "bug", "delay", "risk", "concerned", "worried", "broken", "fail", "error", "slow", "blocked"}


def format_timestamp(seconds: float) -> str:
    """Format seconds as MM:SS or HH:MM:SS."""
    total = max(0, int(seconds))
    hrs, rem = divmod(total, 3600)
    mins, secs = divmod(rem, 60)
    if hrs > 0:
        return f"{hrs:02d}:{mins:02d}:{secs:02d}"
    return f"{mins:02d}:{secs:02d}"


def _extract_keywords(segments: list[ParsedSegment], limit: int = 8) -> list[str]:
    counts: Counter[str] = Counter()
    for seg in segments:
        words = re.findall(r"[A-Za-z][A-Za-z0-9-]{2,}", seg.text.lower())
        for word in words:
            if word not in STOP_WORDS:
                counts[word] += 1
    return [word.title() for word, _ in counts.most_common(limit)]


def _extract_action_items(segments: list[ParsedSegment]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    seen_texts: set[str] = set()
    for seg in segments:
        sentences = re.split(r"(?<=[.!?])\s+", seg.text.strip())
        for sentence in sentences:
            cleaned = sentence.strip()
            if len(cleaned) < 12:
                continue
            if any(p.search(cleaned) for p in ACTION_PATTERNS):
                normalized = cleaned.lower()
                if normalized in seen_texts:
                    continue
                seen_texts.add(normalized)
                priority = "high" if any(k in normalized for k in ("urgent", "asap", "blocker", "today", "friday", "critical")) else "medium"
                items.append(
                    {
                        "text": cleaned,
                        "assignee": seg.speaker_name,
                        "priority": priority,
                        "due_date": None,
                        "timestamp_ref": seg.start_time,
                    }
                )
            if len(items) >= 6:
                return items
    return items


def _build_chapters(segments: list[ParsedSegment]) -> list[dict[str, Any]]:
    if not segments:
        return []
    chunk_size = max(1, (len(segments) + 2) // 3)
    chapters: list[dict[str, Any]] = []
    for idx in range(0, len(segments), chunk_size):
        chunk = segments[idx : idx + chunk_size]
        top_words = _extract_keywords(chunk, limit=2)
        title_topic = " & ".join(top_words) if top_words else f"Part {len(chapters) + 1}"
        chapters.append(
            {
                "title": f"{title_topic} Discussion",
                "start_time": chunk[0].start_time,
                "end_time": chunk[-1].end_time,
                "summary": chunk[0].text[:180] + ("..." if len(chunk[0].text) > 180 else ""),
            }
        )
    return chapters


def _compute_sentiment(segments: list[ParsedSegment]) -> dict[str, int]:
    pos = 0
    neg = 0
    for seg in segments:
        tokens = set(re.findall(r"[a-z]+", seg.text.lower()))
        pos += len(tokens & POSITIVE_WORDS)
        neg += len(tokens & NEGATIVE_WORDS)
    total = pos + neg
    if total == 0:
        return {"positive": 64, "neutral": 32, "negative": 4}
    pos_pct = min(85, max(35, int((pos / (total + 2)) * 100)))
    neg_pct = min(30, max(3, int((neg / (total + 2)) * 100)))
    neutral_pct = max(5, 100 - pos_pct - neg_pct)
    return {"positive": pos_pct, "neutral": neutral_pct, "negative": neg_pct}


def generate_summary_locally(
    title: str, segments: list[ParsedSegment], template_name: str = "General Summary"
) -> dict[str, Any]:
    """Build Fireflies Super Summary tailored to template_name."""
    if not segments:
        return {
            "overview": f"Meeting '{title}' has been recorded. Add transcript segments to generate detailed AI notes.",
            "key_topics": [],
            "keywords": [],
            "notes": [],
            "sentiment_score": {"positive": 65, "neutral": 30, "negative": 5},
            "action_items": [],
            "template_name": template_name,
            "generated_by": "fireflies-ai",
        }

    speakers = list(dict.fromkeys(seg.speaker_name for seg in segments))
    keywords = _extract_keywords(segments, limit=8)
    chapters = _build_chapters(segments)
    action_items = _extract_action_items(segments)
    sentiment = _compute_sentiment(segments)

    lead_points = [seg.text for seg in segments[:2]]
    closing_point = segments[-1].text if len(segments) > 2 else ""

    prefix = ""
    if template_name == "Sales Notes (BANT)":
        prefix = "[BANT Qualification Focus] "
    elif template_name == "Team Standup":
        prefix = "[Standup Recap] "
    elif template_name == "1:1 Coaching":
        prefix = "[1:1 Sync & Coaching] "

    overview = (
        f"{prefix}During \"{title}\", {', '.join(speakers[:4])} discussed {', '.join(keywords[:4]).lower() or 'key project updates'}. "
        f"{lead_points[0]} "
        + (f"The conversation wrapped up with: {closing_point}" if closing_point else "")
    ).strip()

    notes = []
    for ch in chapters:
        ch_segments = [
            s for s in segments if ch["start_time"] <= s.start_time <= ch["end_time"]
        ]
        bullets = [f"[{format_timestamp(s.start_time)}] {s.speaker_name}: {s.text}" for s in ch_segments[:3]]
        notes.append({"topic": ch["title"], "points": bullets})

    return {
        "overview": overview,
        "key_topics": chapters,
        "keywords": keywords,
        "notes": notes,
        "sentiment_score": sentiment,
        "action_items": action_items,
        "template_name": template_name,
        "generated_by": "fireflies-ai",
    }


def _mask_key(raw: str) -> str | None:
    clean = (raw or "").strip()
    if not clean:
        return None
    if len(clean) <= 10:
        return "••••••••"
    return f"{clean[:4]}••••{clean[-4:]}"


def _parse_json_object(raw: str) -> dict[str, Any]:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def _write_env_updates(updates: dict[str, str]) -> None:
    """Persist runtime LLM settings into gitignored backend/.env when running locally."""
    if os.environ.get("VERCEL"):
        return
    try:
        lines: list[str] = []
        if BACKEND_ENV_PATH.exists():
            lines = BACKEND_ENV_PATH.read_text(encoding="utf-8").splitlines()
        existing_keys: set[str] = set()
        new_lines: list[str] = []
        for line in lines:
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                new_lines.append(line)
                continue
            k = stripped.split("=", 1)[0].strip()
            if k in updates:
                new_lines.append(f"{k}={updates[k]}")
                existing_keys.add(k)
            else:
                new_lines.append(line)
        for k, v in updates.items():
            if k not in existing_keys:
                new_lines.append(f"{k}={v}")
        BACKEND_ENV_PATH.write_text("\n".join(new_lines).rstrip() + "\n", encoding="utf-8")
    except OSError:
        return


def _resolve_active_pair(settings: Settings, override: str | None = None) -> tuple[str, str]:
    pref = (override or settings.preferred_llm_provider or "auto").strip().lower()
    if pref in ("local", "askfred-grounded-ai"):
        return ("local", "fireflies-grounded-ai")
    if pref != "auto" and pref in LLM_CATALOG:
        spec = LLM_CATALOG[pref]
        if getattr(settings, spec["key_attr"], "").strip():
            model = getattr(settings, spec["model_attr"], "").strip() or spec["default_model"]
            return (pref, model)
    for pid in PROVIDER_PRIORITY:
        spec = LLM_CATALOG[pid]
        if getattr(settings, spec["key_attr"], "").strip():
            model = getattr(settings, spec["model_attr"], "").strip() or spec["default_model"]
            return (pid, model)
    return ("local", "fireflies-grounded-ai")


def get_llm_status(test_ok: bool | None = None, test_message: str | None = None) -> dict[str, Any]:
    settings = get_settings()
    active_provider, active_model = _resolve_active_pair(settings)
    configured: list[str] = []
    providers: list[dict[str, Any]] = []

    for pid in PROVIDER_PRIORITY:
        spec = LLM_CATALOG[pid]
        key_val = getattr(settings, spec["key_attr"], "").strip()
        model_val = getattr(settings, spec["model_attr"], "").strip() or spec["default_model"]
        is_cfg = bool(key_val)
        if is_cfg:
            configured.append(pid)
        providers.append(
            {
                "id": pid,
                "label": spec["label"],
                "default_model": spec["default_model"],
                "current_model": model_val,
                "signup_url": spec["signup_url"],
                "free_tier_note": spec["free_tier_note"],
                "is_configured": is_cfg,
                "masked_key": _mask_key(key_val),
            }
        )

    providers.append(
        {
            "id": "local",
            "label": "Built-in Grounded Analyzer (No API Key)",
            "default_model": "fireflies-grounded-ai",
            "current_model": "fireflies-grounded-ai",
            "signup_url": "",
            "free_tier_note": "Zero setup deterministic NLP fallback.",
            "is_configured": True,
            "masked_key": None,
        }
    )

    return {
        "preferred_provider": settings.preferred_llm_provider or "auto",
        "active_provider": active_provider,
        "active_model": active_model,
        "configured_providers": configured,
        "providers": providers,
        "test_ok": test_ok,
        "test_message": test_message,
    }


async def _post_openai_compatible(
    url: str,
    api_key: str,
    model: str,
    system_prompt: str,
    user_prompt: str,
    json_mode: bool = False,
    extra_headers: dict[str, str] | None = None,
) -> tuple[str | None, str | None]:
    headers = {"Authorization": f"Bearer {api_key}", **(extra_headers or {})}
    payload: dict[str, Any] = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(url, headers=headers, json=payload)
            if resp.status_code == 200:
                content = resp.json()["choices"][0]["message"]["content"]
                return (content, None)
            return (None, f"HTTP {resp.status_code}: {resp.text[:180]}")
    except Exception as exc:
        return (None, str(exc)[:180])


async def _post_gemini(
    api_key: str,
    model: str,
    system_prompt: str,
    user_prompt: str,
    json_mode: bool = False,
) -> tuple[str | None, str | None, str]:
    fallbacks = [m for m in ("gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-2.5-flash-lite") if m != model]
    models_to_try = [model] + fallbacks
    last_err: str | None = None
    for candidate_model in models_to_try:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{candidate_model}:generateContent"
        )
        gen_cfg: dict[str, Any] = {"temperature": 0.25}
        if json_mode:
            gen_cfg["responseMimeType"] = "application/json"
        body = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"parts": [{"text": user_prompt}]}],
            "generationConfig": gen_cfg,
        }
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(
                    url,
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json=body,
                )
                if resp.status_code == 200:
                    parts = resp.json()["candidates"][0]["content"]["parts"]
                    text = "".join(
                        p.get("text", "") for p in parts if not p.get("thought")
                    ).strip()
                    if text:
                        return (text, None, candidate_model)
                last_err = f"HTTP {resp.status_code}: {resp.text[:180]}"
        except Exception as exc:
            last_err = str(exc)[:180]
    return (None, last_err, model)


async def _complete_with_llm(
    system_prompt: str,
    user_prompt: str,
    json_mode: bool = False,
    preferred_override: str | None = None,
) -> tuple[str | None, str, str | None]:
    """Dispatch text/JSON completion across configured free or paid LLM providers."""
    settings = get_settings()
    pref = (preferred_override or settings.preferred_llm_provider or "auto").strip().lower()
    if pref in ("local", "askfred-grounded-ai"):
        return (None, "local", None)

    order: list[str]
    if pref != "auto" and pref in LLM_CATALOG:
        order = [pref] + [p for p in PROVIDER_PRIORITY if p != pref]
    else:
        order = list(PROVIDER_PRIORITY)

    last_error: str | None = None
    for pid in order:
        spec = LLM_CATALOG[pid]
        api_key = getattr(settings, spec["key_attr"], "").strip()
        if not api_key:
            continue
        model = getattr(settings, spec["model_attr"], "").strip() or spec["default_model"]

        if pid == "gemini":
            text, err, used_model = await _post_gemini(
                api_key, model, system_prompt, user_prompt, json_mode=json_mode
            )
            if text:
                return (text, f"gemini:{used_model}", None)
            last_error = err
        elif pid == "groq":
            text, err = await _post_openai_compatible(
                "https://api.groq.com/openai/v1/chat/completions",
                api_key,
                model,
                system_prompt,
                user_prompt,
                json_mode=json_mode,
            )
            if text:
                return (text, f"groq:{model}", None)
            last_error = err
        elif pid == "openrouter":
            text, err = await _post_openai_compatible(
                "https://openrouter.ai/api/v1/chat/completions",
                api_key,
                model,
                system_prompt,
                user_prompt,
                json_mode=json_mode,
                extra_headers={"HTTP-Referer": "http://localhost:3000", "X-Title": "Fireflies Clone"},
            )
            if text:
                return (text, f"openrouter:{model}", None)
            last_error = err
        elif pid == "openai":
            text, err = await _post_openai_compatible(
                "https://api.openai.com/v1/chat/completions",
                api_key,
                model,
                system_prompt,
                user_prompt,
                json_mode=json_mode,
            )
            if text:
                return (text, f"openai:{model}", None)
            last_error = err

    return (None, "local", last_error)


async def configure_llm_settings(
    provider: str,
    api_key: str = "",
    model: str | None = None,
    test_connection: bool = True,
) -> dict[str, Any]:
    """Update active LLM provider/key in runtime Settings & backend/.env, optionally testing live."""
    settings = get_settings()
    clean_provider = provider.strip().lower()
    env_updates: dict[str, str] = {"PREFERRED_LLM_PROVIDER": clean_provider}
    setattr(settings, "preferred_llm_provider", clean_provider)

    if clean_provider in LLM_CATALOG:
        spec = LLM_CATALOG[clean_provider]
        clean_key = api_key.strip()
        if clean_key:
            setattr(settings, spec["key_attr"], clean_key)
            os.environ[spec["env_key"]] = clean_key
            env_updates[spec["env_key"]] = clean_key
        if model and model.strip():
            clean_model = model.strip()
            setattr(settings, spec["model_attr"], clean_model)
            os.environ[spec["env_model"]] = clean_model
            env_updates[spec["env_model"]] = clean_model

    os.environ["PREFERRED_LLM_PROVIDER"] = clean_provider
    _write_env_updates(env_updates)

    if not test_connection or clean_provider == "local":
        msg = (
            "Switched to local grounded analyzer (no API key required)."
            if clean_provider == "local"
            else "LLM configuration saved."
        )
        return get_llm_status(test_ok=True, test_message=msg)

    active_pid, active_model = _resolve_active_pair(settings, override=clean_provider)
    if active_pid == "local":
        return get_llm_status(
            test_ok=False,
            test_message="No API key configured yet. Paste a Gemini, Groq, or OpenRouter key first.",
        )

    reply, used_tag, err = await _complete_with_llm(
        "You are a concise health-check responder.",
        "Reply with the single word CONNECTED.",
        json_mode=False,
        preferred_override=active_pid,
    )
    if reply:
        return get_llm_status(
            test_ok=True,
            test_message=f"Connected live to {used_tag} (model responded successfully).",
        )
    return get_llm_status(
        test_ok=False,
        test_message=f"Key saved to .env, but live call to {active_pid} failed: {err or 'Unknown error'}",
    )


def _to_seconds(val: Any) -> float | None:
    """Convert numeric seconds or MM:SS / HH:MM:SS timestamps cleanly to float seconds."""
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return max(0.0, float(val))
    raw = str(val).strip().rstrip("sS")
    if not raw:
        return None
    if ":" in raw:
        parts = raw.split(":")
        try:
            nums = [float(p) for p in parts]
        except ValueError:
            return None
        if len(nums) == 2:
            return max(0.0, nums[0] * 60.0 + nums[1])
        if len(nums) == 3:
            return max(0.0, nums[0] * 3600.0 + nums[1] * 60.0 + nums[2])
        return None
    try:
        return max(0.0, float(raw))
    except ValueError:
        return None


def _normalize_analysis_payload(
    data: dict[str, Any],
    segments: list[ParsedSegment],
    template_name: str,
    provider_tag: str,
) -> dict[str, Any]:
    overview = str(data.get("overview") or "").strip() or f"Summary using {template_name}."
    keywords = [str(k).strip() for k in (data.get("keywords") or []) if str(k).strip()][:8]

    norm_topics: list[dict[str, Any]] = []
    for ch in data.get("key_topics") or []:
        if not isinstance(ch, dict):
            continue
        norm_topics.append(
            {
                "title": str(ch.get("title") or "Topic").strip(),
                "start_time": _to_seconds(ch.get("start_time")) or 0.0,
                "end_time": _to_seconds(ch.get("end_time")) or 0.0,
                "summary": str(ch.get("summary") or "").strip(),
            }
        )

    norm_notes: list[dict[str, Any]] = []
    for sec in data.get("notes") or []:
        if not isinstance(sec, dict):
            continue
        pts = [str(p).strip() for p in (sec.get("points") or []) if str(p).strip()]
        norm_notes.append({"topic": str(sec.get("topic") or "Notes").strip(), "points": pts})

    norm_actions: list[dict[str, Any]] = []
    for item in data.get("action_items") or []:
        if not isinstance(item, dict):
            continue
        txt = str(item.get("text") or "").strip()
        if not txt:
            continue
        prio = str(item.get("priority") or "medium").lower().strip()
        if prio not in ("low", "medium", "high"):
            prio = "medium"
        assignee_raw = item.get("assignee")
        norm_actions.append(
            {
                "text": txt,
                "assignee": str(assignee_raw).strip() if assignee_raw else None,
                "priority": prio,
                "due_date": None,
                "timestamp_ref": _to_seconds(item.get("timestamp_ref")),
            }
        )

    return {
        "overview": overview,
        "key_topics": norm_topics,
        "keywords": keywords,
        "notes": norm_notes,
        "sentiment_score": _compute_sentiment(segments),
        "action_items": norm_actions,
        "template_name": template_name,
        "generated_by": provider_tag,
    }


async def generate_meeting_analysis(
    title: str, segments: list[ParsedSegment], template_name: str = "General Summary"
) -> dict[str, Any]:
    """Use configured free/paid LLM when available, otherwise fall back to grounded AI."""
    if not segments:
        return generate_summary_locally(title, segments, template_name=template_name)

    transcript_text = "\n".join(
        f"[{s.start_time:.1f}s] {s.speaker_name}: {s.text}"
        for s in segments[:80]
    )

    prompt = (
        f"Analyze this meeting transcript using the '{template_name}' template and return ONLY valid JSON with keys: "
        "overview (string), keywords (list of up to 8 short strings), "
        "key_topics (list of {title, start_time: number in seconds, end_time: number in seconds, summary}), "
        "notes (list of {topic, points: list of strings}), "
        "action_items (list of {text, assignee, priority: 'low'|'medium'|'high', timestamp_ref: number in seconds or null}). "
        "IMPORTANT: start_time, end_time, and timestamp_ref MUST be plain numbers (seconds), NOT MM:SS strings.\n\n"
        f"Title: {title}\nTranscript:\n{transcript_text}"
    )

    raw_json, provider_tag, _ = await _complete_with_llm(
        "You are Fireflies AskFred meeting analyst. Output strict valid JSON only.",
        prompt,
        json_mode=True,
    )
    if raw_json:
        try:
            data = _parse_json_object(raw_json)
            return _normalize_analysis_payload(data, segments, template_name, provider_tag)
        except Exception:
            pass

    return generate_summary_locally(title, segments, template_name=template_name)


async def run_skill_on_meeting(
    skill_name: str,
    prompt_template: str,
    meeting_title: str,
    overview: str,
    segments: list[Any],
    action_items: list[Any],
    participants: list[Any],
) -> str:
    """Execute a Fireflies AI Skill against a meeting (configured LLM or structured local engine)."""
    if segments:
        context = "\n".join(
            f"[{format_timestamp(s.start_time)}] {s.speaker_name}: {s.text}"
            for s in segments[:75]
        )
        llm_reply, _, _ = await _complete_with_llm(
            f"You are executing the Fireflies AI Skill '{skill_name}'. Return crisp Markdown formatted output.",
            f"Instruction: {prompt_template}\n\nMeeting: {meeting_title}\nOverview: {overview}\nTranscript:\n{context}",
            json_mode=False,
        )
        if llm_reply:
            return llm_reply

    # Deterministic structured outputs tailored to iconic Fireflies AI Skills
    s_lower = skill_name.lower()
    attendees = ", ".join(p.name for p in participants) or "Team"
    tasks_md = "\n".join(
        f"- {'[x]' if a.is_completed else '[ ]'} {a.text} ({a.assignee or 'Unassigned'})"
        for a in action_items
    ) or "- No explicit tasks captured yet."

    if "email" in s_lower or "follow" in s_lower:
        return (
            f"**Subject:** Follow-up & Next Steps: {meeting_title}\n\n"
            f"Hi {attendees},\n\n"
            f"Thanks for joining today's session. Here is a quick recap:\n{overview}\n\n"
            f"**Key Next Steps:**\n{tasks_md}\n\n"
            f"Best,\nAlex Rivera"
        )

    if "bant" in s_lower or "sales" in s_lower:
        budget_lines = [s.text for s in segments if any(k in s.text.lower() for k in ("$", "budget", "price", "discount", "seat", "cost", "tier"))]
        timeline_lines = [s.text for s in segments if any(k in s.text.lower() for k in ("week", "friday", "thursday", "quarter", "q4", "month", "today"))]
        need_lines = [s.text for s in segments if any(k in s.text.lower() for k in ("need", "want", "require", "sso", "soc2", "sync"))]
        return (
            f"### BANT Sales Qualification — {meeting_title}\n"
            f"- **Budget & Commercials:** {budget_lines[0] if budget_lines else 'No explicit budget figures stated.'}\n"
            f"- **Authority / Stakeholders:** {attendees}\n"
            f"- **Need & Pain Points:** {need_lines[0] if need_lines else overview}\n"
            f"- **Timeline:** {timeline_lines[0] if timeline_lines else 'Timeline pending follow-up.'}"
        )

    if "standup" in s_lower or "1:1" in s_lower or "coaching" in s_lower:
        by_speaker = "\n".join(
            f"- **{s.speaker_name}** ({format_timestamp(s.start_time)}): {s.text}"
            for s in segments[:6]
        )
        return f"### {skill_name} — {meeting_title}\n**Key Updates:**\n{by_speaker}\n\n**Commitments:**\n{tasks_md}"

    if "risk" in s_lower or "objection" in s_lower or "bug" in s_lower:
        risk_segs = [
            f"- [{format_timestamp(s.start_time)}] **{s.speaker_name}**: {s.text}"
            for s in segments
            if any(w in s.text.lower() for w in ("risk", "gap", "blocker", "need", "issue", "concern", "latency", "audit", "bug"))
        ]
        body = "\n".join(risk_segs[:5]) or "- No critical blockers or objections detected in transcript."
        return f"### {skill_name} Report\n{body}"

    # Generic custom prompt fallback grounded in transcript
    highlights = "\n".join(
        f"- [{format_timestamp(s.start_time)}] {s.speaker_name}: {s.text}"
        for s in segments[:4]
    )
    return (
        f"### {skill_name} Output\n"
        f"**Prompt Applied:** _{prompt_template}_\n\n"
        f"**Summary:** {overview}\n\n"
        f"**Relevant Transcript Moments:**\n{highlights}\n\n"
        f"**Action Items:**\n{tasks_md}"
    )


def _find_relevant_citations(
    segments: list[Any],
    question: str,
    limit: int = 3,
    meeting_id: int | None = None,
    meeting_title: str | None = None,
) -> list[dict[str, Any]]:
    """Rank transcript segments by keyword overlap with the user's question."""
    q_tokens = {
        w for w in re.findall(r"[a-z0-9]+", question.lower()) if w not in STOP_WORDS and len(w) > 2
    }
    scored: list[tuple[int, Any]] = []
    for seg in segments:
        haystack = f"{seg.speaker_name} {seg.text}".lower()
        score = sum(1 for tok in q_tokens if tok in haystack)
        if score > 0:
            scored.append((score, seg))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    selected = (
        [pair[1] for pair in scored[:limit]] if scored else segments[: min(2, len(segments))]
    )
    return [
        {
            "meeting_id": meeting_id,
            "meeting_title": meeting_title,
            "segment_id": seg.id,
            "speaker_name": seg.speaker_name,
            "start_time": seg.start_time,
            "excerpt": seg.text[:180] + ("..." if len(seg.text) > 180 else ""),
        }
        for seg in selected
    ]


async def answer_meeting_question(
    title: str,
    overview: str,
    segments: list[Any],
    action_items: list[Any],
    question: str,
    meeting_id: int | None = None,
    preferred_provider: str | None = None,
) -> dict[str, Any]:
    """Answer user questions about a meeting with grounded timestamped citations."""
    if segments:
        context = "\n".join(
            f"[id={s.id} t={format_timestamp(s.start_time)}] {s.speaker_name}: {s.text}"
            for s in segments[:80]
        )
        answer, provider_tag, _ = await _complete_with_llm(
            "You are AskFred, Fireflies' AI meeting assistant. Answer concisely and cite speakers and timestamps from the transcript.",
            f"Meeting: {title}\nSummary: {overview}\nTranscript:\n{context}\n\nQuestion: {question}",
            json_mode=False,
            preferred_override=preferred_provider,
        )
        if answer:
            return {
                "answer": answer,
                "citations": _find_relevant_citations(
                    segments, question, meeting_id=meeting_id, meeting_title=title
                ),
                "provider": provider_tag,
            }

    q_lower = question.lower()
    if any(w in q_lower for w in ("action", "task", "todo", "follow up", "follow-up", "assigned")):
        if action_items:
            bullets = "\n".join(
                f"• {a.text} (Owner: {a.assignee or 'Unassigned'}, Status: {'Done' if a.is_completed else 'Open'})"
                for a in action_items
            )
            return {
                "answer": f"Here are the action items captured from \"{title}\":\n{bullets}",
                "citations": _find_relevant_citations(segments, question, meeting_id=meeting_id, meeting_title=title),
                "provider": "askfred-grounded-ai",
            }

    if any(w in q_lower for w in ("summary", "tldr", "overview", "about", "recap")) and overview:
        return {
            "answer": f"Summary of \"{title}\": {overview}",
            "citations": _find_relevant_citations(segments, question, meeting_id=meeting_id, meeting_title=title),
            "provider": "askfred-grounded-ai",
        }

    citations = _find_relevant_citations(segments, question, limit=3, meeting_id=meeting_id, meeting_title=title)
    if citations:
        lines = [f"Based on the transcript for \"{title}\", here is what was discussed:\n"]
        for c in citations:
            lines.append(f"• At {format_timestamp(c['start_time'])}, {c['speaker_name']} noted: \"{c['excerpt']}\"")
        return {
            "answer": "\n".join(lines),
            "citations": citations,
            "provider": "askfred-grounded-ai",
        }

    return {
        "answer": f"I reviewed \"{title}\". {overview or 'Try asking about specific speakers, decisions, or action items from the transcript.'}",
        "citations": [],
        "provider": "askfred-grounded-ai",
    }


async def answer_global_question(
    meetings: list[Any],
    question: str,
    preferred_provider: str | None = None,
) -> dict[str, Any]:
    """Answer a question across ALL meetings in the workspace with cross-meeting citations."""
    q_tokens = {
        w for w in re.findall(r"[a-z0-9]+", question.lower()) if w not in STOP_WORDS and len(w) > 2
    }
    q_lower = question.lower()

    scored_hits: list[tuple[int, Any, Any]] = []
    for m in meetings:
        for seg in m.transcript_segments:
            haystack = f"{m.title} {seg.speaker_name} {seg.text}".lower()
            score = sum(1 for tok in q_tokens if tok in haystack)
            if score > 0:
                scored_hits.append((score, m, seg))

    scored_hits.sort(key=lambda x: x[0], reverse=True)
    top = scored_hits[:6]

    # Build grounded cross-meeting context for live LLM if configured
    context_lines: list[str] = []
    citations: list[dict[str, Any]] = []
    for _, m, seg in top[:4]:
        context_lines.append(
            f"- [{m.title} | {format_timestamp(seg.start_time)}] {seg.speaker_name}: {seg.text}"
        )
        citations.append(
            {
                "meeting_id": m.id,
                "meeting_title": m.title,
                "segment_id": seg.id,
                "speaker_name": seg.speaker_name,
                "start_time": seg.start_time,
                "excerpt": seg.text[:160],
            }
        )
    if not context_lines:
        for m in meetings[:4]:
            for seg in m.transcript_segments[:2]:
                context_lines.append(
                    f"- [{m.title} | {format_timestamp(seg.start_time)}] {seg.speaker_name}: {seg.text}"
                )
                if len(citations) < 3:
                    citations.append(
                        {
                            "meeting_id": m.id,
                            "meeting_title": m.title,
                            "segment_id": seg.id,
                            "speaker_name": seg.speaker_name,
                            "start_time": seg.start_time,
                            "excerpt": seg.text[:160],
                        }
                    )

    task_lines = [
        f"- [{m.title}] {a.text} (Assignee: {a.assignee or 'Unassigned'}, Done: {a.is_completed})"
        for m in meetings
        for a in m.action_items
    ][:15]

    if meetings:
        workspace_digest = (
            "Relevant Excerpts:\n"
            + "\n".join(context_lines)
            + "\n\nWorkspace Action Items:\n"
            + ("\n".join(task_lines) or "- None")
        )
        llm_answer, provider_tag, _ = await _complete_with_llm(
            "You are AskFred, Fireflies' cross-meeting AI teammate. Answer clearly in Markdown, citing specific meeting titles, speakers, and timestamps from the workspace excerpts provided.",
            f"{workspace_digest}\n\nQuestion: {question}",
            json_mode=False,
            preferred_override=preferred_provider,
        )
        if llm_answer:
            return {
                "answer": llm_answer,
                "citations": citations,
                "provider": provider_tag,
            }

    if any(w in q_lower for w in ("action item", "to-do", "todo", "tasks", "open task")):
        open_tasks: list[str] = []
        task_citations: list[dict[str, Any]] = []
        for m in meetings:
            for a in m.action_items:
                if not a.is_completed:
                    open_tasks.append(f"• [{m.title}] {a.text} — {a.assignee or 'Unassigned'}")
            if m.transcript_segments and len(task_citations) < 3:
                seg = m.transcript_segments[0]
                task_citations.append(
                    {
                        "meeting_id": m.id,
                        "meeting_title": m.title,
                        "segment_id": seg.id,
                        "speaker_name": seg.speaker_name,
                        "start_time": seg.start_time,
                        "excerpt": seg.text[:160],
                    }
                )
        if open_tasks:
            return {
                "answer": "Here are the top open action items across your recent meetings:\n" + "\n".join(open_tasks[:8]),
                "citations": task_citations,
                "provider": "askfred-global-ai",
            }

    if top[:4]:
        lines = ["Here is what I found across your Fireflies workspace:\n"]
        return {
            "answer": "\n".join(
                lines
                + [
                    f"• **{m.title}** ({format_timestamp(seg.start_time)}, {seg.speaker_name}): \"{seg.text[:160]}\""
                    for _, m, seg in top[:4]
                ]
            ),
            "citations": citations,
            "provider": "askfred-global-ai",
        }

    recent_titles = ", ".join(f'"{m.title}"' for m in meetings[:3])
    return {
        "answer": (
            f"I searched across {len(meetings)} meetings ({recent_titles}). "
            "Try asking about pricing, SOC2, latency, Acme Corp, or open action items."
        ),
        "citations": [],
        "provider": "askfred-global-ai",
    }
