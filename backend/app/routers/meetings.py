"""Meetings CRUD, file upload, global search, find-replace, export, and AskFred Q&A endpoints."""

from __future__ import annotations

import re
from datetime import datetime
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import asc, desc, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import AISkill, Meeting, SkillOutput, Summary
from app.schemas import (
    AskFredRequest,
    AskFredResponse,
    FindReplaceRequest,
    GlobalSearchHit,
    MeetingCreate,
    MeetingDetail,
    MeetingListItem,
    MeetingUpdate,
    SearchSegmentMatch,
    SkillOutputRead,
    SummaryRead,
    SummaryUpdate,
)
from app.services.ai_analyzer import (
    answer_meeting_question,
    generate_meeting_analysis,
    run_skill_on_meeting,
)
from app.services.meeting_service import (
    create_meeting_record,
    format_meeting_export,
    get_meeting_detail,
    to_meeting_list_item,
    update_meeting_metadata,
)
from app.services.transcript_parser import ParsedSegment

router = APIRouter(prefix="/api/meetings", tags=["meetings"])


@router.get("", response_model=list[MeetingListItem])
def list_meetings(
    search: str | None = Query(default=None),
    participant: str | None = Query(default=None),
    tag: str | None = Query(default=None),
    channel_id: int | None = Query(default=None),
    scope: str | None = Query(default=None, description="my | shared | uploads | all"),
    platform: str | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    sort: str = Query(default="newest", pattern="^(newest|oldest|duration|title)$"),
    db: Session = Depends(get_db),
) -> list[MeetingListItem]:
    """List meetings with channel, scope, search, participant, tag, date, and sort filters."""
    stmt = select(Meeting).options(
        joinedload(Meeting.channel),
        joinedload(Meeting.participants),
        joinedload(Meeting.tags),
        joinedload(Meeting.summary),
        joinedload(Meeting.action_items),
        joinedload(Meeting.transcript_segments),
    )

    if sort == "oldest":
        stmt = stmt.order_by(asc(Meeting.meeting_date))
    elif sort == "duration":
        stmt = stmt.order_by(desc(Meeting.duration_seconds))
    elif sort == "title":
        stmt = stmt.order_by(asc(Meeting.title))
    else:
        stmt = stmt.order_by(desc(Meeting.meeting_date))

    meetings = db.scalars(stmt).unique().all()
    results: list[MeetingListItem] = []

    q_lower = search.strip().lower() if search else None
    part_lower = participant.strip().lower() if participant else None
    tag_lower = tag.strip().lower() if tag else None
    plat_lower = platform.strip().lower() if platform else None

    for m in meetings:
        if channel_id is not None and m.channel_id != channel_id:
            continue
        if scope == "my" and m.is_shared:
            continue
        if scope == "shared" and not m.is_shared:
            continue
        if scope == "uploads" and m.platform != "upload":
            continue

        m_date = m.meeting_date
        if date_from:
            cmp_from = date_from.replace(tzinfo=m_date.tzinfo) if date_from.tzinfo is None else date_from
            if m_date < cmp_from:
                continue
        if date_to:
            cmp_to = date_to.replace(tzinfo=m_date.tzinfo) if date_to.tzinfo is None else date_to
            if m_date > cmp_to:
                continue
        if plat_lower and m.platform.lower() != plat_lower:
            continue
        if part_lower and not any(part_lower in p.name.lower() for p in m.participants):
            continue
        if tag_lower and not any(tag_lower == t.name.lower() for t in m.tags):
            continue
        if q_lower:
            in_title = q_lower in m.title.lower()
            in_desc = bool(m.description and q_lower in m.description.lower())
            in_part = any(q_lower in p.name.lower() for p in m.participants)
            in_summary = bool(m.summary and q_lower in m.summary.overview.lower())
            in_segments = any(
                q_lower in s.text.lower() or q_lower in s.speaker_name.lower()
                for s in m.transcript_segments
            )
            if not (in_title or in_desc or in_part or in_summary or in_segments):
                continue

        results.append(to_meeting_list_item(m))

    return results


