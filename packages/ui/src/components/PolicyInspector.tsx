import { BookOpen, FileText, Scale } from "lucide-react";
import { useReconStore } from "../store/useReconStore";
import type { InterventionEvent, PolicyDoc } from "../types";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Heading,
  Panel,
  Text,
} from "./beui";

export function PolicyInspector({
  intervention,
  policies,
}: {
  intervention: InterventionEvent | null;
  policies: PolicyDoc[];
}) {
  const { activePolicyFilename, setActivePolicyFilename } = useReconStore();
  const activePolicy =
    policies.find((p) => p.filename === activePolicyFilename) ?? policies[0];

  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-indigo-400" />
            <CardTitle>Triggered Northwind Rules</CardTitle>
          </div>
          <Badge tone="neutral">
            {intervention ? intervention.citations.length : 0} cited
          </Badge>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {!intervention || intervention.citations.length === 0 ? (
            <Text muted className="text-xs">
              Select an intervention to inspect the exact Northwind policy
              excerpts that triggered.
            </Text>
          ) : (
            intervention.citations.map((citation, idx) => (
              <button
                key={`${citation.policy}-${idx}`}
                type="button"
                onClick={() => setActivePolicyFilename(citation.policy)}
                className="w-full text-left rounded-lg border border-zinc-800 bg-zinc-950/70 p-2.5 hover:border-indigo-500/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-indigo-300">
                    <FileText className="h-3 w-3" />
                    {citation.policy}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    Click to view
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-300">
                  "{citation.excerpt}"
                </p>
              </button>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="flex-1">
        <CardHeader>
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-zinc-400" />
            <CardTitle>Active Policy Viewer</CardTitle>
          </div>
          <Badge tone="info">data/*.md</Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {policies.map((doc) => {
              const isActive = doc.filename === activePolicy?.filename;
              return (
                <button
                  key={doc.filename}
                  type="button"
                  onClick={() => setActivePolicyFilename(doc.filename)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-mono transition-colors cursor-pointer border ${
                    isActive
                      ? "bg-indigo-500/20 text-indigo-200 border-indigo-500/40"
                      : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                  }`}
                >
                  {doc.filename}
                </button>
              );
            })}
          </div>

          {activePolicy ? (
            <Panel className="max-h-72 overflow-y-auto">
              <Heading level={3} className="mb-2 text-zinc-300">
                {activePolicy.title}
              </Heading>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-400">
                {activePolicy.content}
              </pre>
            </Panel>
          ) : (
            <Text muted className="text-xs">
              {policies.length === 0
                ? "Waiting for Northwind policies from the API..."
                : "Select a policy above to inspect its rules."}
            </Text>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
