export type PlatformType = "zoom" | "google_meet" | "teams" | "upload" | "manual";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  job_title?: string | null;
  avatar_color: string;
  auth_provider: string;
  onboarding_completed: boolean;
  tools_used: string[];
  meeting_language: string;
  auto_join_rule: string;
  recap_recipients: string;
  referral_source?: string | null;
  custom_vocabulary: string[];
  notetaker_name: string;
  api_key: string;
  created_at: string;
}

export interface PlaylistSegmentItem {
  id: number;
  meeting_id: number;
  speaker_name: string;
  start_time: number;
  end_time: number;
  text: string;
  soundbite_title?: string | null;
}

export interface Playlist {
  id: number;
  name: string;
  description: string | null;
  access_level: string;
  created_by: string;
  created_at: string;
  segments: PlaylistSegmentItem[];
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export interface Channel {
  id: number;
  name: string;
  description: string | null;
  is_private: boolean;
  color: string;
  meeting_count: number;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
  meeting_count: number;
}

export interface TopicTracker {
  id: number;
  title: string;
  keywords: string[];
  color: string;
  enabled_for_team: boolean;
  hit_count: number;
}

export interface AISkill {
  id: number;
  name: string;
  description: string;
  category: string;
  prompt_template: string;
  icon_color: string;
  is_active: boolean;
  usage_count: number;
  created_at: string;
}

export interface SkillOutput {
  id: number;
  meeting_id: number;
  skill_id: number;
  skill_name: string;
  content: string;
  created_at: string;
  meeting_title?: string | null;
}

export interface Participant {
  id: number;
  meeting_id: number;
  name: string;
  email: string | null;
  role: string | null;
  avatar_color: string;
  talk_time_seconds: number;
}

export interface SegmentComment {
  id: number;
  segment_id: number;
  meeting_id: number;
  author_name: string;
  content: string;
  created_at: string;
}

export interface TranscriptSegment {
  id: number;
  meeting_id: number;
  speaker_name: string;
  start_time: number;
  end_time: number;
  text: string;
  is_highlighted: boolean;
  is_soundbite: boolean;
  soundbite_title: string | null;
  sequence_order: number;
  comments: SegmentComment[];
}

export interface KeyTopicItem {
  title: string;
  start_time: number;
  end_time: number;
  summary: string;
}

export interface NoteSection {
  topic: string;
  points: string[];
}

export interface SentimentScore {
  positive: number;
  neutral: number;
  negative: number;
}

export interface Summary {
  id: number;
  meeting_id: number;
  overview: string;
  key_topics: KeyTopicItem[];
  keywords: string[];
  notes: NoteSection[];
  sentiment_score: SentimentScore;
  template_name: string;
  user_rating: number | null;
  generated_by: string;
}

export interface ActionItem {
  id: number;
  meeting_id: number;
  text: string;
  assignee: string | null;
  due_date: string | null;
  priority: "low" | "medium" | "high";
  is_completed: boolean;
  timestamp_ref: number | null;
  created_at: string;
}

export interface GlobalTaskItem extends ActionItem {
  meeting_title: string;
  meeting_date: string;
  platform: string;
}

export interface MeetingListItem {
  id: number;
  title: string;
  description: string | null;
  meeting_date: string;
  duration_seconds: number;
  platform: PlatformType | string;
  status: string;
  host_name: string;
  is_shared: boolean;
  is_starred: boolean;
  channel_id: number | null;
  channel_name: string | null;
  participants: Participant[];
  tags: Tag[];
  summary_preview: string;
  action_items_total: number;
  action_items_completed: number;
  segment_count: number;
  soundbite_count: number;
  created_at: string;
  updated_at: string;
}

export interface MeetingDetail {
  id: number;
  title: string;
  description: string | null;
  meeting_date: string;
  duration_seconds: number;
  platform: PlatformType | string;
  status: string;
  host_name: string;
  is_shared: boolean;
  is_starred: boolean;
  channel_id: number | null;
  channel: Channel | null;
  audio_url: string | null;
  participants: Participant[];
  tags: Tag[];
  transcript_segments: TranscriptSegment[];
  summary: Summary | null;
  action_items: ActionItem[];
  skill_outputs: SkillOutput[];
  created_at: string;
  updated_at: string;
}

export interface SearchSegmentMatch {
  segment_id: number;
  speaker_name: string;
  start_time: floatOrNumber;
  text: string;
}

type floatOrNumber = number;

export interface GlobalSearchHit {
  meeting_id: number;
  meeting_title: string;
  meeting_date: string;
  duration_seconds: number;
  platform: string;
  participants: string[];
  matched_in: string[];
  snippet: string;
  matching_segments: SearchSegmentMatch[];
}

export interface AskFredCitation {
  meeting_id?: number | null;
  meeting_title?: string | null;
  segment_id: number;
  speaker_name: string;
  start_time: number;
  excerpt: string;
}

export interface AskFredResponse {
  answer: string;
  citations: AskFredCitation[];
  provider: string;
}

export interface SpeakerAnalyticsItem {
  name: string;
  avatar_color: string;
  conversations: number;
  prev_conversations: number;
  conversations_delta_pct: number;
  talk_time_seconds: number;
  prev_talk_time_seconds: number;
  talk_time_delta_pct: number;
  word_count: number;
  avg_wpm: number;
}

export interface TopicTrackerHitStat {
  tracker_id: number;
  title: string;
  color: string;
  keywords: string[];
  mention_count: number;
  meeting_count: number;
  delta_pct: number;
}

export interface AnalyticsOverview {
  total_conversations: number;
  total_conversations_delta: number;
  avg_conversations_per_teammate: number;
  avg_conversations_delta: number;
  total_duration_seconds: number;
  total_duration_delta: number;
  avg_duration_seconds: number;
  avg_duration_delta: number;
  total_questions_asked: number;
  questions_delta: number;
  total_filler_words: number;
  fillers_delta: number;
  total_monologues: number;
  monologues_delta: number;
  longest_monologue_seconds: number;
  longest_monologue_delta: number;
  sentiment_average: SentimentScore;
  speaker_stats: SpeakerAnalyticsItem[];
  topic_tracker_stats: TopicTrackerHitStat[];
}

export interface LLMProviderInfo {
  id: "gemini" | "groq" | "openrouter" | "openai" | "local";
  label: string;
  default_model: string;
  current_model: string;
  signup_url: string;
  free_tier_note: string;
  is_configured: boolean;
  masked_key?: string | null;
}

export interface LLMConfigPayload {
  provider: "auto" | "gemini" | "groq" | "openrouter" | "openai" | "local";
  api_key?: string;
  model?: string;
  test_connection?: boolean;
}

export interface LLMStatusResponse {
  preferred_provider: string;
  active_provider: string;
  active_model: string;
  configured_providers: string[];
  providers: LLMProviderInfo[];
  test_ok?: boolean | null;
  test_message?: string | null;
}
