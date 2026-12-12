"""Tags / Topic Channels endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Tag
from app.schemas import TagBase, TagRead

router = APIRouter(prefix="/api/tags", tags=["tags"])


@router.get("", response_model=list[TagRead])
def list_tags(db: Session = Depends(get_db)) -> list[TagRead]:
    """Return all tags with the number of associated meetings."""
    tags = db.scalars(select(Tag).options(joinedload(Tag.meetings)).order_by(Tag.name)).unique().all()
    return [
        TagRead(id=t.id, name=t.name, color=t.color, meeting_count=len(t.meetings))
        for t in tags
    ]


@router.post("", response_model=TagRead, status_code=status.HTTP_201_CREATED)
def create_tag(payload: TagBase, db: Session = Depends(get_db)) -> TagRead:
    """Create a new topic tag."""
    existing = db.scalar(select(Tag).where(Tag.name.ilike(payload.name.strip())))
    if existing:
        return TagRead(
            id=existing.id,
            name=existing.name,
            color=existing.color,
            meeting_count=len(existing.meetings),
        )
    tag = Tag(name=payload.name.strip(), color=payload.color)
    db.add(tag)
    db.commit()
    db.refresh(tag)
    return TagRead(id=tag.id, name=tag.name, color=tag.color, meeting_count=0)


@router.delete("/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(tag_id: int, db: Session = Depends(get_db)) -> Response:
    """Delete a topic tag."""
    tag = db.get(Tag, tag_id)
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found.")
    db.delete(tag)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
