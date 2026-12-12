"""Action items CRUD endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ActionItem, Meeting
from app.schemas import ActionItemCreate, ActionItemRead, ActionItemUpdate

router = APIRouter(prefix="/api", tags=["action-items"])


@router.post(
    "/meetings/{meeting_id}/action-items",
    response_model=ActionItemRead,
    status_code=status.HTTP_201_CREATED,
)
def create_action_item(
    meeting_id: int,
    payload: ActionItemCreate,
    db: Session = Depends(get_db),
) -> ActionItemRead:
    """Add an action item to a meeting."""
    meeting = db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found.")

    item = ActionItem(
        meeting_id=meeting_id,
        text=payload.text.strip(),
        assignee=payload.assignee.strip() if payload.assignee else None,
        due_date=payload.due_date,
        priority=payload.priority,
        is_completed=payload.is_completed,
        timestamp_ref=payload.timestamp_ref,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return ActionItemRead.model_validate(item)


@router.patch("/action-items/{item_id}", response_model=ActionItemRead)
def update_action_item(
    item_id: int,
    payload: ActionItemUpdate,
    db: Session = Depends(get_db),
) -> ActionItemRead:
    """Edit or toggle completion on an action item."""
    item = db.get(ActionItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found.")

    if payload.text is not None:
        item.text = payload.text.strip()
    if payload.assignee is not None:
        item.assignee = payload.assignee.strip() or None
    if payload.due_date is not None:
        item.due_date = payload.due_date or None
    if payload.priority is not None:
        item.priority = payload.priority
    if payload.is_completed is not None:
        item.is_completed = payload.is_completed
    if payload.timestamp_ref is not None:
        item.timestamp_ref = payload.timestamp_ref

    db.commit()
    db.refresh(item)
    return ActionItemRead.model_validate(item)


@router.delete("/action-items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_action_item(item_id: int, db: Session = Depends(get_db)) -> Response:
    """Delete an action item."""
    item = db.get(ActionItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found.")
    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