@router.get("/search", response_model=list[GlobalSearchHit])
def global_search(
    q: str = Query(..., min_length=1, max_length=200),
    db: Session = Depends(get_db),
) -> list[GlobalSearchHit]:
    """Search across all meetings, summaries, participants, and transcript segments."""
    stmt = (
        select(Meeting)
        .options(
            joinedload(Meeting.participants),
            joinedload(Meeting.summary),
            joinedload(Meeting.transcript_segments),
        )
        .order_by(desc(Meeting.meeting_date))
    )
    meetings = db.scalars(stmt).unique().all()
    query = q.strip().lower()
    hits: list[GlobalSearchHit] = []

    for m in meetings:
        matched_in: list[str] = []
        if query in m.title.lower():
            matched_in.append("title")
        if any(query in p.name.lower() for p in m.participants):
            matched_in.append("participant")
        if m.summary and query in m.summary.overview.lower():
            matched_in.append("summary")

        seg_matches = [
            SearchSegmentMatch(
                segment_id=s.id,
                speaker_name=s.speaker_name,
                start_time=s.start_time,
                text=s.text,
            )
            for s in m.transcript_segments
            if query in s.text.lower() or query in s.speaker_name.lower()
        ]
        if seg_matches:
            matched_in.append("transcript")

        if matched_in:
            snippet = (
                seg_matches[0].text[:180]
                if seg_matches
                else (m.summary.overview[:180] if m.summary else (m.description or ""))
            )
            hits.append(
                GlobalSearchHit(
                    meeting_id=m.id,
                    meeting_title=m.title,
                    meeting_date=m.meeting_date,
                    duration_seconds=m.duration_seconds,
                    platform=m.platform,
                    participants=[p.name for p in m.participants],
                    matched_in=matched_in,
                    snippet=snippet,
                    matching_segments=seg_matches[:5],
                )
            )
    return hits


@router.post("", response_model=MeetingDetail, status_code=status.HTTP_201_CREATED)
async def create_meeting(
    payload: MeetingCreate,
    db: Session = Depends(get_db),
) -> MeetingDetail:
    """Create a meeting from JSON payload (form, pasted transcript, or structured segments)."""
    meeting = await create_meeting_record(db, payload)
    return MeetingDetail.model_validate(meeting)


