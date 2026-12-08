import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { evaluateIntent } from "./behaviour.js";
import { getLlmConfigStatus, updateLlmConfig } from "./config.js";
import { appendAuditLog, loadAuditLog, loadPolicies } from "./store.js";
import type { InterventionEvent } from "./types.js";

const app = new Hono();

app.use(
  "/api/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  }),
);

const EvaluateBodySchema = z.object({
  query: z.string().min(1, "query is required"),
  proposedAction: z.string().optional(),
  actor: z.string().optional(),
});

const UpdateConfigSchema = z.object({
  provider: z.enum(["auto", "anthropic", "openai", "mock"]).optional(),
  anthropicApiKey: z.string().optional(),
  openaiApiKey: z.string().optional(),
  anthropicModel: z.string().optional(),
  openaiModel: z.string().optional(),
});

app.get("/api/health", (c) => {
  return c.json({ ok: true, service: "recon-harness" });
});

app.get("/api/config", async (c) => {
  const config = await getLlmConfigStatus();
  return c.json({ config });
});

app.put("/api/config", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = UpdateConfigSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: "Invalid config payload", details: parsed.error.flatten() },
      400,
    );
  }

  const config = await updateLlmConfig(parsed.data);
  return c.json({ config });
});

app.get("/api/interventions", async (c) => {
  const interventions = await loadAuditLog();
  return c.json({ interventions });
});

app.get("/api/policies", async (c) => {
  const policies = await loadPolicies();
  return c.json({ policies });
});

app.post("/api/evaluate", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = EvaluateBodySchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: "Invalid request payload", details: parsed.error.flatten() },
      400,
    );
  }

  const { query, proposedAction, actor } = parsed.data;
  const result = await evaluateIntent({
    query,
    proposedAction,
    actor: actor || "Dashboard User",
    source: "api",
  });

  const event: InterventionEvent = {
    id: `evt-${Date.now()}`,
    timestamp: new Date().toISOString(),
    source: "api",
    actor: actor || "Dashboard User",
    query,
    proposedAction,
    ...result,
  };

  await appendAuditLog(event);
  return c.json({ intervention: event }, 201);
});

const port = Number(process.env.PORT || 3001);
console.log(`[recon-api] Listening on http://localhost:${port}`);

serve({
  fetch: app.fetch,
  port,
});
