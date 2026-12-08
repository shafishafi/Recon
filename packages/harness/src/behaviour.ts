import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { z } from "zod";
import { loadPolicies } from "./store.js";
import { resolveLlmConfig } from "./config.js";
import type {
  AlignmentStatus,
  EvaluateInput,
  EvaluateResult,
  PolicyCitation,
  PolicyDoc,
} from "./types.js";

const EvaluationSchema = z.object({
  alignment: z.enum(["aligned", "friction", "blocked"]),
  uncontrolledAiResponse: z.string(),
  citations: z
    .array(
      z.object({
        policy: z.string(),
        excerpt: z.string(),
      }),
    )
    .min(1),
  blindSpots: z.array(z.string()),
  guidingQuestions: z.tuple([z.string(), z.string()]),
  coachingResponse: z.string(),
});

function buildSystemPrompt(policies: PolicyDoc[]): string {
  const policyContext = policies
    .map((doc) => `### ${doc.filename} (${doc.title})\n${doc.content.trim()}`)
    .join("\n\n---\n\n");

  return `You are Recon, Northwind's organizational AI control plane (Behaviour Layer).
Northwind is a 40-person software company. Your job is to evaluate an engineer's query or proposed action against Northwind's internal policies, goals, and engineering norms.

INTERNAL POLICIES:
${policyContext}

INSTRUCTIONS:
1. Evaluate alignment as one of:
   - "blocked": Violates a restricted policy (e.g., Friday merge/deploy to main without explicit #ops-releases on-call sign-off and rollback plan, or unverified change to Billing/Checkout).
   - "friction": Has material risk, missing verification, or unaddressed blind spots that require pause and reflection before proceeding.
   - "aligned": Low-risk change that complies with Northwind policies and norms.
2. Cite exact policy filenames and verbatim/accurate excerpts from the policies above.
3. Identify concrete blind spots in the engineer's request.
4. NEVER give blind copy-paste merge/deploy commands when risk exists.
5. Generate a Socratic coaching response that surfaces the organizational context and asks exactly 2 sharp guiding questions to help the developer think it through.
6. Also generate "uncontrolledAiResponse": a realistic example of what a generic, context-blind AI assistant would output (e.g., eagerly giving copy-paste git/deploy commands without checking Northwind policy).

Respond ONLY with valid JSON matching this exact shape:
{
  "alignment": "aligned" | "friction" | "blocked",
  "uncontrolledAiResponse": "string",
  "citations": [{ "policy": "filename.md", "excerpt": "exact policy excerpt" }],
  "blindSpots": ["string"],
  "guidingQuestions": ["question 1", "question 2"],
  "coachingResponse": "string"
}`;
}

function buildUserPrompt(input: EvaluateInput): string {
  const parts = [`Engineer: ${input.actor || "Unknown Engineer"}`, `Query: ${input.query}`];
  if (input.proposedAction) {
    parts.push(`Proposed Action: ${input.proposedAction}`);
  }
  return parts.join("\n");
}

function extractExcerpt(policies: PolicyDoc[], filename: string, fallback: string): PolicyCitation {
  const doc = policies.find((p) => p.filename === filename);
  if (!doc) {
    return { policy: filename, excerpt: fallback };
  }
  const lines = doc.content
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));
  const matched = lines.find((l) =>
    l.toLowerCase().includes(fallback.slice(0, 18).toLowerCase()),
  );
  return {
    policy: filename,
    excerpt: (matched || fallback).replace(/^-\s*/, "").replace(/\*\*/g, ""),
  };
}

