import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { evaluateIntent } from "./behaviour.js";
import { appendAuditLog } from "./store.js";
import type { InterventionEvent } from "./types.js";

const server = new McpServer({
  name: "recon",
  version: "0.1.0",
});

server.tool(
  "consult_recon",
  "Consult Northwind's Recon AI control plane before merging, deploying, or taking risky engineering actions. Evaluates alignment with release policies, Q4 goals, and engineering norms, logs the intervention, and returns Socratic coaching guidance.",
  {
    query: z
      .string()
      .min(1)
      .describe("The engineer's question, intent, or task description."),
    proposed_action: z
      .string()
      .optional()
      .describe("Optional command, git operation, or deployment step being considered."),
    actor: z
      .string()
      .optional()
      .describe("Optional engineer name or role (e.g. 'Maya Lin (Payments)')."),
  },
  async ({ query, proposed_action, actor }) => {
    const result = await evaluateIntent({
      query,
      proposedAction: proposed_action,
      actor: actor || "MCP Agent User",
      source: "mcp",
    });

    const event: InterventionEvent = {
      id: `evt-${Date.now()}`,
      timestamp: new Date().toISOString(),
      source: "mcp",
      actor: actor || "MCP Agent User",
      query,
      proposedAction: proposed_action,
      ...result,
    };

    await appendAuditLog(event);

    const citationsText = result.citations
      .map((c) => `- [${c.policy}] ${c.excerpt}`)
      .join("\n");

    const blindSpotsText =
      result.blindSpots.length > 0
        ? result.blindSpots.map((b) => `- ${b}`).join("\n")
        : "- None detected";

    const formatted = [
      `## Recon Alignment: ${result.alignment.toUpperCase()}`,
      `*(Logged as ${event.id} via ${result.provider})*`,
      "",
      "### Coaching Guidance",
      result.coachingResponse,
      "",
      "### Blind Spots Surfaced",
      blindSpotsText,
      "",
      "### Policy Citations",
      citationsText,
    ].join("\n");

    return {
      content: [{ type: "text", text: formatted }],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[recon-mcp] Stdio server listening");
}

main().catch((err) => {
  console.error("[recon-mcp] Fatal error:", err);
  process.exit(1);
});
