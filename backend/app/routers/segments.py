"""Transcript segment editing, speaker renaming, highlight/soundbite, and comment endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Meeting, SegmentComment, TranscriptSegment
from app.schemas import (
    SegmentCommentCreate,
    SegmentCommentRead,
    SpeakerRenameRequest,
    TranscriptSegmentInput,
    TranscriptSegmentRead,
    TranscriptSegmentUpdate,
)
from app.services.meeting_service import sync_participants

router = APIRouter(prefix="/api", tags=["segments"])


@router.post(
    "/meetings/{meeting_id}/segments",
    response_model=TranscriptSegmentRead,
    status_code=status.HTTP_201_CREATED,
)
def add_segment(
    meeting_id: int,
    payload: TranscriptSegmentInput,
    db: Session = Depends(get_db),
) -> TranscriptSegmentRead:
    """Append a new transcript segment to a meeting."""
    meeting = db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    next_order = len(meeting.transcript_segments)
    seg = TranscriptSegment(
        meeting_id=meeting_id,
        speaker_name=payload.speaker_name.strip(),
        start_time=payload.start_time,
        end_time=max(payload.end_time, payload.start_time + 2.0),
        text=payload.text.strip(),
        is_highlighted=payload.is_highlighted,
        is_soundbite=payload.is_soundbite,
        soundbite_title=payload.soundbite_title,
        sequence_order=next_order,
    )
    db.add(seg)
    db.flush()

    if seg.end_time > meeting.duration_seconds:
        meeting.duration_seconds = int(round(seg.end_time))

    all_segs = db.scalars(
        select(TranscriptSegment)
        .where(TranscriptSegment.meeting_id == meeting_id)
        .order_by(TranscriptSegment.sequence_order, TranscriptSegment.start_time)
    ).all()
    existing_names = [p.name for p in meeting.participants]
    sync_participants(db, meeting, existing_names, all_segs)

    db.commit()
    db.refresh(seg)
    return TranscriptSegmentRead.model_validate(seg)


@router.patch("/segments/{segment_id}", response_model=TranscriptSegmentRead)
def update_segment(
    segment_id: int,
    payload: TranscriptSegmentUpdate,
    db: Session = Depends(get_db),
) -> TranscriptSegmentRead:
    """Edit segment text, speaker name, highlight status, or soundbite tag."""
    seg = db.scalars(
        select(TranscriptSegment)
        .where(TranscriptSegment.id == segment_id)
        .options(joinedload(TranscriptSegment.comments))
    ).unique().first()
    if not seg:
        raise HTTPException(status_code=404, detail="Transcript segment not found.")

    if payload.speaker_name is not None:
        seg.speaker_name = payload.speaker_name.strip()
    if payload.text is not None:
        seg.text = payload.text.strip()
    if payload.is_highlighted is not None:
        seg.is_highlighted = payload.is_highlighted
    if payload.is_soundbite is not None:
        seg.is_soundbite = payload.is_soundbite
    if payload.soundbite_title is not None:
        seg.soundbite_title = payload.soundbite_title

    db.commit()
    db.refresh(seg)
    return TranscriptSegmentRead.model_validate(seg)


@router.post("/meetings/{meeting_id}/speakers/rename", status_code=status.HTTP_200_OK)
def rename_speaker(
    meeting_id: int,
    payload: SpeakerRenameRequest,
    db: Session = Depends(get_db),
) -> dict[str, int | str]:
    """Rename a speaker across all transcript segments and participants in a meeting."""
    meeting = db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    updated_count = 0
    for seg in meeting.transcript_segments:
        if seg.speaker_name == payload.old_name:
            seg.speaker_name = payload.new_name.strip()
            updated_count += 1

    for part in meeting.participants:
        if part.name == payload.old_name:
            part.name = payload.new_name.strip()

    db.commit()
    return {"renamed_segments": updated_count, "new_name": payload.new_name.strip()}


@router.post(
    "/segments/{segment_id}/comments",
    response_model=SegmentCommentRead,
    status_code=status.HTTP_201_CREATED,
)
def add_comment(
    segment_id: int,
    payload: SegmentCommentCreate,
    db: Session = Depends(get_db),
) -> SegmentCommentRead:
    """Attach a comment to a specific transcript segment."""
    seg = db.get(TranscriptSegment, segment_id)
    if not seg:
        raise HTTPException(status_code=404, detail="Transcript segment not found.")

    comment = SegmentComment(
        segment_id=seg.id,
        meeting_id=seg.meeting_id,
        author_name=payload.author_name.strip(),
        content=payload.content.strip(),
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return SegmentCommentRead.model_validate(comment)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(comment_id: int, db: Session = Depends(get_db)) -> Response:
    """Delete a segment comment."""
    comment = db.get(SegmentComment, comment_id)
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found.")
    db.delete(comment)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
