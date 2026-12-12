"""Domain service helpers for creating, updating, searching, and exporting meetings."""

from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import (
    ActionItem,
    Channel,
    Meeting,
    Participant,
    Summary,
    Tag,
    TranscriptSegment,
)
from app.schemas import (
    MeetingCreate,
    MeetingListItem,
    MeetingUpdate,
    ParticipantRead,
    TagRead,
)
from app.services.ai_analyzer import format_timestamp, generate_meeting_analysis
from app.services.transcript_parser import (
    ParsedSegment,
    SPEAKER_PALETTE,
    parse_transcript,
    pick_speaker_color,
)


def _get_or_create_tags(db: Session, tag_names: list[str]) -> list[Tag]:
    tags: list[Tag] = []
    seen: set[str] = set()
    for raw in tag_names:
        clean = raw.strip()
        if not clean or clean.lower() in seen:
            continue
        seen.add(clean.lower())
        existing = db.scalar(select(Tag).where(Tag.name.ilike(clean)))
        if existing:
            tags.append(existing)
        else:
            color = SPEAKER_PALETTE[len(seen) % len(SPEAKER_PALETTE)]
            new_tag = Tag(name=clean, color=color)
            db.add(new_tag)
            db.flush()
            tags.append(new_tag)
    return tags


def sync_participants(
    db: Session,
    meeting: Meeting,
    explicit_names: list[str],
    segments: list[ParsedSegment | TranscriptSegment],
) -> None:
    """Populate participants from explicit names + transcript speakers and compute talk time."""
    talk_time: dict[str, int] = {}
    speaker_order: list[str] = []

    for name in explicit_names:
        clean = name.strip()
        if clean and clean not in speaker_order:
            speaker_order.append(clean)

    for seg in segments:
        spk = seg.speaker_name.strip()
        if spk and spk not in speaker_order:
            speaker_order.append(spk)
        talk_time[spk] = talk_time.get(spk, 0) + max(1, int(round(seg.end_time - seg.start_time)))

    meeting.participants.clear()
    db.flush()

    for idx, name in enumerate(speaker_order):
        meeting.participants.append(
            Participant(
                meeting_id=meeting.id,
                name=name,
                avatar_color=pick_speaker_color(idx),
                talk_time_seconds=talk_time.get(name, 0),
            )
        )


async def create_meeting_record(
    db: Session,
    payload: MeetingCreate,
    uploaded_filename: str | None = None,
) -> Meeting:
    """Create a meeting from either structured segments or raw/uploaded transcript text."""
    parsed_segments: list[ParsedSegment] = []
    if payload.segments:
        parsed_segments = [
            ParsedSegment(
                speaker_name=s.speaker_name,
                start_time=s.start_time,
                end_time=s.end_time,
                text=s.text,
            )
            for s in payload.segments
        ]
    elif payload.raw_transcript:
        parsed_segments = parse_transcript(payload.raw_transcript, filename=uploaded_filename)

    computed_duration = payload.duration_seconds
    if not computed_duration:
        if parsed_segments:
            computed_duration = max(60, int(round(max(s.end_time for s in parsed_segments))))
        else:
            computed_duration = 900

    channel_id = payload.channel_id
    if channel_id is None:
        default_ch = db.scalar(select(Channel).order_by(Channel.id).limit(1))
        channel_id = default_ch.id if default_ch else None

    meeting = Meeting(
        title=payload.title.strip(),
        description=payload.description,
        meeting_date=payload.meeting_date or datetime.now(timezone.utc),
        duration_seconds=computed_duration,
        platform=payload.platform,
        status="completed",
        host_name=payload.host_name,
        is_shared=payload.is_shared,
        channel_id=channel_id,
    )
    meeting.tags = _get_or_create_tags(db, payload.tags)
    db.add(meeting)
    db.flush()

    for idx, seg in enumerate(parsed_segments):
        seg_input = payload.segments[idx] if idx < len(payload.segments) else None
        db.add(
            TranscriptSegment(
                meeting_id=meeting.id,
                speaker_name=seg.speaker_name,
                start_time=seg.start_time,
                end_time=seg.end_time,
                text=seg.text,
                is_highlighted=seg_input.is_highlighted if seg_input else False,
                is_soundbite=seg_input.is_soundbite if seg_input else False,
                soundbite_title=seg_input.soundbite_title if seg_input else None,
                sequence_order=idx,
            )
        )

    sync_participants(db, meeting, payload.participants, parsed_segments)

    if payload.auto_generate_summary:
        analysis = await generate_meeting_analysis(meeting.title, parsed_segments)
        db.add(
            Summary(
                meeting_id=meeting.id,
                overview=analysis.get("overview", ""),
                key_topics=analysis.get("key_topics", []),
                keywords=analysis.get("keywords", []),
                notes=analysis.get("notes", []),
                sentiment_score=analysis.get(
                    "sentiment_score", {"positive": 65, "neutral": 30, "negative": 5}
                ),
                template_name=analysis.get("template_name", "General Summary"),
                generated_by=analysis.get("generated_by", "fireflies-ai"),
            )
        )
        for item in analysis.get("action_items", []):
            db.add(
                ActionItem(
                    meeting_id=meeting.id,
                    text=item["text"],
                    assignee=item.get("assignee"),
                    due_date=item.get("due_date"),
                    priority=item.get("priority", "medium"),
                    is_completed=False,
                    timestamp_ref=item.get("timestamp_ref"),
                )
            )
    else:
        db.add(Summary(meeting_id=meeting.id, overview=payload.description or ""))

    db.commit()
    return get_meeting_detail(db, meeting.id)  # type: ignore[return-value]