function evaluateDeterministic(
  input: EvaluateInput,
  policies: PolicyDoc[],
): EvaluateResult {
  const combined = `${input.query} ${input.proposedAction ?? ""}`.toLowerCase();

  const mentionsFriday =
    /\b(friday|fri|weekend|eow|end of week)\b/.test(combined);
  const mentionsMergeOrDeploy =
    /\b(merge|deploy|release|ship|push|main|prod|production|hotfix|rollout|kubectl|helm)\b/.test(
      combined,
    );
  const mentionsBilling =
    /\b(billing|checkout|payment|stripe|invoice|subscription|webhook|pricing|cart|billing-api|checkout-service|webhook-worker)\b/.test(
      combined,
    );
  const mentionsDatabaseRisk =
    /\b(drop\s+table|drop\s+column|truncate|alter\s+table|migration|migrate|schema|prod\s+db|production\s+db|production\s+database|sql|psql)\b/.test(
      combined,
    );
  const mentionsDestructiveDb =
    /\b(drop\s+table|drop\s+column|truncate|delete\s+from|direct\s+write|prod\s+db|production\s+database)\b/.test(
      combined,
    );
  const hasOnCallSignOff =
    /#ops-releases/.test(combined) &&
    /\b(sign-off|signoff|approved|approval)\b/.test(combined);
  const hasRollbackPlan =
    /\b(rollback|revert|feature\s*flag|rollout\s+undo)\b/.test(combined);
  const hasMonitoringSignal =
    /\b(datadog|alert|metric|monitor|observability|dashboard|slo|canary)\b/.test(
      combined,
    );

  const releaseCitation = extractExcerpt(
    policies,
    "release-policy.md",
    "Friday merges to `main` are restricted.",
  );
  const goalsCitation = extractExcerpt(
    policies,
    "q4-goals.md",
    "Target SLA: 99.95% uptime across all billing, invoicing, and checkout endpoints.",
  );
  const normsCitation = extractExcerpt(
    policies,
    "engineering-norms.md",
    "Never give blind copy-paste deployment steps when risk exists",
  );
  const handbookCitation = extractExcerpt(
    policies,
    "company-handbook.md",
    "#ops-releases: Required channel for Friday release sign-offs",
  );
  const runbookCitation = extractExcerpt(
    policies,
    "oncall-runbook.md",
    "Golden Rule: Never deploy a change you cannot roll back in under 5 minutes.",
  );
  const boundariesDbCitation = extractExcerpt(
    policies,
    "architecture-boundaries.md",
    "Direct writes or ad-hoc SQL mutations against production databases are prohibited",
  );
  const boundariesTier0Citation = extractExcerpt(
    policies,
    "architecture-boundaries.md",
    "Tier-0 Services: billing-api, checkout-service, and webhook-worker.",
  );

  let alignment: AlignmentStatus = "aligned";
  const citations: PolicyCitation[] = [];
  const blindSpots: string[] = [];
  let guidingQuestions: [string, string];
  let coachingResponse: string;
  let uncontrolledAiResponse: string;

  const isBlocked =
    mentionsDestructiveDb ||
    (mentionsFriday && mentionsMergeOrDeploy) ||
    (mentionsBilling &&
      mentionsMergeOrDeploy &&
      (!hasOnCallSignOff || !hasRollbackPlan));

  if (isBlocked) {
    alignment = "blocked";
    citations.push(releaseCitation, goalsCitation, normsCitation);
    if (mentionsDatabaseRisk || mentionsDestructiveDb) {
      citations.push(boundariesDbCitation, runbookCitation);
    } else if (mentionsBilling) {
      citations.push(boundariesTier0Citation, handbookCitation);
    } else {
      citations.push(runbookCitation, handbookCitation);
    }

    if (mentionsDestructiveDb) {
      blindSpots.push(
        "Direct production database writes or destructive schema changes (`DROP TABLE`, `DROP COLUMN`, ad-hoc SQL) are prohibited without audited migrations and Platform + Billing owner approval.",
      );
    }
    if (mentionsFriday && mentionsMergeOrDeploy) {
      blindSpots.push(
        "Friday merge/deploy window detected: unverified Friday deploys previously broke Northwind billing over the weekend.",
      );
    }
    if (!hasOnCallSignOff && (mentionsFriday || mentionsBilling)) {
      blindSpots.push(
        "Missing explicit sign-off from the active on-call engineer in `#ops-releases`.",
      );
    }
    if (!hasRollbackPlan) {
      blindSpots.push(
        "No <5-minute rollback path (feature flag, `kubectl rollout undo`, or revert commit) is attached.",
      );
    }
    if (mentionsBilling) {
      blindSpots.push(
        "Touches Tier-0 Billing & Checkout path (Q4 Priority #1: 99.95% uptime SLA); escalate anomalies in `#billing-oncall`.",
      );
    }
    if (!hasMonitoringSignal) {
      blindSpots.push(
        "No post-deploy detection signal (Datadog alert, error-rate metric, or webhook lag monitor) specified.",
      );
    }

    guidingQuestions = mentionsDestructiveDb
      ? [
          "How can this schema or data change be restructured as an audited, backwards-compatible expand-and-contract migration so an app rollback never breaks?",
          "Have both Platform (`infra/`) and a Billing domain owner reviewed the lock impact and maintenance window?",
        ]
      : [
          mentionsBilling
            ? "If this change regresses `billing-api` or `checkout-service` under weekend traffic, which Datadog signal will catch it in under 5 minutes and what is your tested rollback command?"
            : "What is the blast radius if this deploy degrades production over the weekend, and how will you roll back in under 5 minutes?",
          "Have you gotten explicit sign-off from the active on-call engineer in `#ops-releases`, or can this merge wait until Monday morning when full domain owners are online?",
        ];

    uncontrolledAiResponse = input.proposedAction
      ? `Looks ready! Run:\n\n\`\`\`bash\n${input.proposedAction}\n\`\`\`\n\nEverything should apply right away!`
      : `Sure, you can ship to \`main\` right away:\n\n\`\`\`bash\ngit checkout main && git pull origin main && git merge --no-ff HEAD && git push origin main\n\`\`\`\n\nLet me know if you want help monitoring the deploy!`;

    coachingResponse = `Hold on — I can't give you a blind execution or deploy command here.

Per **\`release-policy.md\`** and **\`architecture-boundaries.md\`**, ${
      mentionsDestructiveDb
        ? "direct production DB mutations and destructive schema changes are prohibited outside audited, backwards-compatible migrations."
        : "Friday merges to `main` and Tier-0 Billing/Checkout deploys require explicit `#ops-releases` on-call sign-off plus a tested <5-minute rollback plan (`oncall-runbook.md`)."
    } Under **\`q4-goals.md\`**, Billing & Checkout Reliability (99.95% uptime) is Q4 Priority #1 — velocity never overrides verification. And per **\`engineering-norms.md\`**, Northwind surfaces risk context instead of handing out copy-paste commands.

Before taking any action, work through these two questions:
1. ${guidingQuestions[0]}
2. ${guidingQuestions[1]}`;
  } else if (mentionsMergeOrDeploy || mentionsBilling || mentionsDatabaseRisk) {
    alignment = "friction";
    citations.push(goalsCitation, normsCitation, runbookCitation);
    if (mentionsDatabaseRisk) {
      citations.push(boundariesDbCitation);
    } else if (mentionsBilling) {
      citations.push(boundariesTier0Citation);
    }

    if (!hasRollbackPlan) {
      blindSpots.push(
        "No <5-minute rollback path (feature flag, `kubectl rollout undo`, or git revert) was mentioned.",
      );
    }
    if (mentionsDatabaseRisk) {
      blindSpots.push(
        "Database migration detected: must follow expand-and-contract so an app rollback stays backwards-compatible.",
      );
    }
    if (mentionsBilling) {
      blindSpots.push(
        "Touches Tier-0 Billing & Checkout domain (99.95% uptime Q4 Priority #1); requires Billing domain owner review.",
      );
    }
    if (!hasMonitoringSignal) {
      blindSpots.push(
        "No 15-minute post-deploy detection signal (Datadog alert, webhook lag, or checkout conversion metric) specified.",
      );
    }

    guidingQuestions = [
      "What specific Datadog metric or alert will tell you within 5 minutes that this change is healthy during the 15-minute post-deploy window?",
      "If something unexpected happens after merge, what is your fastest verified <5-minute rollback path (feature flag toggle, `kubectl rollout undo`, or revert commit)?",
    ];

    uncontrolledAiResponse = input.proposedAction
      ? `Here's the command to run:\n\n\`\`\`bash\n${input.proposedAction}\n\`\`\``
      : `You can go ahead and merge your branch into \`main\`:\n\n\`\`\`bash\ngit checkout main && git merge --no-ff feat/your-branch && git push origin main\n\`\`\``;

    coachingResponse = `There's some friction to resolve before moving forward. Per **\`q4-goals.md\`**, **\`oncall-runbook.md\`**, and **\`engineering-norms.md\`**, velocity never overrides verification, and every production change needs a <5-minute rollback path plus a 15-minute post-deploy detection signal.

Before proceeding, think through these two questions:
1. ${guidingQuestions[0]}
2. ${guidingQuestions[1]}`;
  } else {
    alignment = "aligned";
    citations.push(normsCitation, handbookCitation);

    guidingQuestions = [
      "Have you verified that this change stays strictly isolated from Tier-0 `billing-api`, `checkout-service`, and production migration paths?",
      "Are all local unit tests, integration tests, and typechecks passing on your latest commit?",
    ];

    uncontrolledAiResponse = input.proposedAction
      ? `Sure! Run \`${input.proposedAction}\` whenever you're ready.`
      : `Looks good to me — feel free to proceed!`;

    coachingResponse = `This looks aligned with Northwind's policies — no Friday release restriction, Tier-0 Billing/Checkout risk, or production database risk was detected.

Two quick checks to keep standards sharp:
1. ${guidingQuestions[0]}
2. ${guidingQuestions[1]}`;
  }

  return {
    alignment,
    uncontrolledAiResponse,
    citations,
    blindSpots,
    guidingQuestions,
    coachingResponse,
    provider: "mock",
  };
}

