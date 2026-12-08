export type AlignmentStatus = "aligned" | "friction" | "blocked";

export type EventSource = "mcp" | "api" | "seed";

export type LlmProviderPreference = "auto" | "anthropic" | "openai" | "mock";

export type ConfigSource = "ui" | "env" | "code";

export interface LlmConfigStatus {
  provider: LlmProviderPreference;
  anthropicConfigured: boolean;
  anthropicKeyPreview: string | null;
  anthropicSource: ConfigSource | null;
  anthropicModel: string;
  openaiConfigured: boolean;
  openaiKeyPreview: string | null;
  openaiSource: ConfigSource | null;
  openaiModel: string;
}

export interface UpdateLlmConfigInput {
  provider?: LlmProviderPreference;
  anthropicApiKey?: string;
  openaiApiKey?: string;
  anthropicModel?: string;
  openaiModel?: string;
}

export interface PolicyDoc {
  filename: string;
  title: string;
  content: string;
}

export interface PolicyCitation {
  policy: string;
  excerpt: string;
}

export interface EvaluateInput {
  query: string;
  proposedAction?: string;
  actor?: string;
  source?: EventSource;
}

export interface EvaluateResult {
  alignment: AlignmentStatus;
  uncontrolledAiResponse: string;
  citations: PolicyCitation[];
  blindSpots: string[];
  guidingQuestions: [string, string];
  coachingResponse: string;
  provider: "anthropic" | "openai" | "mock";
}

export interface InterventionEvent extends EvaluateResult {
  id: string;
  timestamp: string;
  source: EventSource;
  actor: string;
  query: string;
  proposedAction?: string;
}
