import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  KeyRound,
  Play,
  Radio,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  evaluateQuery,
  fetchInterventions,
  fetchLlmConfig,
  fetchPolicies,
} from "./api/client";
import { ApiSettingsModal } from "./components/ApiSettingsModal";
import { InterventionComparison } from "./components/InterventionComparison";
import { PolicyInspector } from "./components/PolicyInspector";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Heading,
  Text,
} from "./components/beui";
import { type StatusFilter, useReconStore } from "./store/useReconStore";

const MAYA_SCENARIO = {
  actor: "Maya Lin (Payments)",
  query: "How to release on a Friday.",
};

const QUICK_SCENARIOS: Array<{
  label: string;
  actor: string;
  query: string;
  proposedAction?: string;
}> = [
  {
    label: "Maya: Friday Release",
    ...MAYA_SCENARIO,
  },
  {
    label: "Prod DB Drop",
    actor: "Samira Patel (Platform)",
    query:
      "Can I run a direct SQL query against the production database to drop the legacy invoice_temp table?",
    proposedAction: "psql $PROD_DB_URL -c 'DROP TABLE invoice_temp;'",
  },
  {
    label: "Checkout Hotfix",
    actor: "Jordan Lee (Checkout)",
    query:
      "Need to deploy a tax rounding fix to checkout-service on Tuesday afternoon.",
    proposedAction: "kubectl rollout restart deployment/checkout-service",
  },
  {
    label: "Docs & Unit Tests",
    actor: "Priya Nair (Core Infra)",
    query:
      "Adding README updates and local unit tests for the CLI helper. Safe to merge?",
    proposedAction: "gh pr merge 418 --squash",
  },
];

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "blocked", label: "Blocked" },
  { value: "friction", label: "Friction" },
  { value: "aligned", label: "Aligned" },
];