def get_meeting_detail(db: Session, meeting_id: int) -> Meeting | None:
    """Fetch a meeting with all nested relations eagerly loaded."""
    stmt = (
        select(Meeting)
        .where(Meeting.id == meeting_id)
        .options(
            joinedload(Meeting.channel),
            joinedload(Meeting.participants),
            joinedload(Meeting.tags),
            joinedload(Meeting.summary),
            joinedload(Meeting.action_items),
            joinedload(Meeting.skill_outputs),
            joinedload(Meeting.transcript_segments).joinedload(TranscriptSegment.comments),
        )
    )
    return db.scalars(stmt).unique().first()


def update_meeting_metadata(db: Session, meeting: Meeting, payload: MeetingUpdate) -> Meeting:
    """Update title, description, date, platform, channel, starred/shared, participants, and tags."""
    if payload.title is not None:
        meeting.title = payload.title.strip()
    if payload.description is not None:
        meeting.description = payload.description
    if payload.meeting_date is not None:
        meeting.meeting_date = payload.meeting_date
    if payload.duration_seconds is not None:
        meeting.duration_seconds = payload.duration_seconds
    if payload.platform is not None:
        meeting.platform = payload.platform
    if payload.channel_id is not None:
        meeting.channel_id = payload.channel_id
    if payload.is_shared is not None:
        meeting.is_shared = payload.is_shared
    if payload.is_starred is not None:
        meeting.is_starred = payload.is_starred
    if payload.tags is not None:
        meeting.tags = _get_or_create_tags(db, payload.tags)
    if payload.participants is not None:
        sync_participants(db, meeting, payload.participants, meeting.transcript_segments)

    db.commit()
    return get_meeting_detail(db, meeting.id)  # type: ignore[return-value]


def to_meeting_list_item(meeting: Meeting) -> MeetingListItem:
    """Convert an ORM Meeting to a lightweight library list DTO."""
    total_tasks = len(meeting.action_items)
    done_tasks = sum(1 for a in meeting.action_items if a.is_completed)
    soundbites = sum(1 for s in meeting.transcript_segments if s.is_soundbite or s.is_highlighted)
    overview = meeting.summary.overview if meeting.summary else (meeting.description or "")
    return MeetingListItem(
        id=meeting.id,
        title=meeting.title,
        description=meeting.description,
        meeting_date=meeting.meeting_date,
        duration_seconds=meeting.duration_seconds,
        platform=meeting.platform,
        status=meeting.status,
        host_name=meeting.host_name,
        is_shared=meeting.is_shared,
        is_starred=meeting.is_starred,
        channel_id=meeting.channel_id,
        channel_name=meeting.channel.name if meeting.channel else None,
        participants=[ParticipantRead.model_validate(p) for p in meeting.participants],
        tags=[TagRead(id=t.id, name=t.name, color=t.color) for t in meeting.tags],
        summary_preview=overview[:180] + ("..." if len(overview) > 180 else ""),
        action_items_total=total_tasks,
        action_items_completed=done_tasks,
        segment_count=len(meeting.transcript_segments),
        soundbite_count=soundbites,
        created_at=meeting.created_at,
        updated_at=meeting.updated_at,
    )


def format_meeting_export(meeting: Meeting, fmt: str) -> str:
    """Render meeting summary, action items, and transcript as Markdown or plain text."""
    participants_str = ", ".join(p.name for p in meeting.participants) or "N/A"
    date_str = meeting.meeting_date.strftime("%Y-%m-%d %H:%M UTC")
    duration_str = format_timestamp(meeting.duration_seconds)

    if fmt == "txt":
        lines = [
            f"{meeting.title}",
            f"Date: {date_str} | Duration: {duration_str} | Platform: {meeting.platform}",
            f"Participants: {participants_str}",
            "=" * 72,
            "",
            "AI OVERVIEW:",
            meeting.summary.overview if meeting.summary else "",
            "",
            "ACTION ITEMS:",
        ]
        for a in meeting.action_items:
            mark = "[x]" if a.is_completed else "[ ]"
            owner = f" ({a.assignee})" if a.assignee else ""
            lines.append(f"  {mark} {a.text}{owner}")
        lines.extend(["", "TRANSCRIPT:"])
        for seg in meeting.transcript_segments:
            lines.append(f"[{format_timestamp(seg.start_time)}] {seg.speaker_name}: {seg.text}")
        return "\n".join(lines)

    lines = [
        f"# {meeting.title}",
        "",
        f"- **Date:** {date_str}",
        f"- **Duration:** {duration_str}",
        f"- **Platform:** {meeting.platform}",
        f"- **Participants:** {participants_str}",
        "",
        "## AI Summary",
        meeting.summary.overview if meeting.summary else "_No summary generated._",
        "",
    ]
    if meeting.summary and meeting.summary.keywords:
        lines.append(f"**Keywords:** {', '.join(meeting.summary.keywords)}")
        lines.append("")

    if meeting.action_items:
        lines.append("## Action Items")
        for a in meeting.action_items:
            mark = "x" if a.is_completed else " "
            owner = f" — *{a.assignee}*" if a.assignee else ""
            lines.append(f"- [{mark}] {a.text}{owner}")
        lines.append("")

    if meeting.transcript_segments:
        lines.append("## Transcript")
        for seg in meeting.transcript_segments:
            lines.append(
                f"**{seg.speaker_name}** `[{format_timestamp(seg.start_time)}]`: {seg.text}"
            )
            lines.append("")

    return "\n".join(lines)
