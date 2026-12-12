"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Sparkles, Send, Clock, Loader2, Hash, Plug, Plus, X, Cpu } from "lucide-react";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { FormattedOutput } from "@/components/ui/FormattedOutput";
import type { AskFredCitation, MeetingListItem } from "@/types/meeting";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  citations?: AskFredCitation[];
  provider?: string;
}

interface AskConnector {
  id: string;
  name: string;
  endpoint: string;
  enabled: boolean;
}

export default function AskFredPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string>("all");
  const [selectedModel, setSelectedModel] = useState<string>("auto");
  const [connectors, setConnectors] = useState<AskConnector[]>([
    { id: "c-gdrive", name: "Google Drive Specs", endpoint: "gdrive://workspace", enabled: true },
    { id: "c-notion", name: "Notion Wiki", endpoint: "https://mcp.notion.so/sse", enabled: true },
    {
      id: "c-linear",
      name: "Linear Issues",
      endpoint: "https://mcp.linear.app/sse",
      enabled: false,
    },
  ]);
  const [connectorModalOpen, setConnectorModalOpen] = useState(false);
  const [newConnName, setNewConnName] = useState("");
  const [newConnUrl, setNewConnUrl] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content:
        "Welcome to AskFred! Query across all your meetings, toggle Knowledge Connectors, or press Ctrl+J anytime to focus the prompt.",
    },
  ]);

  useEffect(() => {
    api
      .listMeetings({ sort: "newest" })
      .then(setMeetings)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSend = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setInput("");
    setLoading(true);
    try {
      const providerOverride = selectedModel === "auto" ? undefined : selectedModel;
      const res =
        selectedMeetingId === "all"
          ? await api.askFredGlobal(q, providerOverride)
          : await api.askFred(Number(selectedMeetingId), q, providerOverride);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.answer,
          citations: res.citations,
          provider: res.provider,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "AskFred encountered an error querying the backend." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell pageTitle="AskFred">
      <div className="max-w-6xl mx-auto px-4 lg:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Context Selector Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
            Conversation Context
          </h2>
          <button
            onClick={() => setSelectedMeetingId("all")}
            className={`w-full text-left rounded-xl px-3 py-2.5 text-xs font-semibold flex items-center gap-2 cursor-pointer ${
              selectedMeetingId === "all"
                ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                : "hover:bg-[var(--ff-surface-muted)] text-[var(--ff-text)]"
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            All Workspace Meetings ({meetings.length})
          </button>

          <div className="space-y-1 max-h-[260px] overflow-y-auto pt-1 border-t border-[var(--ff-border)]">
            {meetings.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMeetingId(String(m.id))}
                className={`w-full text-left rounded-lg px-3 py-2 text-xs transition cursor-pointer ${
                  selectedMeetingId === String(m.id)
                    ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                    : "hover:bg-[var(--ff-bg)] text-[var(--ff-text-secondary)]"
                }`}
              >
                <p className="truncate">{m.title}</p>
              </button>
            ))}
          </div>

          {/* Knowledge & MCP Connectors */}
          <div className="pt-3 border-t border-[var(--ff-border)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ff-text-muted)]">
                MCP &amp; Connectors
              </span>
              <button
                type="button"
                onClick={() => setConnectorModalOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ff-accent)] hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Connector
              </button>
            </div>
            <div className="space-y-1.5">
              {connectors.map((conn) => (
                <button
                  key={conn.id}
                  type="button"
                  onClick={() =>
                    setConnectors((prev) =>
                      prev.map((c) => (c.id === conn.id ? { ...c, enabled: !c.enabled } : c)),
                    )
                  }
                  className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition cursor-pointer ${
                    conn.enabled
                      ? "border-[var(--ff-accent)]/40 bg-[var(--ff-lavender)]/40 text-[var(--ff-text)]"
                      : "border-[var(--ff-border)] bg-[var(--ff-bg)] text-[var(--ff-text-muted)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Plug className="w-3 h-3 shrink-0 text-[var(--ff-accent)]" />
                    <span className="truncate font-medium">{conn.name}</span>
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      conn.enabled
                        ? "bg-[#15B79E]/15 text-[#15B79E]"
                        : "bg-[var(--ff-surface-muted)] text-[var(--ff-text-muted)]"
                    }`}
                  >
                    {conn.enabled ? "Active" : "Off"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main AskFred Chat Workspace */}
        <div className="lg:col-span-8 rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] flex flex-col h-[calc(100vh-8.5rem)] min-h-[480px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--ff-border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[var(--ff-lavender)] text-[var(--ff-accent)] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-[var(--ff-text)]">AskFred AI</h2>
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--ff-surface-muted)] border border-[var(--ff-border)] text-[10px] font-mono text-[var(--ff-text-muted)]">
                    Ctrl+J
                  </kbd>
                </div>
                <p className="text-[11px] text-[var(--ff-text-muted)]">
                  {selectedMeetingId === "all"
                    ? "Searching across all recorded transcripts & action items"
                    : `Focused on: ${meetings.find((m) => String(m.id) === selectedMeetingId)?.title || "Meeting"}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ff-text-muted)]">
                <Cpu className="w-3.5 h-3.5 text-[var(--ff-accent)]" />
              </span>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="Select AI Model"
                className="rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ff-text)] cursor-pointer"
              >
                <option value="auto">Auto (Active Free Model)</option>
                <option value="gemini">Gemini 3.5 Flash Lite (Google AI)</option>
                <option value="groq">Groq Llama 3.3 70B (Free Key)</option>
                <option value="openrouter">OpenRouter Llama 3.3 (:free)</option>
                <option value="local">Built-in Grounded AI</option>
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-2xl p-4 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[var(--ff-accent)] text-white ml-12"
                    : "bg-[var(--ff-bg)] border border-[var(--ff-border)] text-[var(--ff-text)] mr-8"
                }`}
              >
                {msg.role === "assistant" ? (
                  <FormattedOutput content={msg.content} />
                ) : (
                  <p className="whitespace-pre-line">{msg.content}</p>
                )}
                {msg.provider ? (
                  <p className="mt-2 text-[10px] font-mono text-[var(--ff-text-muted)]">
                    Model: {msg.provider}
                  </p>
                ) : null}
                {msg.citations && msg.citations.length > 0 ? (
                  <div className="mt-3 pt-3 border-t border-[var(--ff-border)] grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {msg.citations.map((c, i) => (
                      <Link
                        key={`${c.segment_id}-${i}`}
                        href={`/meetings/${c.meeting_id || (selectedMeetingId === "all" ? 1 : selectedMeetingId)}?t=${Math.floor(c.start_time)}`}
                        className="rounded-xl bg-[var(--ff-surface)] p-2.5 border border-[var(--ff-border)] hover:border-[var(--ff-accent)] transition text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--ff-accent)]">
                          <span className="truncate">{c.meeting_title || c.speaker_name}</span>
                          <span className="font-mono shrink-0 ml-2">
                            <Clock className="w-3 h-3 inline mr-0.5" />
                            {formatTimestamp(c.start_time)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ff-text-muted)] line-clamp-2 mt-1">
                          <strong>{c.speaker_name}:</strong> {c.excerpt}
                        </p>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            {loading ? (
              <div className="flex items-center gap-2 text-xs text-[var(--ff-text-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--ff-accent)]" />
                AskFred is thinking...
              </div>
            ) : null}
          </div>

          <div className="p-4 border-t border-[var(--ff-border)] space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {[
                "What are my open action items?",
                "What did Marcus Chen say about Acme renewal?",
                "Summarize latency and SOC2 updates",
              ].map((chip) => (
                <button
                  key={chip}
                  onClick={() => handleSend(chip)}
                  className="px-3 py-1 rounded-full bg-[var(--ff-lavender)] hover:bg-[var(--ff-lavender-hover)] text-[var(--ff-accent)] text-xs font-medium cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything about your meetings... (Ctrl+J)"
                className="flex-1 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-4 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ff-accent)]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="px-4 py-2.5 rounded-xl bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white font-semibold text-sm disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                Ask
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Custom MCP Connector Modal */}
      {connectorModalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--ff-text)]">
                Add Custom MCP Connector
              </h3>
              <button
                type="button"
                onClick={() => setConnectorModalOpen(false)}
                className="p-1 rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newConnName.trim()) return;
                setConnectors((prev) => [
                  ...prev,
                  {
                    id: `c-${Date.now()}`,
                    name: newConnName.trim(),
                    endpoint: newConnUrl.trim() || "https://mcp.custom.internal/sse",
                    enabled: true,
                  },
                ]);
                setNewConnName("");
                setNewConnUrl("");
                setConnectorModalOpen(false);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-secondary)] mb-1">
                  Connector Name
                </label>
                <input
                  type="text"
                  required
                  value={newConnName}
                  onChange={(e) => setNewConnName(e.target.value)}
                  placeholder="e.g. Jira Product Backlog"
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-secondary)] mb-1">
                  MCP / SSE Endpoint URL
                </label>
                <input
                  type="url"
                  value={newConnUrl}
                  onChange={(e) => setNewConnUrl(e.target.value)}
                  placeholder="https://mcp.atlassian.com/v1/sse"
                  className="w-full rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] px-3 py-2 text-xs text-[var(--ff-text)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConnectorModalOpen(false)}
                  className="rounded-xl border border-[var(--ff-border)] px-3.5 py-2 text-xs font-semibold text-[var(--ff-text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--ff-accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Connect Source
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
