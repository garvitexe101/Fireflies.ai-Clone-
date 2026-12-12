"""SQLAlchemy ORM models defining the Fireflies.ai replica SQLite schema."""

from datetime import datetime, timezone
from typing import Any
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Table,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


class User(Base):
    """Authenticated workspace user persisted in SQLite with Fireflies onboarding & preferences."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(80), default="Product Manager", nullable=False)
    job_title: Mapped[str | None] = mapped_column(String(120), nullable=True)
    avatar_color: Mapped[str] = mapped_column(String(32), default="#6938EF", nullable=False)
    auth_provider: Mapped[str] = mapped_column(String(32), default="email", nullable=False)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    tools_used: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    meeting_language: Mapped[str] = mapped_column(String(64), default="English (Global)", nullable=False)
    auto_join_rule: Mapped[str] = mapped_column(
        String(120), default="All calendar meetings with a web-conf link", nullable=False
    )
    recap_recipients: Mapped[str] = mapped_column(
        String(80), default="Everyone on the invite", nullable=False
    )
    referral_source: Mapped[str | None] = mapped_column(String(80), nullable=True)
    custom_vocabulary: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    notetaker_name: Mapped[str] = mapped_column(
        String(100), default="Fred (Fireflies Notetaker)", nullable=False
    )
    api_key: Mapped[str] = mapped_column(
        String(128), default="ff_live_demo_9f8a7c6b5d4e3f2a", nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


playlist_segments = Table(
    "playlist_segments",
    Base.metadata,
    Column("playlist_id", ForeignKey("playlists.id", ondelete="CASCADE"), primary_key=True),
    Column("segment_id", ForeignKey("transcript_segments.id", ondelete="CASCADE"), primary_key=True),
)


meeting_tags = Table(
    "meeting_tags",
    Base.metadata,
    Column("meeting_id", ForeignKey("meetings.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)


class Channel(Base):
    """Fireflies workspace channel (# My Meetings, # Sales Calls, private channels)."""

    __tablename__ = "channels"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_private: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    color: Mapped[str] = mapped_column(String(32), default="#6938EF", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    meetings: Mapped[list["Meeting"]] = relationship(back_populates="channel")


class Meeting(Base):
    """Core meeting entity linking channel, participants, transcript, summary, tasks, and AI outputs."""

    __tablename__ = "meetings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    meeting_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False, index=True
    )
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    platform: Mapped[str] = mapped_column(String(50), default="zoom", nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="completed", nullable=False)
    host_name: Mapped[str] = mapped_column(String(120), default="Alex Rivera", nullable=False)
    is_shared: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_starred: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    channel_id: Mapped[int | None] = mapped_column(
        ForeignKey("channels.id", ondelete="SET NULL"), nullable=True, index=True
    )
    audio_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    channel: Mapped["Channel | None"] = relationship(back_populates="meetings")
    participants: Mapped[list["Participant"]] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        order_by="Participant.id",
    )
    transcript_segments: Mapped[list["TranscriptSegment"]] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        order_by="TranscriptSegment.sequence_order, TranscriptSegment.start_time",
    )
    summary: Mapped["Summary | None"] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        uselist=False,
    )
    action_items: Mapped[list["ActionItem"]] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        order_by="ActionItem.id",
    )
    comments: Mapped[list["SegmentComment"]] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        order_by="SegmentComment.created_at",
    )
    tags: Mapped[list["Tag"]] = relationship(
        secondary=meeting_tags,
        back_populates="meetings",
        order_by="Tag.name",
    )
    skill_outputs: Mapped[list["SkillOutput"]] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        order_by="SkillOutput.created_at.desc()",
    )


class Participant(Base):
    """Meeting attendee with calculated talk time and avatar styling."""

    __tablename__ = "participants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    role: Mapped[str | None] = mapped_column(String(100), nullable=True)
    avatar_color: Mapped[str] = mapped_column(String(32), default="#6938EF", nullable=False)
    talk_time_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    meeting: Mapped["Meeting"] = relationship(back_populates="participants")


