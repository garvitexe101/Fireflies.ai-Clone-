"""Transcript file and raw text parser supporting .txt, .vtt, .srt, and .json formats."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass

SPEAKER_PALETTE = [
    "#6C47FF",
    "#0EA5E9",
    "#10B981",
    "#F59E0B",
    "#EC4899",
    "#8B5CF6",
    "#14B8A6",
    "#F97316",
]


@dataclass
class ParsedSegment:
    """Normalized transcript utterance."""

    speaker_name: str
    start_time: float
    end_time: float
    text: str


def pick_speaker_color(index: int) -> str:
    """Return a consistent color from the Fireflies speaker palette."""
    return SPEAKER_PALETTE[index % len(SPEAKER_PALETTE)]


def parse_timestamp_to_seconds(ts: str) -> float:
    """Convert HH:MM:SS(.mmm) or MM:SS(.mmm) timestamp string to seconds."""
    cleaned = ts.strip().replace(",", ".")
    parts = cleaned.split(":")
    try:
        if len(parts) == 3:
            hours, minutes, seconds = float(parts[0]), float(parts[1]), float(parts[2])
            return round(hours * 3600 + minutes * 60 + seconds, 2)
        if len(parts) == 2:
            minutes, seconds = float(parts[0]), float(parts[1])
            return round(minutes * 60 + seconds, 2)
        return round(float(cleaned), 2)
    except ValueError:
        return 0.0


def _estimate_duration_from_text(text: str) -> float:
    """Estimate spoken duration in seconds (~2.5 words/sec, minimum 3s)."""
    words = len(text.split())
    return max(3.0, round(words / 2.5, 1))


def parse_vtt_or_srt(content: str) -> list[ParsedSegment]:
    """Parse WebVTT or SubRip (.srt) subtitle content into speaker-labeled segments."""
    lines = content.replace("\r\n", "\n").splitlines()
    segments: list[ParsedSegment] = []
    time_re = re.compile(
        r"(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)"
    )
    voice_tag_re = re.compile(r"^<v\s+([^>]+)>(.*)$", re.IGNORECASE)
    speaker_prefix_re = re.compile(r"^([A-Za-z][A-Za-z0-9 ._-]{0,40}):\s+(.+)$")

    i = 0
    while i < len(lines):
        line = lines[i].strip()
        match = time_re.search(line)
        if not match:
            i += 1
            continue

        start_sec = parse_timestamp_to_seconds(match.group(1))
        end_sec = parse_timestamp_to_seconds(match.group(2))
        i += 1

        cue_lines: list[str] = []
        while i < len(lines) and lines[i].strip() != "":
            cue_lines.append(lines[i].strip())
            i += 1

        raw_text = " ".join(cue_lines).strip()
        if not raw_text:
            continue

        speaker = "Speaker 1"
        text = raw_text

        voice_match = voice_tag_re.match(raw_text)
        if voice_match:
            speaker = voice_match.group(1).strip()
            text = re.sub(r"</v>$", "", voice_match.group(2)).strip()
        else:
            prefix_match = speaker_prefix_re.match(raw_text)
            if prefix_match:
                speaker = prefix_match.group(1).strip()
                text = prefix_match.group(2).strip()

        text = re.sub(r"<[^>]+>", "", text).strip()
        if text:
            if end_sec <= start_sec:
                end_sec = start_sec + _estimate_duration_from_text(text)
            segments.append(
                ParsedSegment(
                    speaker_name=speaker,
                    start_time=start_sec,
                    end_time=end_sec,
                    text=text,
                )
            )
    return segments


def parse_json_transcript(content: str) -> list[ParsedSegment]:
    """Parse JSON transcripts supporting common array or object wrapper shapes."""
    data = json.loads(content)
    if isinstance(data, dict):
        items = (
            data.get("segments")
            or data.get("transcript_segments")
            or data.get("transcript")
            or data.get("utterances")
            or []
        )
    elif isinstance(data, list):
        items = data
    else:
        items = []

    segments: list[ParsedSegment] = []
    cursor = 0.0
    for item in items:
        if not isinstance(item, dict):
            continue
        text = str(item.get("text") or item.get("utterance") or item.get("content") or "").strip()
        if not text:
            continue
        speaker = str(
            item.get("speaker_name")
            or item.get("speaker")
            or item.get("name")
            or "Speaker 1"
        ).strip()

        raw_start = item.get("start_time", item.get("start", item.get("timestamp")))
        if isinstance(raw_start, str):
            start_time = parse_timestamp_to_seconds(raw_start)
        elif isinstance(raw_start, (int, float)):
            start_time = float(raw_start)
        else:
            start_time = cursor

        raw_end = item.get("end_time", item.get("end"))
        if isinstance(raw_end, str):
            end_time = parse_timestamp_to_seconds(raw_end)
        elif isinstance(raw_end, (int, float)):
            end_time = float(raw_end)
        else:
            end_time = start_time + _estimate_duration_from_text(text)

        if end_time <= start_time:
            end_time = start_time + _estimate_duration_from_text(text)

        cursor = end_time
        segments.append(
            ParsedSegment(
                speaker_name=speaker,
                start_time=round(start_time, 2),
                end_time=round(end_time, 2),
                text=text,
            )
        )
    return segments


def parse_plain_text_transcript(content: str) -> list[ParsedSegment]:
    """Parse plain text lines like `[00:12] Alex: Hi` or `Alex: Hi` or paragraphs."""
    lines = [line.strip() for line in content.replace("\r\n", "\n").splitlines() if line.strip()]
    segments: list[ParsedSegment] = []

    patterns = [
        # [00:12] Alex Rivera: text  OR  (01:23:45) Alex: text
        re.compile(r"^[\[(](\d{1,2}:\d{2}(?::\d{2})?)[\])]\s*([^:]{1,50}):\s*(.+)$"),
        # Alex Rivera [00:12]: text
        re.compile(r"^([^:\[(]{1,50}?)\s*[\[(](\d{1,2}:\d{2}(?::\d{2})?)[\])]\s*:\s*(.+)$"),
        # 00:12 Alex Rivera: text
        re.compile(r"^(\d{1,2}:\d{2}(?::\d{2})?)\s+([^:]{1,50}):\s*(.+)$"),
        # Alex Rivera: text
        re.compile(r"^([A-Za-z][A-Za-z0-9 ._-]{0,40}):\s+(.+)$"),
    ]

    cursor = 0.0
    for idx, line in enumerate(lines):
        speaker = f"Speaker {(idx % 2) + 1}"
        text = line
        start_time: float | None = None

        if m := patterns[0].match(line):
            start_time = parse_timestamp_to_seconds(m.group(1))
            speaker = m.group(2).strip()
            text = m.group(3).strip()
        elif m := patterns[1].match(line):
            speaker = m.group(1).strip()
            start_time = parse_timestamp_to_seconds(m.group(2))
            text = m.group(3).strip()
        elif m := patterns[2].match(line):
            start_time = parse_timestamp_to_seconds(m.group(1))
            speaker = m.group(2).strip()
            text = m.group(3).strip()
        elif m := patterns[3].match(line):
            speaker = m.group(1).strip()
            text = m.group(2).strip()

        if not text:
            continue

        actual_start = start_time if start_time is not None else cursor
        duration = _estimate_duration_from_text(text)
        actual_end = round(actual_start + duration, 2)
        cursor = actual_end

        segments.append(
            ParsedSegment(
                speaker_name=speaker,
                start_time=round(actual_start, 2),
                end_time=actual_end,
                text=text,
            )
        )

    # Fix end_time of any timestamped segment so it does not overlap the next start_time
    for i in range(len(segments) - 1):
        if segments[i + 1].start_time > segments[i].start_time:
            segments[i].end_time = min(segments[i].end_time, segments[i + 1].start_time)

    return segments


def parse_transcript(content: str, filename: str | None = None) -> list[ParsedSegment]:
    """Auto-detect transcript format (.vtt, .srt, .json, or .txt) and parse segments."""
    stripped = content.strip()
    if not stripped:
        return []

    ext = filename.lower().rsplit(".", 1)[-1] if filename and "." in filename else ""

    if ext == "json" or (not ext and (stripped.startswith("{") or stripped.startswith("["))):
        try:
            parsed = parse_json_transcript(stripped)
            if parsed:
                return parsed
        except json.JSONDecodeError:
            pass

    if ext in {"vtt", "srt"} or stripped.upper().startswith("WEBVTT") or "-->" in stripped:
        parsed = parse_vtt_or_srt(stripped)
        if parsed:
            return parsed

    return parse_plain_text_transcript(stripped)
