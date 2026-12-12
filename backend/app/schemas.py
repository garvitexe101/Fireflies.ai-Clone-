"""Pydantic v2 request and response schemas for the Fireflies.ai replica."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


# ---------- Auth & Users ----------

class UserRead(BaseModel):
    id: int
    name: str
    email: str
    role: str
    job_title: str | None = None
    avatar_color: str
    auth_provider: str
    onboarding_completed: bool
    tools_used: list[str] = Field(default_factory=list)
    meeting_language: str
    auto_join_rule: str
    recap_recipients: str
    referral_source: str | None = None
    custom_vocabulary: list[str] = Field(default_factory=list)
    notetaker_name: str
    api_key: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class OAuthDemoRequest(BaseModel):
    provider: Literal["demo", "sso"] = "demo"
    email: str | None = None
    name: str | None = None


class OnboardingRequest(BaseModel):
    role: str = Field(..., min_length=1, max_length=80)
    job_title: str | None = None
    tools_used: list[str] = Field(default_factory=list)
    auto_join_rule: str = "All calendar meetings with a web-conf link"
    recap_recipients: str = "Everyone on the invite"
    meeting_language: str = "English (Global)"
    referral_source: str | None = None
    invited_emails: list[str] = Field(default_factory=list)


class UserPreferencesUpdate(BaseModel):
    name: str | None = None
    role: str | None = None
    meeting_language: str | None = None
    auto_join_rule: str | None = None
    recap_recipients: str | None = None
    notetaker_name: str | None = None
    custom_vocabulary: list[str] | None = None
    regenerate_api_key: bool = False


class AuthResponse(BaseModel):
    user: UserRead
    token: str


# ---------- Shared / Nested Value Objects ----------

class KeyTopicItem(BaseModel):
    title: str
    start_time: float = 0.0
    end_time: float = 0.0
    summary: str = ""


class NoteSection(BaseModel):
    topic: str
    points: list[str] = Field(default_factory=list)


class SentimentScore(BaseModel):
    positive: int = 65
    neutral: int = 30
    negative: int = 5


# ---------- Channels ----------

class ChannelCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: str | None = None
    is_private: bool = False
    color: str = "#6938EF"


class ChannelRead(BaseModel):
    id: int
    name: str
    description: str | None
    is_private: bool
    color: str
    meeting_count: int = 0
    model_config = ConfigDict(from_attributes=True)


# ---------- Tags ----------

class TagBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=64)
    color: str = Field(default="#6938EF", max_length=32)


class TagRead(TagBase):
    id: int
    meeting_count: int = 0
    model_config = ConfigDict(from_attributes=True)


# ---------- Topic Trackers ----------

class TopicTrackerCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=80)
    keywords: list[str] = Field(..., min_length=1)
    color: str = "#6938EF"
    enabled_for_team: bool = True


class TopicTrackerRead(BaseModel):
    id: int
    title: str
    keywords: list[str]
    color: str
    enabled_for_team: bool
    hit_count: int = 0
    model_config = ConfigDict(from_attributes=True)


# ---------- AI Skills & Outputs ----------

class AISkillCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1, max_length=300)
    category: str = Field(default="Custom", max_length=64)
    prompt_template: str = Field(..., min_length=1)
    icon_color: str = "#6938EF"


class AISkillUpdate(BaseModel):
    is_active: bool | None = None
    name: str | None = None
    description: str | None = None
    prompt_template: str | None = None


class AISkillRead(BaseModel):
    id: int
    name: str
    description: str
    category: str
    prompt_template: str
    icon_color: str
    is_active: bool
    usage_count: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class SkillOutputRead(BaseModel):
    id: int
    meeting_id: int
    skill_id: int
    skill_name: str
    content: str
    created_at: datetime
    meeting_title: str | None = None
    model_config = ConfigDict(from_attributes=True)


# ---------- Participants ----------

class ParticipantBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str | None = None
    role: str | None = None
    avatar_color: str = "#6938EF"
    talk_time_seconds: int = 0


class ParticipantRead(ParticipantBase):
    id: int
    meeting_id: int
    model_config = ConfigDict(from_attributes=True)


# ---------- Segment Comments ----------

class SegmentCommentCreate(BaseModel):
    author_name: str = Field(default="Alex Rivera", min_length=1, max_length=120)
    content: str = Field(..., min_length=1, max_length=2000)


class SegmentCommentRead(BaseModel):
    id: int
    segment_id: int
    meeting_id: int
    author_name: str
    content: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ---------- Transcript Segments ----------

class TranscriptSegmentInput(BaseModel):
    speaker_name: str = Field(..., min_length=1, max_length=120)
    start_time: float = Field(ge=0.0)
    end_time: float = Field(ge=0.0)
    text: str = Field(..., min_length=1)
    is_highlighted: bool = False
    is_soundbite: bool = False
    soundbite_title: str | None = None


class TranscriptSegmentUpdate(BaseModel):
    speaker_name: str | None = Field(default=None, min_length=1, max_length=120)
    text: str | None = Field(default=None, min_length=1)
    is_highlighted: bool | None = None
    is_soundbite: bool | None = None
    soundbite_title: str | None = None


class SpeakerRenameRequest(BaseModel):
    old_name: str = Field(..., min_length=1, max_length=120)
    new_name: str = Field(..., min_length=1, max_length=120)


class FindReplaceRequest(BaseModel):
    find_text: str = Field(..., min_length=1)
    replace_text: str = Field(..., min_length=0)
    case_sensitive: bool = False


class TranscriptSegmentRead(BaseModel):
    id: int
    meeting_id: int
    speaker_name: str
    start_time: float
    end_time: float
    text: str
    is_highlighted: bool
    is_soundbite: bool
    soundbite_title: str | None
    sequence_order: int
    comments: list[SegmentCommentRead] = Field(default_factory=list)
    model_config = ConfigDict(from_attributes=True)


# ---------- Summary ----------

class SummaryUpdate(BaseModel):
    overview: str | None = None
    key_topics: list[KeyTopicItem] | None = None
    keywords: list[str] | None = None
    notes: list[NoteSection] | None = None
    template_name: str | None = None
    user_rating: int | None = Field(default=None, ge=1, le=5)


class SummaryRead(BaseModel):
    id: int
    meeting_id: int
    overview: str
    key_topics: list[KeyTopicItem] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)
    notes: list[NoteSection] = Field(default_factory=list)
    sentiment_score: SentimentScore = Field(default_factory=SentimentScore)
    template_name: str = "General Summary"
    user_rating: int | None = None
    generated_by: str
    model_config = ConfigDict(from_attributes=True)


# ---------- Action Items ----------

class ActionItemCreate(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)
    assignee: str | None = Field(default=None, max_length=120)
    due_date: str | None = Field(default=None, max_length=50)
    priority: Literal["low", "medium", "high"] = "medium"
    is_completed: bool = False
    timestamp_ref: float | None = None


class ActionItemUpdate(BaseModel):
    text: str | None = Field(default=None, min_length=1, max_length=1000)
    assignee: str | None = Field(default=None, max_length=120)
    due_date: str | None = Field(default=None, max_length=50)
    priority: Literal["low", "medium", "high"] | None = None
    is_completed: bool | None = None
    timestamp_ref: float | None = None


class ActionItemRead(BaseModel):
    id: int
    meeting_id: int
    text: str
    assignee: str | None
    due_date: str | None
    priority: str
    is_completed: bool
    timestamp_ref: float | None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class GlobalTaskItem(ActionItemRead):
    meeting_title: str
    meeting_date: datetime
    platform: str


# ---------- Meetings ----------

class MeetingCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    meeting_date: datetime | None = None
    duration_seconds: int | None = Field(default=None, ge=0)
    platform: Literal["zoom", "google_meet", "teams", "upload", "manual"] = "manual"
    host_name: str = "Alex Rivera"
    is_shared: bool = False
    channel_id: int | None = None
    participants: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    raw_transcript: str | None = None
    segments: list[TranscriptSegmentInput] = Field(default_factory=list)
    auto_generate_summary: bool = True


class MeetingUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    meeting_date: datetime | None = None
    duration_seconds: int | None = Field(default=None, ge=0)
    platform: Literal["zoom", "google_meet", "teams", "upload", "manual"] | None = None
    channel_id: int | None = None
    is_shared: bool | None = None
    is_starred: bool | None = None
    participants: list[str] | None = None
    tags: list[str] | None = None


class MeetingListItem(BaseModel):
    id: int
    title: str
    description: str | None
    meeting_date: datetime
    duration_seconds: int
    platform: str
    status: str
    host_name: str
    is_shared: bool
    is_starred: bool
    channel_id: int | None
    channel_name: str | None = None
    participants: list[ParticipantRead] = Field(default_factory=list)
    tags: list[TagRead] = Field(default_factory=list)
    summary_preview: str = ""
    action_items_total: int = 0
    action_items_completed: int = 0
    segment_count: int = 0
    soundbite_count: int = 0
    created_at: datetime
    updated_at: datetime


class MeetingDetail(BaseModel):
    id: int
    title: str
    description: str | None
    meeting_date: datetime
    duration_seconds: int
    platform: str
    status: str
    host_name: str
    is_shared: bool
    is_starred: bool
    channel_id: int | None
    channel: ChannelRead | None = None
    audio_url: str | None
    participants: list[ParticipantRead] = Field(default_factory=list)
    tags: list[TagRead] = Field(default_factory=list)
    transcript_segments: list[TranscriptSegmentRead] = Field(default_factory=list)
    summary: SummaryRead | None = None
    action_items: list[ActionItemRead] = Field(default_factory=list)
    skill_outputs: list[SkillOutputRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ---------- Global Search, AskFred & Analytics ----------

class SearchSegmentMatch(BaseModel):
    segment_id: int
    speaker_name: str
    start_time: float
    text: str


class GlobalSearchHit(BaseModel):
    meeting_id: int
    meeting_title: str
    meeting_date: datetime
    duration_seconds: int
    platform: str
    participants: list[str] = Field(default_factory=list)
    matched_in: list[str] = Field(default_factory=list)
    snippet: str = ""
    matching_segments: list[SearchSegmentMatch] = Field(default_factory=list)


class AskFredRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1500)
    provider: str | None = None


class AskFredCitation(BaseModel):
    meeting_id: int | None = None
    meeting_title: str | None = None
    segment_id: int
    speaker_name: str
    start_time: float
    excerpt: str


class AskFredResponse(BaseModel):
    answer: str
    citations: list[AskFredCitation] = Field(default_factory=list)
    provider: str = "askfred-grounded-ai"


class PlaylistCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str | None = None
    access_level: str = "Teammates & Anyone with Link"


class PlaylistSegmentItem(BaseModel):
    id: int
    meeting_id: int
    speaker_name: str
    start_time: float
    end_time: float
    text: str
    soundbite_title: str | None = None
    model_config = ConfigDict(from_attributes=True)


class PlaylistRead(BaseModel):
    id: int
    name: str
    description: str | None
    access_level: str
    created_by: str
    created_at: datetime
    segments: list[PlaylistSegmentItem] = Field(default_factory=list)
    model_config = ConfigDict(from_attributes=True)


class SpeakerAnalyticsItem(BaseModel):
    name: str
    avatar_color: str
    conversations: int
    prev_conversations: int
    conversations_delta_pct: int
    talk_time_seconds: int
    prev_talk_time_seconds: int
    talk_time_delta_pct: int
    word_count: int
    avg_wpm: int


class TopicTrackerHitStat(BaseModel):
    tracker_id: int
    title: str
    color: str
    keywords: list[str]
    mention_count: int
    meeting_count: int
    delta_pct: int = 14


class AnalyticsOverview(BaseModel):
    total_conversations: int
    total_conversations_delta: int
    avg_conversations_per_teammate: float
    avg_conversations_delta: int
    total_duration_seconds: int
    total_duration_delta: int
    avg_duration_seconds: int
    avg_duration_delta: int
    total_questions_asked: int
    questions_delta: int
    total_filler_words: int
    fillers_delta: int
    total_monologues: int
    monologues_delta: int
    longest_monologue_seconds: int
    longest_monologue_delta: int
    sentiment_average: SentimentScore
    speaker_stats: list[SpeakerAnalyticsItem]
    topic_tracker_stats: list[TopicTrackerHitStat]


class LLMProviderInfo(BaseModel):
    id: Literal["gemini", "groq", "openrouter", "openai", "local"]
    label: str
    default_model: str
    current_model: str
    signup_url: str
    free_tier_note: str
    is_configured: bool
    masked_key: str | None = None


class LLMConfigRequest(BaseModel):
    provider: Literal["auto", "gemini", "groq", "openrouter", "openai", "local"] = "gemini"
    api_key: str = ""
    model: str | None = None
    test_connection: bool = True


class LLMStatusResponse(BaseModel):
    preferred_provider: str
    active_provider: str
    active_model: str
    configured_providers: list[str] = Field(default_factory=list)
    providers: list[LLMProviderInfo] = Field(default_factory=list)
    test_ok: bool | None = None
    test_message: str | None = None
