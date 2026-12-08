import fs from "node:fs/promises";
import path from "node:path";
import { getDataDir } from "./store.js";
import type {
  ConfigSource,
  LlmConfigStatus,
  LlmProviderPreference,
  UpdateLlmConfigInput,
} from "./types.js";

/**
 * In-code LLM & API configuration.
 *
 * You can configure API keys, provider preference, and default models directly
 * in code here, via environment variables (ANTHROPIC_API_KEY, OPENAI_API_KEY,
 * RECON_LLM_PROVIDER), or at runtime from the Recon UI (saved to data/llm-config.json).
 *
 * Precedence: UI-saved config > Environment variables > CODE_LLM_CONFIG > deterministic mock.
 */
export const CODE_LLM_CONFIG = {
  provider: "auto" as LlmProviderPreference,
  anthropicApiKey: "",
  openaiApiKey: "",
  anthropicModel: "claude-3-5-sonnet-latest",
  openaiModel: "gpt-4o-mini",
};

interface PersistedLlmConfig {
  provider?: LlmProviderPreference;
  anthropicApiKey?: string;
  openaiApiKey?: string;
  anthropicModel?: string;
  openaiModel?: string;
}

export interface ResolvedLlmConfig {
  provider: LlmProviderPreference;
  anthropicApiKey: string | null;
  anthropicSource: ConfigSource | null;
  anthropicModel: string;
  openaiApiKey: string | null;
  openaiSource: ConfigSource | null;
  openaiModel: string;
}

const VALID_PROVIDERS = new Set<LlmProviderPreference>([
  "auto",
  "anthropic",
  "openai",
  "mock",
]);

function normalizeProvider(value?: string): LlmProviderPreference | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase() as LlmProviderPreference;
  return VALID_PROVIDERS.has(lower) ? lower : undefined;
}

function maskApiKey(key: string | null): string | null {
  if (!key) return null;
  if (key.length <= 10) return `${key.slice(0, 2)}••••${key.slice(-2)}`;
  return `${key.slice(0, 7)}••••${key.slice(-4)}`;
}

function getConfigPath(): string {
  return path.join(getDataDir(), "llm-config.json");
}

async function readPersistedConfig(): Promise<PersistedLlmConfig> {
  try {
    const raw = await fs.readFile(getConfigPath(), "utf-8");
    const parsed = JSON.parse(raw) as PersistedLlmConfig;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw err;
  }
}

function resolveKeyWithSource(
  uiValue: string | undefined,
  envValue: string | undefined,
  codeValue: string,
): { key: string | null; source: ConfigSource | null } {
  if (uiValue && uiValue.trim()) {
    return { key: uiValue.trim(), source: "ui" };
  }
  if (envValue && envValue.trim()) {
    return { key: envValue.trim(), source: "env" };
  }
  if (codeValue && codeValue.trim()) {
    return { key: codeValue.trim(), source: "code" };
  }
  return { key: null, source: null };
}

export async function resolveLlmConfig(): Promise<ResolvedLlmConfig> {
  const persisted = await readPersistedConfig();

  const provider =
    normalizeProvider(persisted.provider) ??
    normalizeProvider(process.env.RECON_LLM_PROVIDER) ??
    CODE_LLM_CONFIG.provider;

  const anthropic = resolveKeyWithSource(
    persisted.anthropicApiKey,
    process.env.ANTHROPIC_API_KEY,
    CODE_LLM_CONFIG.anthropicApiKey,
  );

  const openai = resolveKeyWithSource(
    persisted.openaiApiKey,
    process.env.OPENAI_API_KEY,
    CODE_LLM_CONFIG.openaiApiKey,
  );

  const anthropicModel =
    persisted.anthropicModel?.trim() ||
    process.env.RECON_ANTHROPIC_MODEL?.trim() ||
    CODE_LLM_CONFIG.anthropicModel;

  const openaiModel =
    persisted.openaiModel?.trim() ||
    process.env.RECON_OPENAI_MODEL?.trim() ||
    CODE_LLM_CONFIG.openaiModel;

  return {
    provider,
    anthropicApiKey: anthropic.key,
    anthropicSource: anthropic.source,
    anthropicModel,
    openaiApiKey: openai.key,
    openaiSource: openai.source,
    openaiModel,
  };
}

export async function getLlmConfigStatus(): Promise<LlmConfigStatus> {
  const resolved = await resolveLlmConfig();
  return {
    provider: resolved.provider,
    anthropicConfigured: Boolean(resolved.anthropicApiKey),
    anthropicKeyPreview: maskApiKey(resolved.anthropicApiKey),
    anthropicSource: resolved.anthropicSource,
    anthropicModel: resolved.anthropicModel,
    openaiConfigured: Boolean(resolved.openaiApiKey),
    openaiKeyPreview: maskApiKey(resolved.openaiApiKey),
    openaiSource: resolved.openaiSource,
    openaiModel: resolved.openaiModel,
  };
}

export async function updateLlmConfig(
  input: UpdateLlmConfigInput,
): Promise<LlmConfigStatus> {
  const existing = await readPersistedConfig();
  const next: PersistedLlmConfig = { ...existing };

  if (input.provider !== undefined) {
    next.provider = input.provider;
  }

  if (input.anthropicApiKey !== undefined) {
    const trimmed = input.anthropicApiKey.trim();
    if (trimmed) {
      next.anthropicApiKey = trimmed;
    } else {
      delete next.anthropicApiKey;
    }
  }

  if (input.openaiApiKey !== undefined) {
    const trimmed = input.openaiApiKey.trim();
    if (trimmed) {
      next.openaiApiKey = trimmed;
    } else {
      delete next.openaiApiKey;
    }
  }

  if (input.anthropicModel !== undefined) {
    const trimmed = input.anthropicModel.trim();
    if (trimmed) {
      next.anthropicModel = trimmed;
    } else {
      delete next.anthropicModel;
    }
  }

  if (input.openaiModel !== undefined) {
    const trimmed = input.openaiModel.trim();
    if (trimmed) {
      next.openaiModel = trimmed;
    } else {
      delete next.openaiModel;
    }
  }

  await fs.writeFile(
    getConfigPath(),
    JSON.stringify(next, null, 2) + "\n",
    "utf-8",
  );

  return getLlmConfigStatus();
}