class TranscriptSegment(Base):
    """Timestamped speaker utterance inside a meeting transcript."""

    __tablename__ = "transcript_segments"
    __table_args__ = (
        Index("ix_segments_meeting_seq", "meeting_id", "sequence_order"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    speaker_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    start_time: Mapped[float] = mapped_column(Float, nullable=False)
    end_time: Mapped[float] = mapped_column(Float, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    is_highlighted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_soundbite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    soundbite_title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sequence_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    meeting: Mapped["Meeting"] = relationship(back_populates="transcript_segments")
    comments: Mapped[list["SegmentComment"]] = relationship(
        back_populates="segment",
        cascade="all, delete-orphan",
        order_by="SegmentComment.created_at",
    )


class Summary(Base):
    """AI Super Summary, chapters, keywords, structured notes, template, and star rating."""

    __tablename__ = "summaries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    overview: Mapped[str] = mapped_column(Text, default="", nullable=False)
    key_topics: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    keywords: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    notes: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    sentiment_score: Mapped[dict[str, Any]] = mapped_column(
        JSON,
        default=lambda: {"positive": 65, "neutral": 30, "negative": 5},
        nullable=False,
    )
    template_name: Mapped[str] = mapped_column(String(64), default="General Summary", nullable=False)
    user_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    generated_by: Mapped[str] = mapped_column(String(64), default="fireflies-ai", nullable=False)

    meeting: Mapped["Meeting"] = relationship(back_populates="summary")


class ActionItem(Base):
    """Actionable task extracted from or manually added to a meeting."""

    __tablename__ = "action_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    text: Mapped[str] = mapped_column(Text, nullable=False)
    assignee: Mapped[str | None] = mapped_column(String(120), nullable=True)
    due_date: Mapped[str | None] = mapped_column(String(50), nullable=True)
    priority: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    timestamp_ref: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    meeting: Mapped["Meeting"] = relationship(back_populates="action_items")


class SegmentComment(Base):
    """User comment / annotation attached to a specific transcript segment."""

    __tablename__ = "segment_comments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    segment_id: Mapped[int] = mapped_column(
        ForeignKey("transcript_segments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    author_name: Mapped[str] = mapped_column(String(120), default="Alex Rivera", nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    segment: Mapped["TranscriptSegment"] = relationship(back_populates="comments")
    meeting: Mapped["Meeting"] = relationship(back_populates="comments")


class Tag(Base):
    """Topic tag assignable across multiple meetings."""

    __tablename__ = "tags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    color: Mapped[str] = mapped_column(String(32), default="#6938EF", nullable=False)

    meetings: Mapped[list["Meeting"]] = relationship(
        secondary=meeting_tags,
        back_populates="tags",
    )


class TopicTracker(Base):
    """Custom Topic Tracker scanning meeting transcripts for tracked keywords/phrases."""

    __tablename__ = "topic_trackers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    keywords: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    color: Mapped[str] = mapped_column(String(32), default="#6938EF", nullable=False)
    enabled_for_team: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AISkill(Base):
    """Fireflies AI App / Skill prompt template runnable on any meeting."""

    __tablename__ = "ai_skills"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(String(300), nullable=False)
    category: Mapped[str] = mapped_column(String(64), default="General", nullable=False)
    prompt_template: Mapped[str] = mapped_column(Text, nullable=False)
    icon_color: Mapped[str] = mapped_column(String(32), default="#6938EF", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    usage_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    outputs: Mapped[list["SkillOutput"]] = relationship(
        back_populates="skill",
        cascade="all, delete-orphan",
    )


class Playlist(Base):
    """Curated collection of Fireflies soundbite clips."""

    __tablename__ = "playlists"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    access_level: Mapped[str] = mapped_column(
        String(64), default="Teammates & Anyone with Link", nullable=False
    )
    created_by: Mapped[str] = mapped_column(String(120), default="Alex Rivera", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    segments: Mapped[list["TranscriptSegment"]] = relationship(
        secondary=playlist_segments,
        order_by="TranscriptSegment.id",
    )


class SkillOutput(Base):
    """Persisted output generated by running an AI Skill against a meeting."""

    __tablename__ = "skill_outputs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_id: Mapped[int] = mapped_column(
        ForeignKey("ai_skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_name: Mapped[str] = mapped_column(String(100), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    meeting: Mapped["Meeting"] = relationship(back_populates="skill_outputs")
    skill: Mapped["AISkill"] = relationship(back_populates="outputs")