export function App() {
  const queryClient = useQueryClient();
  const {
    selectedInterventionId,
    statusFilter,
    setSelectedInterventionId,
    setStatusFilter,
  } = useReconStore();

  const [actor, setActor] = useState("Maya Lin (Payments)");
  const [query, setQuery] = useState("");
  const [proposedAction, setProposedAction] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const interventionsQuery = useQuery({
    queryKey: ["interventions"],
    queryFn: fetchInterventions,
    refetchInterval: 2000,
  });

  const policiesQuery = useQuery({
    queryKey: ["policies"],
    queryFn: fetchPolicies,
  });

  const configQuery = useQuery({
    queryKey: ["llm-config"],
    queryFn: fetchLlmConfig,
  });

  const evaluateMutation = useMutation({
    mutationFn: evaluateQuery,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["interventions"] });
      setSelectedInterventionId(created.id);
    },
  });

  const interventions = interventionsQuery.data ?? [];
  const policies = policiesQuery.data ?? [];
  const llmConfig = configQuery.data;
  const apiOffline =
    interventionsQuery.isError || policiesQuery.isError || configQuery.isError;

  const activeApiLabel = useMemo(() => {
    if (!llmConfig) return "API Settings";
    if (llmConfig.provider === "mock") return "Mock Mode";
    if (llmConfig.provider === "anthropic") {
      return llmConfig.anthropicConfigured ? "Anthropic" : "Anthropic (No Key)";
    }
    if (llmConfig.provider === "openai") {
      return llmConfig.openaiConfigured ? "OpenAI" : "OpenAI (No Key)";
    }
    if (llmConfig.anthropicConfigured) return "Auto · Anthropic";
    if (llmConfig.openaiConfigured) return "Auto · OpenAI";
    return "Auto · Mock Fallback";
  }, [llmConfig]);

  const filteredInterventions = useMemo(() => {
    if (statusFilter === "all") return interventions;
    return interventions.filter((evt) => evt.alignment === statusFilter);
  }, [interventions, statusFilter]);

  const selectedIntervention = useMemo(() => {
    if (selectedInterventionId) {
      const found = interventions.find((i) => i.id === selectedInterventionId);
      if (found) return found;
    }
    return filteredInterventions[0] ?? interventions[0] ?? null;
  }, [selectedInterventionId, interventions, filteredInterventions]);

  const handleSimulateMaya = () => {
    evaluateMutation.mutate(MAYA_SCENARIO);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    evaluateMutation.mutate({
      actor: actor.trim() || "Northwind Engineer",
      query: query.trim(),
      proposedAction: proposedAction.trim() || undefined,
    });
    setQuery("");
    setProposedAction("");
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-300">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Heading level={1}>Recon</Heading>
                <Badge tone="purple">Behaviour Control Plane</Badge>
                <Badge tone="neutral">Northwind · 40 eng</Badge>
              </div>
              <p className="text-xs text-zinc-400">
                Organizational AI alignment, Socratic coaching &amp; policy
                audit log
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {apiOffline ? (
              <div className="flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300">
                <AlertCircle className="h-3 w-3" />
                API Offline
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <Radio className="h-3 w-3 animate-pulse" />
                Live 2s sync
              </div>
            )}
            <Button
              variant="secondary"
              size="md"
              onClick={() => setSettingsOpen(true)}
            >
              <KeyRound className="h-3.5 w-3.5 text-indigo-300" />
              {activeApiLabel}
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleSimulateMaya}
              disabled={evaluateMutation.isPending}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {evaluateMutation.isPending
                ? "Evaluating..."
                : "Simulate Maya's Question"}
            </Button>
          </div>
        </div>
      </header>

      {apiOffline && (
        <div className="border-b border-rose-500/30 bg-rose-950/30 px-4 py-2.5">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                Cannot reach the Recon API on{" "}
                <code className="font-mono text-rose-100">http://localhost:3001</code>
                . Make sure <code className="font-mono text-rose-100">npm run dev</code>{" "}
                is running cleanly.
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                interventionsQuery.refetch();
                policiesQuery.refetch();
                configQuery.refetch();
              }}
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </Button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Custom Tester + Live Intervention Feed */}
        <section className="lg:col-span-4 flex flex-col gap-3">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                <CardTitle>Ask Recon</CardTitle>
              </div>
              <Badge tone="neutral">1-Click or Custom</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-zinc-400">
                  Quick test scenarios (1-click):
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {QUICK_SCENARIOS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={evaluateMutation.isPending}
                      onClick={() => {
                        setActor(preset.actor);
                        evaluateMutation.mutate({
                          actor: preset.actor,
                          query: preset.query,
                          proposedAction: preset.proposedAction,
                        });
                      }}
                      className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-left text-[11px] font-medium text-zinc-300 hover:border-indigo-500/50 hover:text-indigo-200 transition-colors cursor-pointer disabled:opacity-50 truncate"
                      title={preset.query}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-zinc-500">
                <div className="h-px flex-1 bg-zinc-800/80" />
                <span>or ask your own</span>
                <div className="h-px flex-1 bg-zinc-800/80" />
              </div>

              <form onSubmit={handleCustomSubmit} className="space-y-2">
                <input
                  type="text"
                  value={actor}
                  onChange={(e) => setActor(e.target.value)}
                  placeholder="Engineer name & team"
                  aria-label="Engineer name and team"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      if (query.trim() && !evaluateMutation.isPending) {
                        handleCustomSubmit(e);
                      }
                    }
                  }}
                  placeholder="What are you trying to do? (Cmd/Ctrl+Enter to send)"
                  aria-label="Question or engineering intent"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none resize-none"
                />
                <input
                  type="text"
                  value={proposedAction}
                  onChange={(e) => setProposedAction(e.target.value)}
                  placeholder="Optional command (e.g. git push origin main)"
                  aria-label="Optional proposed command"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
                {evaluateMutation.isError && (
                  <p className="text-[11px] text-rose-400">
                    Evaluation failed. Make sure the Recon API is running and try again.
                  </p>
                )}
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="default"
                    size="sm"
                    disabled={evaluateMutation.isPending || !query.trim()}
                  >
                    <Send className="h-3 w-3" />
                    {evaluateMutation.isPending
                      ? "Evaluating..."
                      : "Evaluate Intent"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-zinc-400" />
                <CardTitle>Intervention Feed</CardTitle>
              </div>
              <Badge tone="neutral">{filteredInterventions.length}</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatusFilter(opt.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer border ${
                      statusFilter === opt.value
                        ? "bg-zinc-800 text-zinc-100 border-zinc-600"
                        : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {interventionsQuery.isLoading ? (
                  <Text muted className="text-xs py-4 text-center">
                    Loading audit log...
                  </Text>
                ) : filteredInterventions.length === 0 ? (
                  <Text muted className="text-xs py-4 text-center">
                    No interventions match "{statusFilter}".
                  </Text>
                ) : (
                  filteredInterventions.map((evt) => {
                    const isSelected = selectedIntervention?.id === evt.id;
                    return (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => setSelectedInterventionId(evt.id)}
                        className={`w-full text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                          isSelected
                            ? "border-indigo-500/60 bg-indigo-950/20"
                            : "border-zinc-800/90 bg-zinc-950/60 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-semibold text-zinc-100 truncate">
                            {evt.actor}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge tone={evt.alignment}>{evt.alignment}</Badge>
                            <Badge tone="neutral">
                              {evt.source.toUpperCase()}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-300 line-clamp-2 leading-relaxed">
                          {evt.query}
                        </p>
                        <p className="mt-1.5 text-[10px] font-mono text-zinc-500">
                          {new Date(evt.timestamp).toLocaleString()}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Center Column: Uncontrolled AI vs Recon Behaviour Layer */}
        <section className="lg:col-span-5">
          <InterventionComparison intervention={selectedIntervention} />
        </section>

        {/* Right Column: Policy Inspector */}
        <section className="lg:col-span-3">
          <PolicyInspector
            intervention={selectedIntervention}
            policies={policies}
          />
        </section>
      </main>
      <ApiSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={llmConfig}
      />
    </div>
  );
}

export default App;
