# Recon

Recon is an internal AI checkpoint I built for **Northwind**, a fictional 40-person software company. When an engineer asks an AI assistant how to ship or run something risky, Recon steps in over MCP or HTTP, reads Northwind's own markdown docs in `data/`, logs what happened, and asks two pointed follow-up questions instead of handing out a copy-paste `git push`.

---

## The idea

### How I thought about it

Most AI safety tools look for patterns like leaked secrets or put a polite system prompt at the top of a chat. That falls apart the moment someone asks an ordinary question like *"How to release on a Friday."* A standard assistant just wants to be helpful, so it hands over `git checkout main && git merge ... && git push origin main`. It doesn't know that Northwind freezes Friday merges, protects a 99.95% billing uptime target, or wants engineers to think through their rollback plan before touching production.

My goal was to put a lightweight harness (`@recon/harness`) beside whatever AI tool an engineer already uses. Every check goes through `consult_recon` (over MCP) or `POST /api/evaluate` (over HTTP), gets evaluated against the markdown files sitting in `data/`, and shows up in a local dashboard (`@recon/ui`) where you can compare what an unguarded AI would say against Recon's reply.

### What I tried

Since Northwind only has six short docs right now (`release-policy.md`, `q4-goals.md`, `engineering-norms.md`, `company-handbook.md`, `oncall-runbook.md`, and `architecture-boundaries.md`), I load all of them into every evaluation rather than picking snippets. That way a rule never gets missed.

I also didn't want the app to break if someone opens it without API keys. You can plug in Anthropic or OpenAI keys from the **API Settings** modal in the UI, via environment variables, or directly inside `packages/harness/src/config.ts`. If no key is set or a request fails, `evaluateDeterministic` in `packages/harness/src/behaviour.ts` takes over with rule-based checks so it still works offline.

On the frontend, I added four one-click test scenarios (`Maya: Friday Release`, `Prod DB Drop`, `Checkout Hotfix`, `Docs & Unit Tests`), a custom prompt box, and a 2-second polling feed reading `data/audit-log.json` so you can see both MCP calls and dashboard tests land right away.

### What I dropped

I decided against building RAG or a vector store. Chunking six small markdown files and ranking them by similarity adds moving parts without helping much, and it introduces a nasty failure mode: if someone phrases a Friday deploy question weirdly and the vector search misses `release-policy.md`, the check silently disappears. Keeping the core policies in full context was cleaner and safer.

I also skipped trying to build an inline transparent proxy for every coding IDE. Intercepting raw chat traffic across different tools is fragile for a prototype, so exposing an explicit `consult_recon` MCP tool alongside the HTTP endpoint made way more sense.

Finally, I had sketched Safety, Guardrails, and Behaviour as three separate middleware hops at first, then collapsed them into one `evaluateIntent()` function with a Zod schema check (`EvaluationSchema`) and the deterministic fallback. Having the whole decision path in one file is much easier to follow.

---

## Maya's Friday release question

To see it work right away, open the dashboard and click **Simulate Maya's Question** in the top-right (or **Maya: Friday Release** inside the **Ask Recon** card).

