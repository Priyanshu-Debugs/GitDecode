"use client";

import { Check, Loader2, Circle, GitBranch, FileCode2, Database, Network } from "lucide-react";
import { cn } from "@/lib/utils";

interface AgentBentoGridProps {
  detailedStatus?: string;
  repoName?: string;
}

const STAGES = [
  {
    id: "cloning",
    title: "Shallow clone",
    desc: "Fetching branch snapshot at depth 1",
    icon: GitBranch,
    keys: ["queued", "cloning", "clone", "fetching"],
  },
  {
    id: "parsing",
    title: "AST parsing",
    desc: "Extracting files, classes, functions, and imports",
    icon: FileCode2,
    keys: ["parsing", "parse", "ast", "processing"],
  },
  {
    id: "saving",
    title: "Graph indexing",
    desc: "Persisting nodes and edges to PostgreSQL JSONB",
    icon: Database,
    keys: ["saving", "save", "indexing", "storing"],
  },
  {
    id: "diagrams",
    title: "Architecture maps",
    desc: "Compiling dependency diagrams and context cache",
    icon: Network,
    keys: ["diagram", "caching", "cache", "completing", "completed"],
  },
];

function resolveActiveIndex(status: string): number {
  const s = status.toLowerCase();
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (STAGES[i].keys.some((k) => s.includes(k))) return i;
  }
  return 1;
}

export function AgentBentoGrid({
  detailedStatus = "processing",
  repoName = "Repository",
}: AgentBentoGridProps) {
  const activeIdx = resolveActiveIndex(detailedStatus);

  return (
    <div className="mx-auto w-full max-w-[760px] rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Indexing {repoName}
          </h2>
          <p className="mt-1 text-[13.5px] text-[var(--text-secondary)]">
            This usually takes under 60 seconds. You can safely keep this tab open.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-3 py-1 text-[12px] font-medium text-[var(--accent)]">
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          {detailedStatus}
        </span>
      </div>

      <ol className="mt-6 grid gap-3 sm:grid-cols-2">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isDone = idx < activeIdx;
          const isActive = idx === activeIdx;

          return (
            <li
              key={stage.id}
              className={cn(
                "flex items-start gap-3.5 rounded-[var(--radius-md)] border p-4 transition-colors duration-[var(--dur-micro)]",
                isActive
                  ? "border-[var(--accent-border)] bg-[var(--accent-subtle)]/50"
                  : isDone
                    ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-70"
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border",
                  isActive
                    ? "border-[var(--accent-border)] bg-[var(--bg-surface)] text-[var(--accent)]"
                    : isDone
                      ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-tertiary)]"
                )}
              >
                {isDone ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : isActive ? (
                  <Icon className="size-4" aria-hidden="true" />
                ) : (
                  <Circle className="size-3.5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {stage.title}
                </div>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                  {stage.desc}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
