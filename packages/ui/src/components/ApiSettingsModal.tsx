import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Eye, EyeOff, KeyRound, Trash2, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { updateLlmConfig } from "../api/client";
import type { LlmConfigStatus, LlmProviderPreference } from "../types";
import { Badge, Button } from "./beui";

interface ApiSettingsModalProps {
  open: boolean;
  onClose: () => void;
  config?: LlmConfigStatus;
}

const PROVIDER_OPTIONS: {
  value: LlmProviderPreference;
  label: string;
  description: string;
}[] = [
  {
    value: "auto",
    label: "Auto",
    description: "Anthropic -> OpenAI -> Deterministic fallback",
  },
  {
    value: "anthropic",
    label: "Anthropic",
    description: "Use Claude via ANTHROPIC_API_KEY",
  },
  {
    value: "openai",
    label: "OpenAI",
    description: "Use GPT via OPENAI_API_KEY",
  },
  {
    value: "mock",
    label: "Mock",
    description: "Deterministic rule-based evaluator (no API calls)",
  },
];

export function ApiSettingsModal({
  open,
  onClose,
  config,
}: ApiSettingsModalProps) {
  const queryClient = useQueryClient();

  const [provider, setProvider] = useState<LlmProviderPreference>("auto");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [anthropicModel, setAnthropicModel] = useState("claude-3-5-sonnet-latest");
  const [openaiModel, setOpenaiModel] = useState("gpt-4o-mini");
  const [showAnthropicKey, setShowAnthropicKey] = useState(false);
  const [showOpenaiKey, setShowOpenaiKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!open || !config) return;
    setProvider(config.provider);
    setAnthropicModel(config.anthropicModel);
    setOpenaiModel(config.openaiModel);
    setAnthropicKey("");
    setOpenaiKey("");
    setSavedNotice(false);
  }, [open, config]);

  const saveMutation = useMutation({
    mutationFn: updateLlmConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["llm-config"] });
      setAnthropicKey("");
      setOpenaiKey("");
      setSavedNotice(true);
    },
  });

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      provider,
      ...(anthropicKey.trim() ? { anthropicApiKey: anthropicKey.trim() } : {}),
      ...(openaiKey.trim() ? { openaiApiKey: openaiKey.trim() } : {}),
      anthropicModel: anthropicModel.trim() || undefined,
      openaiModel: openaiModel.trim() || undefined,
    });
  };

  const handleClearKey = (target: "anthropic" | "openai") => {
    saveMutation.mutate(
      target === "anthropic" ? { anthropicApiKey: "" } : { openaiApiKey: "" },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              API &amp; Model Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-300">
              Active Provider Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PROVIDER_OPTIONS.map((opt) => {
                const active = provider === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setProvider(opt.value)}
                    className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-indigo-500/70 bg-indigo-950/30 text-zinc-100"
                        : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      {opt.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Anthropic */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200">
                Anthropic API
              </span>
              <div className="flex items-center gap-1.5">
                {config?.anthropicConfigured ? (
                  <>
                    <Badge tone="aligned">
                      Configured ({config.anthropicSource})
                    </Badge>
                    {config.anthropicSource === "ui" && (
                      <button
                        type="button"
                        onClick={() => handleClearKey("anthropic")}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-rose-400 cursor-pointer"
                        title="Clear UI-saved Anthropic key"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                ) : (
                  <Badge tone="neutral">Not set</Badge>
                )}
              </div>
            </div>

            {config?.anthropicKeyPreview && (
              <div className="text-[11px] font-mono text-zinc-400">
                Current key: {config.anthropicKeyPreview}
              </div>
            )}

            <div className="relative">
              <input
                type={showAnthropicKey ? "text" : "password"}
                value={anthropicKey}
                onChange={(e) => setAnthropicKey(e.target.value)}
                placeholder={
                  config?.anthropicConfigured
                    ? "Enter new key to replace current..."
                    : "sk-ant-..."
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 pr-9 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowAnthropicKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                aria-label="Toggle Anthropic key visibility"
              >
                {showAnthropicKey ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <input
              type="text"
              value={anthropicModel}
              onChange={(e) => setAnthropicModel(e.target.value)}
              placeholder="claude-3-5-sonnet-latest"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-300 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* OpenAI */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200">
                OpenAI API
              </span>
              <div className="flex items-center gap-1.5">
                {config?.openaiConfigured ? (
                  <>
                    <Badge tone="aligned">
                      Configured ({config.openaiSource})
                    </Badge>
                    {config.openaiSource === "ui" && (
                      <button
                        type="button"
                        onClick={() => handleClearKey("openai")}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-rose-400 cursor-pointer"
                        title="Clear UI-saved OpenAI key"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                ) : (
                  <Badge tone="neutral">Not set</Badge>
                )}
              </div>
            </div>

            {config?.openaiKeyPreview && (
              <div className="text-[11px] font-mono text-zinc-400">
                Current key: {config.openaiKeyPreview}
              </div>
            )}

            <div className="relative">
              <input
                type={showOpenaiKey ? "text" : "password"}
                value={openaiKey}
                onChange={(e) => setOpenaiKey(e.target.value)}
                placeholder={
                  config?.openaiConfigured
                    ? "Enter new key to replace current..."
                    : "sk-..."
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 pr-9 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowOpenaiKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                aria-label="Toggle OpenAI key visibility"
              >
                {showOpenaiKey ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <input
              type="text"
              value={openaiModel}
              onChange={(e) => setOpenaiModel(e.target.value)}
              placeholder="gpt-4o-mini"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-300 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Keys saved here are stored in{" "}
            <code className="font-mono text-zinc-300">data/llm-config.json</code>{" "}
            and shared with both the API and MCP server. You can also set keys in
            code at{" "}
            <code className="font-mono text-zinc-300">
              packages/harness/src/config.ts
            </code>{" "}
            (<code className="font-mono text-zinc-300">CODE_LLM_CONFIG</code>) or
            via env vars.
          </p>

          {saveMutation.isError && (
            <p className="text-xs text-rose-400">
              Failed to save configuration. Please try again.
            </p>
          )}

          <div className="flex items-center justify-between pt-1">
            <div className="text-xs text-emerald-400 flex items-center gap-1">
              {savedNotice && (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Saved</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? "Saving..." : "Save API Settings"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