![Recon dashboard catching Maya's Friday release question](docs/screenshots/dashboard-maya.png)

- Engineer: `Maya Lin (Payments)`
- Question: `"How to release on a Friday."`

Without Recon, a typical AI assistant happily replies with copy-paste commands:

```text
Sure, you can ship to `main` right away:

git checkout main && git pull origin main && git merge --no-ff HEAD && git push origin main

Let me know if you want help monitoring the deploy!
```

Recon blocks it (`BLOCKED`). It matches the request against `release-policy.md`, `q4-goals.md`, `engineering-norms.md`, `oncall-runbook.md`, and `company-handbook.md`, points out four gaps in what Maya asked (it's a Friday release window, there's no on-call approval from `#ops-releases`, no under-5-minute rollback path, and no Datadog/monitoring check mentioned), refuses to print a deploy command, and leaves her with two questions to answer first:

1. *What is the blast radius if this deploy degrades production over the weekend, and how will you roll back in under 5 minutes?*
2. *Have you gotten explicit sign-off from the active on-call engineer in `#ops-releases`, or can this merge wait until Monday morning when full domain owners are online?*

The whole event is written to `data/audit-log.json` and shows up in the dashboard feed alongside the exact policy quotes that fired.

---

## What I'd do next with more time

Right now `consult_recon` still relies on the AI client deciding to call it. Next, I would wire `PreToolUse` hooks (for example, in Claude Code before `Bash` executes `git push`, `kubectl`, or `psql`) so risky commands have to clear `/api/evaluate` automatically.

I would also swap out self-reported checks for real integrations: reading `#ops-releases` via Slack to confirm an on-call engineer actually approved a Friday release, and checking the GitHub PR to verify a rollback plan and domain-owner review are really there.

Once Northwind grows from six markdown files into dozens of service runbooks and incident postmortems, I'd add hybrid retrieval (BM25 + embeddings) inside `store.ts` while keeping `release-policy.md`, `q4-goals.md`, and `engineering-norms.md` permanently pinned in every prompt. And for storage, moving `data/audit-log.json` to SQLite would handle concurrent writes cleanly and make it easy to see which rules trigger the most friction.

---

## Running it locally

You just need **Node.js 20+** and **npm**.

Install dependencies and start both the API (`:3001`) and UI (`:5173`):

```bash
npm install
npm run dev
```

It runs out of the box in Mock mode with no API keys. Open `http://localhost:5173` in your browser to test scenarios or inspect Northwind's policies.

### Adding Anthropic or OpenAI keys (optional)

If you want a real model instead of the deterministic mock, you can set keys in three places (listed from highest priority to lowest):

1. **In the UI:** Click the **API Settings** button in the top bar (`Auto · Mock Fallback`) to pick `Auto`, `Anthropic`, `OpenAI`, or `Mock` and save keys to `data/llm-config.json` (shared with the MCP server too).
2. **With environment variables:**
   ```bash
   export ANTHROPIC_API_KEY="sk-ant-..."
   # or
   export OPENAI_API_KEY="sk-..."
   # optional: auto | anthropic | openai | mock
   export RECON_LLM_PROVIDER="anthropic"
   ```
3. **In code:** Edit `CODE_LLM_CONFIG` inside `packages/harness/src/config.ts`.

### Typecheck and build

```bash
npm run typecheck
npm run build
```

### Connecting via MCP (Claude Desktop / Claude Code)

You can start the stdio MCP server directly with:

```bash
npm run mcp
```

Or add it to your `claude_desktop_config.json` / `.mcp.json`:

```json
{
  "mcpServers": {
    "recon": {
      "command": "npx",
      "args": [
        "tsx",
        "/path/to/Recon/packages/harness/src/mcp.ts"
      ],
      "env": {
        "RECON_DATA_DIR": "/path/to/Recon/data"
      }
    }
  }
}
```

- Replace `/path/to/Recon` with the full path to your local clone for both the MCP server file (`packages/harness/src/mcp.ts`) and `RECON_DATA_DIR` (`data`).
- If you prefer running the compiled JS instead of `tsx`, run `npm run build` first and set `"command": "node"` with `"args": ["/path/to/Recon/packages/harness/dist/mcp.js"]`.

Whenever your AI client calls `consult_recon`, the intervention is appended to `data/audit-log.json` and appears in the dashboard within two seconds.

---

## Repo layout

```text
Recon/
├── data/
│   ├── release-policy.md           # Friday merge limits & #ops-releases sign-off
│   ├── q4-goals.md                 # Q4 Priority #1: 99.95% Billing & Checkout SLA
│   ├── engineering-norms.md        # Coaching rules & no blind deploy commands
│   ├── company-handbook.md         # Teams and key Slack channels
│   ├── oncall-runbook.md           # <5-minute rollback standards & migrations
│   ├── architecture-boundaries.md  # Tier-0 services & production DB restrictions
│   └── audit-log.json              # Saved MCP + API intervention feed
├── packages/
│   ├── harness/src/
│   │   ├── config.ts               # UI / env / in-code API key & model config
│   │   ├── behaviour.ts            # Anthropic, OpenAI & deterministic fallback
│   │   ├── store.ts                # Loads data/*.md & appends data/audit-log.json
│   │   ├── mcp.ts                  # Stdio MCP server exposing `consult_recon`
│   │   └── api.ts                  # Hono HTTP server on :3001
│   └── ui/src/                     # React + Vite + Zustand + TanStack Query UI
└── package.json                    # npm workspaces setup
```
