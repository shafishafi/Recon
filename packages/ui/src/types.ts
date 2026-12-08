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

export interface PolicyDoc {
  filename: string;
  title: string;
  content: string;
}

export interface PolicyCitation {
  policy: string;
  excerpt: string;
}

export interface InterventionEvent {
  id: string;
  timestamp: string;
  source: EventSource;
  actor: string;
  query: string;
  proposedAction?: string;
  alignment: AlignmentStatus;
  uncontrolledAiResponse: string;
  citations: PolicyCitation[];
  blindSpots: string[];
  guidingQuestions: [string, string];
  coachingResponse: string;
  provider: string;
}
