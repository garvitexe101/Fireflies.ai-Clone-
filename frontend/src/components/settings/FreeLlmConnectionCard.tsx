"use client";

import React, { useEffect, useState } from "react";
import { Cpu, ExternalLink, Save } from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import type { LLMStatusResponse } from "@/types/meeting";

type LlmProviderOption = "gemini" | "groq" | "openrouter" | "openai" | "local";

const PROVIDER_CARDS: {
  id: Exclude<LlmProviderOption, "openai">;
  title: string;
  tag: string;
  defaultModel: string;
  placeholder: string;
}[] = [
  {
    id: "gemini",
    title: "Gemini 3.5 Flash Lite",
    tag: "Connected Key / Free",
    defaultModel: "gemini-3.5-flash-lite",
    placeholder: "AQ... or AIza...",
  },
  {
    id: "groq",
    title: "Groq Llama 3.3 70B",
    tag: "Free Fast API",
    defaultModel: "llama-3.3-70b-versatile",
    placeholder: "gsk_...",
  },
  {
    id: "openrouter",
    title: "OpenRouter :free",
    tag: "Free Models",
    defaultModel: "meta-llama/llama-3.3-70b-instruct:free",
    placeholder: "sk-or-...",
  },
  {
    id: "local",
    title: "Local Grounded AI",
    tag: "No Key Needed",
    defaultModel: "fireflies-grounded-ai",
    placeholder: "",
  },
];

/**
 * Self-contained LLM connection card allowing runtime configuration and live testing
 * of free-tier cloud providers (Gemini, Groq, OpenRouter) or offline grounded fallback.
 */
export function FreeLlmConnectionCard() {
  const { toast } = useApp();
  const [llmStatus, setLlmStatus] = useState<LLMStatusResponse | null>(null);
  const [llmProvider, setLlmProvider] = useState<LlmProviderOption>("gemini");
  const [llmApiKey, setLlmApiKey] = useState("");
  const [llmModelInput, setLlmModelInput] = useState("gemini-3.5-flash-lite");
  const [savingLlm, setSavingLlm] = useState(false);

  useEffect(() => {
    api
      .getLlmStatus()
      .then((status) => {
        setLlmStatus(status);
        const firstConfigured = status.configured_providers[0];
        const chosen: LlmProviderOption =
          firstConfigured === "gemini" ||
          firstConfigured === "groq" ||
          firstConfigured === "openrouter" ||
          firstConfigured === "openai"
            ? firstConfigured
            : "gemini";
        setLlmProvider(chosen);
        const info = status.providers.find((p) => p.id === chosen);
        if (info) setLlmModelInput(info.current_model);
      })
      .catch(() => {});
  }, []);

  const handleSaveLlm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLlm(true);
    try {
      const updated = await api.configureLlm({
        provider: llmProvider,
        api_key: llmApiKey.trim(),
        model: llmModelInput.trim() || undefined,
        test_connection: true,
      });
      setLlmStatus(updated);
      setLlmApiKey("");
      if (updated.test_ok) {
        toast("LLM Connected", updated.test_message || "Free LLM model verified.");
      } else {
        toast("Check API Key", updated.test_message || "Connection test failed.", "error");
      }
    } catch (err) {
      toast(
        "LLM config failed",
        err instanceof Error ? err.message : "Could not save LLM key.",
        "error",
      );
    } finally {
      setSavingLlm(false);
    }
  };

  const selectedMeta = PROVIDER_CARDS.find((c) => c.id === llmProvider);
  const selectedStatus = llmStatus?.providers.find((p) => p.id === llmProvider);

  return (
    <section className="rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[var(--ff-text)] flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--ff-accent)]" />
            Free LLM Model Connection
          </h2>
          <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
            Connect your own free-tier API key for live AI Super Summaries, AI Skills, and AskFred
            Q&amp;A.
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
            llmStatus && llmStatus.active_provider !== "local"
              ? "bg-[#15B79E]/15 text-[#15B79E]"
              : "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
          }`}
        >
          Active:{" "}
          {llmStatus
            ? `${llmStatus.active_provider} (${llmStatus.active_model})`
            : "local grounded"}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {PROVIDER_CARDS.map((opt) => {
          const info = llmStatus?.providers.find((p) => p.id === opt.id);
          const active = llmProvider === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setLlmProvider(opt.id);
                setLlmModelInput(info?.current_model || opt.defaultModel);
              }}
              className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                active
                  ? "border-[var(--ff-accent)] bg-[var(--ff-lavender)]/50"
                  : "border-[var(--ff-border)] bg-[var(--ff-bg)] hover:border-[var(--ff-accent)]/40"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-[var(--ff-text)]">{opt.title}</span>
                {info?.is_configured && opt.id !== "local" ? (
                  <span className="w-2 h-2 rounded-full bg-[#15B79E]" title="Configured" />
                ) : null}
              </div>
              <p className="text-[10px] text-[var(--ff-accent)] font-medium mt-0.5">{opt.tag}</p>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSaveLlm}
        className="rounded-xl border border-[var(--ff-border)] bg-[var(--ff-bg)] p-4 space-y-3"
      >
        {llmProvider !== "local" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[var(--ff-text-muted)]">
                  API Key{" "}
                  {selectedStatus?.masked_key ? `(Saved: ${selectedStatus.masked_key})` : ""}
                </label>
                {selectedStatus?.signup_url ? (
                  <a
                    href={selectedStatus.signup_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ff-accent)] hover:underline"
                  >
                    Generate free key <ExternalLink className="w-3 h-3" />
                  </a>
                ) : null}
              </div>
              <input
                type="password"
                value={llmApiKey}
                onChange={(e) => setLlmApiKey(e.target.value)}
                placeholder={selectedMeta?.placeholder || "Paste API key..."}
                className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs text-[var(--ff-text)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1">
                Model ID
              </label>
              <input
                type="text"
                value={llmModelInput}
                onChange={(e) => setLlmModelInput(e.target.value)}
                className="w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] px-3 py-2 text-xs font-mono text-[var(--ff-text)]"
              />
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--ff-text-secondary)]">
            Local deterministic analyzer uses transcripts, regex task extraction, and keyword
            citations with zero external API calls.
          </p>
        )}

        {llmStatus?.test_message ? (
          <div
            className={`rounded-lg px-3 py-2 text-xs ${
              llmStatus.test_ok
                ? "bg-[#15B79E]/15 text-[#15B79E]"
                : "bg-[#FE5858]/15 text-[#FE5858]"
            }`}
          >
            {llmStatus.test_message}
          </div>
        ) : null}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingLlm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ff-accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {savingLlm
              ? "Testing Connection..."
              : llmProvider === "local"
                ? "Use Local Grounded AI"
                : "Save & Test Live Connection"}
          </button>
        </div>
      </form>
    </section>
  );
}
