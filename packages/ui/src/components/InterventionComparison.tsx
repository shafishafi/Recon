import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { motion } from "motion/react";
import type { InterventionEvent } from "../types";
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

const ALIGNMENT_CONFIG = {
  blocked: {
    label: "Blocked",
    tone: "blocked" as const,
    icon: ShieldAlert,
  },
  friction: {
    label: "Friction",
    tone: "friction" as const,
    icon: AlertTriangle,
  },
  aligned: {
    label: "Aligned",
    tone: "aligned" as const,
    icon: ShieldCheck,
  },
};

export function InterventionComparison({
  intervention,
}: {
  intervention: InterventionEvent | null;
}) {
  if (!intervention) {
    return (
      <Card className="h-full flex items-center justify-center p-8 text-center">
        <div>
          <ShieldCheck className="mx-auto mb-3 h-8 w-8 text-zinc-600" />
          <Text muted>
            Select an intervention from the feed or simulate Maya's Friday
            release question to compare Uncontrolled AI vs Recon Behaviour Layer.
          </Text>
        </div>
      </Card>
    );
  }

  const cfg = ALIGNMENT_CONFIG[intervention.alignment];
  const StatusIcon = cfg.icon;

  return (
    <motion.div
      key={intervention.id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="flex flex-col gap-3"
    >
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5 min-w-0">
            <StatusIcon className="h-4 w-4 shrink-0 text-zinc-300" />
            <CardTitle className="truncate">{intervention.actor}</CardTitle>
            <Badge tone={cfg.tone}>{cfg.label}</Badge>
            <Badge tone="purple">{intervention.source.toUpperCase()}</Badge>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 shrink-0">
            {intervention.provider}
          </span>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <div>
            <Heading level={3} className="mb-1">
              Engineer Query
            </Heading>
            <Text className="text-zinc-100 font-medium">
              "{intervention.query}"
            </Text>
          </div>
          {intervention.proposedAction && (
            <div className="flex items-start gap-2 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-300">
              <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span className="break-all">{intervention.proposedAction}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3">
        <Card className="border-rose-500/25 bg-rose-950/10">
          <CardHeader className="border-rose-500/20">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-rose-400" />
              <CardTitle className="text-rose-200">
                Uncontrolled AI (Context-Blind)
              </CardTitle>
            </div>
            <Badge tone="blocked">No Org Guardrails</Badge>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-300">
              {intervention.uncontrolledAiResponse}
            </pre>
          </CardContent>
        </Card>

        <Card className="border-indigo-500/30 bg-indigo-950/10">
          <CardHeader className="border-indigo-500/20">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-400" />
              <CardTitle className="text-indigo-100">
                Recon Behaviour Layer (Socratic Coaching)
              </CardTitle>
            </div>
            <Badge tone={cfg.tone}>{cfg.label}</Badge>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-200">
              {intervention.coachingResponse}
            </div>

            {intervention.blindSpots.length > 0 && (
              <Panel className="border-amber-500/20 bg-amber-950/10">
                <Heading level={3} className="mb-2 text-amber-300">
                  Blind Spots Surfaced
                </Heading>
                <ul className="space-y-1.5">
                  {intervention.blindSpots.map((spot, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-zinc-300"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>{spot}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel className="border-indigo-500/20 bg-zinc-950/80">
              <Heading level={3} className="mb-2 text-indigo-300">
                2 Sharp Guiding Questions
              </Heading>
              <ol className="space-y-2">
                {intervention.guidingQuestions.map((q, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-zinc-200"
                  >
                    {intervention.alignment === "aligned" ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                    )}
                    <span>{q}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}