@router.post("/upload", response_model=MeetingDetail, status_code=status.HTTP_201_CREATED)
async def upload_meeting_transcript(
    title: str = Form(..., min_length=1, max_length=255),
    platform: str = Form(default="upload"),
    participants: str = Form(default=""),
    tags: str = Form(default=""),
    channel_id: int | None = Form(default=None),
    description: str | None = Form(default=None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> MeetingDetail:
    """Upload a .txt, .vtt, .srt, .json (or simulated audio/video) file to create a meeting."""
    raw_bytes = await file.read()
    if len(raw_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 10 MB limit.")

    fname = (file.filename or "").lower()
    ext = fname.rsplit(".", 1)[-1] if "." in fname else ""

    if ext in {"mp3", "wav", "m4a", "mp4", "webm"}:
        # Simulated speech-to-text placeholder transcript when a media file is uploaded
        content = (
            f"[00:00] Alex Rivera: Uploaded recording {file.filename} for automated transcription.\n"
            f"[00:18] Maya Lin: Key highlights and action items have been extracted into your Fireflies Notepad.\n"
            f"[00:36] Jordan Brooks: Let's review the summary and assign owners before Friday."
        )
    else:
        try:
            content = raw_bytes.decode("utf-8-sig")
        except UnicodeDecodeError:
            content = raw_bytes.decode("latin-1", errors="replace")

    participant_list = [p.strip() for p in participants.split(",") if p.strip()]
    tag_list = [t.strip() for t in tags.split(",") if t.strip()]
    allowed_platforms = {"zoom", "google_meet", "teams", "upload", "manual"}
    safe_platform = platform if platform in allowed_platforms else "upload"

    payload = MeetingCreate(
        title=title,
        description=description,
        platform=safe_platform,  # type: ignore[arg-type]
        channel_id=channel_id,
        participants=participant_list,
        tags=tag_list,
        raw_transcript=content,
        auto_generate_summary=True,
    )
    meeting = await create_meeting_record(db, payload, uploaded_filename=file.filename)
    return MeetingDetail.model_validate(meeting)


@router.get("/{meeting_id}", response_model=MeetingDetail)
def get_meeting(meeting_id: int, db: Session = Depends(get_db)) -> MeetingDetail:
    """Return full meeting details including channel, participants, transcript, summary, tasks, and skill outputs."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")
    return MeetingDetail.model_validate(meeting)


@router.patch("/{meeting_id}", response_model=MeetingDetail)
def patch_meeting(
    meeting_id: int,
    payload: MeetingUpdate,
    db: Session = Depends(get_db),
) -> MeetingDetail:
    """Update meeting metadata (title, date, platform, channel, starred/shared, participants, tags)."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")
    updated = update_meeting_metadata(db, meeting, payload)
    return MeetingDetail.model_validate(updated)


@router.delete("/{meeting_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_meeting(meeting_id: int, db: Session = Depends(get_db)) -> Response:
    """Delete a meeting and all associated segments, summaries, tasks, and comments."""
    meeting = db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")
    db.delete(meeting)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{meeting_id}/find-replace")
def find_and_replace_transcript(
    meeting_id: int,
    payload: FindReplaceRequest,
    db: Session = Depends(get_db),
) -> dict[str, int]:
    """Find and replace text across all transcript segments in a meeting."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    flags = 0 if payload.case_sensitive else re.IGNORECASE
    pattern = re.compile(re.escape(payload.find_text), flags)
    replaced_segments = 0

    for seg in meeting.transcript_segments:
        new_text, count = pattern.subn(payload.replace_text, seg.text)
        if count > 0:
            seg.text = new_text
            replaced_segments += 1

    db.commit()
    return {"replaced_segments": replaced_segments}


@router.patch("/{meeting_id}/summary", response_model=SummaryRead)
def update_summary(
    meeting_id: int,
    payload: SummaryUpdate,
    db: Session = Depends(get_db),
) -> SummaryRead:
    """Edit meeting AI overview, template, star rating, keywords, chapters, or notes."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    summary = meeting.summary
    if not summary:
        summary = Summary(meeting_id=meeting.id)
        db.add(summary)

    if payload.overview is not None:
        summary.overview = payload.overview
    if payload.key_topics is not None:
        summary.key_topics = [k.model_dump() for k in payload.key_topics]
    if payload.keywords is not None:
        summary.keywords = payload.keywords
    if payload.notes is not None:
        summary.notes = [n.model_dump() for n in payload.notes]
    if payload.template_name is not None:
        summary.template_name = payload.template_name
    if payload.user_rating is not None:
        summary.user_rating = payload.user_rating

    db.commit()
    db.refresh(summary)
    return SummaryRead.model_validate(summary)


@router.post("/{meeting_id}/summary/regenerate", response_model=SummaryRead)
async def regenerate_summary(
    meeting_id: int,
    template_name: str = Query(default="General Summary"),
    db: Session = Depends(get_db),
) -> SummaryRead:
    """Regenerate AI summary, chapters, keywords, and sentiment using a chosen template."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    segments = [
        ParsedSegment(
            speaker_name=s.speaker_name,
            start_time=s.start_time,
            end_time=s.end_time,
            text=s.text,
        )
        for s in meeting.transcript_segments
    ]
    analysis = await generate_meeting_analysis(
        meeting.title, segments, template_name=template_name
    )

    summary = meeting.summary or Summary(meeting_id=meeting.id)
    if summary.id is None:
        db.add(summary)

    summary.overview = analysis.get("overview", "")
    summary.key_topics = analysis.get("key_topics", [])
    summary.keywords = analysis.get("keywords", [])
    summary.notes = analysis.get("notes", [])
    summary.sentiment_score = analysis.get("sentiment_score", summary.sentiment_score)
    summary.template_name = analysis.get("template_name", template_name)
    summary.generated_by = analysis.get("generated_by", "fireflies-ai")

    db.commit()
    db.refresh(summary)
    return SummaryRead.model_validate(summary)


@router.post("/{meeting_id}/ask", response_model=AskFredResponse)
async def ask_fred(
    meeting_id: int,
    payload: AskFredRequest,
    db: Session = Depends(get_db),
) -> AskFredResponse:
    """AskFred AI: answer a question grounded in this meeting's transcript & action items."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    overview = meeting.summary.overview if meeting.summary else ""
    result = await answer_meeting_question(
        title=meeting.title,
        overview=overview,
        segments=meeting.transcript_segments,
        action_items=meeting.action_items,
        question=payload.question,
        meeting_id=meeting.id,
        preferred_provider=payload.provider,
    )
    return AskFredResponse(**result)


@router.post("/{meeting_id}/skills/{skill_id}/run", response_model=SkillOutputRead)
async def execute_skill_on_meeting(
    meeting_id: int,
    skill_id: int,
    db: Session = Depends(get_db),
) -> SkillOutputRead:
    """Run an AI Skill against a meeting and persist the generated output."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    skill = db.get(AISkill, skill_id)
    if not skill:
        raise HTTPException(status_code=404, detail="AI Skill not found.")

    overview = meeting.summary.overview if meeting.summary else ""
    content = await run_skill_on_meeting(
        skill_name=skill.name,
        prompt_template=skill.prompt_template,
        meeting_title=meeting.title,
        overview=overview,
        segments=meeting.transcript_segments,
        action_items=meeting.action_items,
        participants=meeting.participants,
    )

    skill.usage_count += 1
    out = SkillOutput(
        meeting_id=meeting.id,
        skill_id=skill.id,
        skill_name=skill.name,
        content=content,
    )
    db.add(out)
    db.commit()
    db.refresh(out)
    return SkillOutputRead(
        id=out.id,
        meeting_id=out.meeting_id,
        skill_id=out.skill_id,
        skill_name=out.skill_name,
        content=out.content,
        created_at=out.created_at,
        meeting_title=meeting.title,
    )


@router.get("/{meeting_id}/export")
def export_meeting(
    meeting_id: int,
    format: str = Query(default="md", pattern="^(md|txt)$"),
    db: Session = Depends(get_db),
) -> Response:
    """Export meeting summary, tasks, and transcript as downloadable Markdown or TXT."""
    meeting = get_meeting_detail(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    body = format_meeting_export(meeting, format)
    slug = "".join(c if c.isalnum() or c in "-_" else "-" for c in meeting.title.lower()).strip("-") or "meeting"
    media_type = "text/markdown; charset=utf-8" if format == "md" else "text/plain; charset=utf-8"
    return Response(
        content=body,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{slug}.{format}"'},
    )
