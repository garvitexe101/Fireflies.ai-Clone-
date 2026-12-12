import type {
  AISkill,
  ActionItem,
  AnalyticsOverview,
  AskFredResponse,
  AuthResponse,
  AuthUser,
  Channel,
  GlobalSearchHit,
  GlobalTaskItem,
  LLMConfigPayload,
  LLMStatusResponse,
  MeetingDetail,
  MeetingListItem,
  PlatformType,
  Playlist,
  SegmentComment,
  SkillOutput,
  Summary,
  Tag,
  TopicTracker,
  TranscriptSegment,
} from "@/types/meeting";

// Route browser requests through Next.js same-origin /api/* proxy so HTTPOnly cookies
// are shared seamlessly between FastAPI and Next.js Edge Middleware.
const API_BASE = "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth/")) {
      window.location.href = "/login";
    }
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export interface ListMeetingsParams {
  search?: string;
  participant?: string;
  tag?: string;
  channel_id?: number;
  scope?: "my" | "shared" | "uploads" | "all";
  platform?: string;
  date_from?: string;
  date_to?: string;
  sort?: "newest" | "oldest" | "duration" | "title";
}

export const api = {
  // ---------- Auth ----------
  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  oauthDemo(payload: {
    provider: "demo" | "sso";
    email?: string;
    name?: string;
  }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/auth/oauth-demo", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  completeOnboarding(payload: {
    role: string;
    job_title?: string;
    tools_used: string[];
    auto_join_rule: string;
    recap_recipients: string;
    meeting_language: string;
    referral_source?: string;
    invited_emails?: string[];
  }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/auth/onboarding", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updatePreferences(payload: {
    name?: string;
    role?: string;
    meeting_language?: string;
    auto_join_rule?: string;
    recap_recipients?: string;
    notetaker_name?: string;
    custom_vocabulary?: string[];
    regenerate_api_key?: boolean;
  }): Promise<AuthUser> {
    return request<AuthUser>("/api/auth/preferences", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ status: string }> {
    return request<{ status: string }>("/api/auth/logout", { method: "POST" });
  },

  me(): Promise<AuthUser> {
    return request<AuthUser>("/api/auth/me");
  },

  listMeetings(params: ListMeetingsParams = {}): Promise<MeetingListItem[]> {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
    });
    const qs = sp.toString();
    return request<MeetingListItem[]>(`/api/meetings${qs ? `?${qs}` : ""}`);
  },

  globalSearch(query: string): Promise<GlobalSearchHit[]> {
    return request<GlobalSearchHit[]>(`/api/meetings/search?q=${encodeURIComponent(query)}`);
  },

  getMeeting(id: number): Promise<MeetingDetail> {
    return request<MeetingDetail>(`/api/meetings/${id}`);
  },

  createMeeting(payload: {
    title: string;
    description?: string;
    meeting_date?: string;
    duration_seconds?: number;
    platform: PlatformType;
    channel_id?: number;
    participants: string[];
    tags: string[];
    raw_transcript?: string;
    auto_generate_summary?: boolean;
  }): Promise<MeetingDetail> {
    return request<MeetingDetail>("/api/meetings", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  uploadMeetingFile(formData: FormData): Promise<MeetingDetail> {
    return request<MeetingDetail>("/api/meetings/upload", {
      method: "POST",
      body: formData,
    });
  },

  updateMeeting(
    id: number,
    payload: {
      title?: string;
      description?: string;
      meeting_date?: string;
      platform?: PlatformType;
      channel_id?: number;
      is_shared?: boolean;
      is_starred?: boolean;
      participants?: string[];
      tags?: string[];
    },
  ): Promise<MeetingDetail> {
    return request<MeetingDetail>(`/api/meetings/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteMeeting(id: number): Promise<void> {
    return request<void>(`/api/meetings/${id}`, { method: "DELETE" });
  },

  findAndReplace(
    meetingId: number,
    payload: { find_text: string; replace_text: string; case_sensitive?: boolean },
  ): Promise<{ replaced_segments: number }> {
    return request<{ replaced_segments: number }>(`/api/meetings/${meetingId}/find-replace`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateSummary(
    meetingId: number,
    payload: {
      overview?: string;
      keywords?: string[];
      template_name?: string;
      user_rating?: number;
    },
  ): Promise<Summary> {
    return request<Summary>(`/api/meetings/${meetingId}/summary`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  regenerateSummary(meetingId: number, templateName = "General Summary"): Promise<Summary> {
    return request<Summary>(
      `/api/meetings/${meetingId}/summary/regenerate?template_name=${encodeURIComponent(templateName)}`,
      { method: "POST" },
    );
  },

  askFred(meetingId: number, question: string, provider?: string): Promise<AskFredResponse> {
    return request<AskFredResponse>(`/api/meetings/${meetingId}/ask`, {
      method: "POST",
      body: JSON.stringify({ question, provider }),
    });
  },

  askFredGlobal(question: string, provider?: string): Promise<AskFredResponse> {
    return request<AskFredResponse>("/api/ask", {
      method: "POST",
      body: JSON.stringify({ question, provider }),
    });
  },

  runSkill(meetingId: number, skillId: number): Promise<SkillOutput> {
    return request<SkillOutput>(`/api/meetings/${meetingId}/skills/${skillId}/run`, {
      method: "POST",
    });
  },

  exportUrl(meetingId: number, format: "md" | "txt"): string {
    return `${API_BASE}/api/meetings/${meetingId}/export?format=${format}`;
  },

  addSegment(
    meetingId: number,
    payload: { speaker_name: string; start_time: number; end_time: number; text: string },
  ): Promise<TranscriptSegment> {
    return request<TranscriptSegment>(`/api/meetings/${meetingId}/segments`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateSegment(
    segmentId: number,
    payload: {
      speaker_name?: string;
      text?: string;
      is_highlighted?: boolean;
      is_soundbite?: boolean;
      soundbite_title?: string | null;
    },
  ): Promise<TranscriptSegment> {
    return request<TranscriptSegment>(`/api/segments/${segmentId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  renameSpeaker(meetingId: number, oldName: string, newName: string): Promise<void> {
    return request<void>(`/api/meetings/${meetingId}/speakers/rename`, {
      method: "POST",
      body: JSON.stringify({ old_name: oldName, new_name: newName }),
    });
  },

  addComment(
    segmentId: number,
    payload: { author_name: string; content: string },
  ): Promise<SegmentComment> {
    return request<SegmentComment>(`/api/segments/${segmentId}/comments`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteComment(commentId: number): Promise<void> {
    return request<void>(`/api/comments/${commentId}`, { method: "DELETE" });
  },

  createActionItem(
    meetingId: number,
    payload: {
      text: string;
      assignee?: string;
      due_date?: string;
      priority?: "low" | "medium" | "high";
      timestamp_ref?: number;
    },
  ): Promise<ActionItem> {
    return request<ActionItem>(`/api/meetings/${meetingId}/action-items`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateActionItem(
    itemId: number,
    payload: {
      text?: string;
      assignee?: string;
      due_date?: string;
      priority?: "low" | "medium" | "high";
      is_completed?: boolean;
    },
  ): Promise<ActionItem> {
    return request<ActionItem>(`/api/action-items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteActionItem(itemId: number): Promise<void> {
    return request<void>(`/api/action-items/${itemId}`, { method: "DELETE" });
  },

  listTags(): Promise<Tag[]> {
    return request<Tag[]>("/api/tags");
  },

  createTag(name: string, color?: string): Promise<Tag> {
    return request<Tag>("/api/tags", {
      method: "POST",
      body: JSON.stringify({ name, color: color || "#6938EF" }),
    });
  },

  listChannels(): Promise<Channel[]> {
    return request<Channel[]>("/api/channels");
  },

  createChannel(payload: {
    name: string;
    description?: string;
    is_private?: boolean;
  }): Promise<Channel> {
    return request<Channel>("/api/channels", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listTopicTrackers(): Promise<TopicTracker[]> {
    return request<TopicTracker[]>("/api/topic-trackers");
  },

  createTopicTracker(payload: {
    title: string;
    keywords: string[];
    color?: string;
    enabled_for_team?: boolean;
  }): Promise<TopicTracker> {
    return request<TopicTracker>("/api/topic-trackers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteTopicTracker(id: number): Promise<void> {
    return request<void>(`/api/topic-trackers/${id}`, { method: "DELETE" });
  },

  listSkills(): Promise<AISkill[]> {
    return request<AISkill[]>("/api/skills");
  },

  createSkill(payload: {
    name: string;
    description: string;
    category: string;
    prompt_template: string;
    icon_color?: string;
  }): Promise<AISkill> {
    return request<AISkill>("/api/skills", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateSkill(
    id: number,
    payload: { is_active?: boolean; name?: string; description?: string; prompt_template?: string },
  ): Promise<AISkill> {
    return request<AISkill>(`/api/skills/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  listSkillOutputs(): Promise<SkillOutput[]> {
    return request<SkillOutput[]>("/api/skill-outputs");
  },

  listAllTasks(): Promise<GlobalTaskItem[]> {
    return request<GlobalTaskItem[]>("/api/tasks");
  },

  getAnalytics(params?: {
    days?: number;
    speaker?: string;
    channel_id?: number;
  }): Promise<AnalyticsOverview> {
    const sp = new URLSearchParams();
    if (params?.days) sp.set("days", String(params.days));
    if (params?.speaker) sp.set("speaker", params.speaker);
    if (params?.channel_id) sp.set("channel_id", String(params.channel_id));
    const qs = sp.toString();
    return request<AnalyticsOverview>(`/api/analytics${qs ? `?${qs}` : ""}`);
  },

  listPlaylists(): Promise<Playlist[]> {
    return request<Playlist[]>("/api/playlists");
  },

  createPlaylist(payload: {
    name: string;
    description?: string;
    access_level?: string;
  }): Promise<Playlist> {
    return request<Playlist>("/api/playlists", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  addSegmentToPlaylist(playlistId: number, segmentId: number): Promise<Playlist> {
    return request<Playlist>(`/api/playlists/${playlistId}/segments/${segmentId}`, {
      method: "POST",
    });
  },

  removeSegmentFromPlaylist(playlistId: number, segmentId: number): Promise<Playlist> {
    return request<Playlist>(`/api/playlists/${playlistId}/segments/${segmentId}`, {
      method: "DELETE",
    });
  },

  deletePlaylist(playlistId: number): Promise<void> {
    return request<void>(`/api/playlists/${playlistId}`, { method: "DELETE" });
  },

  getLlmStatus(): Promise<LLMStatusResponse> {
    return request<LLMStatusResponse>("/api/llm/status");
  },

  configureLlm(payload: LLMConfigPayload): Promise<LLMStatusResponse> {
    return request<LLMStatusResponse>("/api/llm/configure", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
