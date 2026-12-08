import type {
  InterventionEvent,
  LlmConfigStatus,
  LlmProviderPreference,
  PolicyDoc,
} from "../types";

export interface UpdateLlmConfigPayload {
  provider?: LlmProviderPreference;
  anthropicApiKey?: string;
  openaiApiKey?: string;
  anthropicModel?: string;
  openaiModel?: string;
}

export interface EvaluatePayload {
  query: string;
  proposedAction?: string;
  actor?: string;
}

export async function fetchInterventions(): Promise<InterventionEvent[]> {
  const res = await fetch("/api/interventions");
  if (!res.ok) {
    throw new Error(`Failed to fetch interventions (${res.status})`);
  }
  const data = (await res.json()) as { interventions: InterventionEvent[] };
  return data.interventions;
}

export async function fetchPolicies(): Promise<PolicyDoc[]> {
  const res = await fetch("/api/policies");
  if (!res.ok) {
    throw new Error(`Failed to fetch policies (${res.status})`);
  }
  const data = (await res.json()) as { policies: PolicyDoc[] };
  return data.policies;
}

export async function evaluateQuery(
  payload: EvaluatePayload,
): Promise<InterventionEvent> {
  const res = await fetch("/api/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Evaluation failed (${res.status})`);
  }
  const data = (await res.json()) as { intervention: InterventionEvent };
  return data.intervention;
}

export async function fetchLlmConfig(): Promise<LlmConfigStatus> {
  const res = await fetch("/api/config");
  if (!res.ok) {
    throw new Error(`Failed to fetch config (${res.status})`);
  }
  const data = (await res.json()) as { config: LlmConfigStatus };
  return data.config;
}

export async function updateLlmConfig(
  payload: UpdateLlmConfigPayload,
): Promise<LlmConfigStatus> {
  const res = await fetch("/api/config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to save config (${res.status})`);
  }
  const data = (await res.json()) as { config: LlmConfigStatus };
  return data.config;
}