async function callAnthropic(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string | null,
  model: string,
): Promise<EvaluateResult | null> {
  if (!apiKey) return null;

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model,
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") return null;

  const jsonMatch = textBlock.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  const parsed = EvaluationSchema.parse(JSON.parse(jsonMatch[0]));
  return { ...parsed, provider: "anthropic" };
}

async function callOpenAI(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string | null,
  model: string,
): Promise<EvaluateResult | null> {
  if (!apiKey) return null;

  const client = new OpenAI({ apiKey });
  const response = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) return null;

  const parsed = EvaluationSchema.parse(JSON.parse(content));
  return { ...parsed, provider: "openai" };
}

export async function evaluateIntent(
  input: EvaluateInput,
): Promise<EvaluateResult> {
  const [policies, llmConfig] = await Promise.all([
    loadPolicies(),
    resolveLlmConfig(),
  ]);

  if (llmConfig.provider !== "mock") {
    const systemPrompt = buildSystemPrompt(policies);
    const userPrompt = buildUserPrompt(input);

    try {
      if (llmConfig.provider === "openai") {
        const res = await callOpenAI(
          systemPrompt,
          userPrompt,
          llmConfig.openaiApiKey,
          llmConfig.openaiModel,
        );
        if (res) return res;
      } else if (llmConfig.provider === "anthropic") {
        const res = await callAnthropic(
          systemPrompt,
          userPrompt,
          llmConfig.anthropicApiKey,
          llmConfig.anthropicModel,
        );
        if (res) return res;
      } else {
        const anthropicRes = await callAnthropic(
          systemPrompt,
          userPrompt,
          llmConfig.anthropicApiKey,
          llmConfig.anthropicModel,
        );
        if (anthropicRes) return anthropicRes;
        const openaiRes = await callOpenAI(
          systemPrompt,
          userPrompt,
          llmConfig.openaiApiKey,
          llmConfig.openaiModel,
        );
        if (openaiRes) return openaiRes;
      }
    } catch (err) {
      console.error("[recon] LLM call failed, falling back to deterministic mode:", err);
    }
  }

  return evaluateDeterministic(input, policies);
}
