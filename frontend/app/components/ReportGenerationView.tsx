"use client";

import { useRef, useEffect } from "react";
import { Check, Loader2, Circle, FileText, Square } from "lucide-react";
import type { ReportPlan } from "@/app/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ReportGenerationViewProps {
  stages: string[];
  plan: ReportPlan | null;
  sectionProgress: { completed: number; total: number; title?: string } | null;
  repoName?: string;
  onStop?: () => void;
}

export default function ReportGenerationView({
  stages = [],
  plan = null,
  sectionProgress = null,
  repoName,
  onStop,
}: ReportGenerationViewProps) {
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [stages]);

  let percent = 6;
  if (sectionProgress && sectionProgress.total > 0) {
    percent = Math.min(
      98,
      Math.max(18, Math.round((sectionProgress.completed / sectionProgress.total) * 100))
    );
  } else if (plan) {
    percent = 18;
  } else if (stages.length > 0) {
    percent = Math.min(14, stages.length * 3 + 4);
  }

  const isPlanReady = Boolean(plan);
  const isSectionsDone = Boolean(
    sectionProgress &&
      sectionProgress.total > 0 &&
      sectionProgress.completed === sectionProgress.total
  );

  const pipelineSteps = [
    {
      name: "Planner agent",
      desc: "Classifies domain and structural metrics",
      status: stages.length >= 1 ? "done" : "active",
    },
    {
      name: "Orchestrator",
      desc: "Constructs section blueprint",
      status: isPlanReady ? "done" : stages.length >= 1 ? "active" : "queued",
    },
    {
      name: "Section workers",
      desc:
        sectionProgress && sectionProgress.total > 0
          ? `Drafting section ${Math.min(sectionProgress.completed + 1, sectionProgress.total)} of ${sectionProgress.total}`
          : "Authoring sections in parallel",
      status: isSectionsDone ? "done" : isPlanReady ? "active" : "queued",
    },
    {
      name: "Reducer",
      desc: "Merges drafts and Mermaid diagrams",
      status: isSectionsDone ? "active" : "queued",
    },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-[720px] rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent)]">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
              Generating architecture report
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
              {repoName ? `Analyzing ${repoName}` : "Running multi-agent analysis"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[13px] font-semibold text-[var(--accent)] tabular-nums">
            {percent}%
          </span>
          {onStop && (
            <Button variant="outline" size="sm" onClick={onStop}>
              <Square className="size-3 fill-current" aria-hidden="true" />
              Stop
            </Button>
          )}
        </div>
      </div>

      {/* Progress Track */}
      <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-transform duration-300 ease-[var(--ease-out)] origin-left"
          style={{ transform: `scaleX(${percent / 100})` }}
        />
      </div>

      {/* Pipeline Steps */}
      <ol className="mt-6 grid gap-2.5 sm:grid-cols-2">
        {pipelineSteps.map((step) => (
          <li
            key={step.name}
            className={cn(
              "flex items-start gap-3 rounded-[var(--radius-md)] border p-3.5",
              step.status === "active"
                ? "border-[var(--accent-border)] bg-[var(--accent-subtle)]/50"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            )}
          >
            <span className="mt-0.5 shrink-0">
              {step.status === "done" ? (
                <Check className="size-4 text-[var(--status-success)]" aria-hidden="true" />
              ) : step.status === "active" ? (
                <Loader2 className="size-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <Circle className="size-4 text-[var(--text-disabled)]" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                {step.name}
              </div>
              <div className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                {step.desc}
              </div>
            </div>
          </li>
        ))}
      </ol>

      {/* Planned Sections */}
      {plan && plan.sections && plan.sections.length > 0 && (
        <div className="mt-5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div className="mb-2 text-[12px] font-medium text-[var(--text-tertiary)]">
            Report outline ({plan.sections.length} sections)
          </div>
          <ul className="grid gap-1.5 text-[13px] text-[var(--text-secondary)] sm:grid-cols-2">
            {plan.sections.map((sec, idx) => {
              const completed = sectionProgress ? idx < sectionProgress.completed : false;
              return (
                <li key={`${sec.title}-${idx}`} className="flex items-center gap-2 truncate">
                  {completed ? (
                    <Check className="size-3.5 shrink-0 text-[var(--status-success)]" aria-hidden="true" />
                  ) : (
                    <span className="size-1.5 shrink-0 rounded-full bg-[var(--border-strong)]" aria-hidden="true" />
                  )}
                  <span className={cn("truncate", completed && "text-[var(--text-primary)]")}>
                    {sec.title}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Activity Log */}
      {stages.length > 0 && (
        <div className="mt-5 max-h-[140px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[#F8F9FA] px-4 py-3 font-mono text-[12px] text-[var(--text-secondary)]">
          {stages.map((stage, i) => (
            <div key={`${i}-${stage}`} className="py-0.5">
              {stage}
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      )}
    </div>
  );
}
