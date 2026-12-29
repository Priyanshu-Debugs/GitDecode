"use client";

import dynamic from "next/dynamic";
import { Search, X, AlertTriangle, Loader2 } from "lucide-react";
import type { DependencyGraph, GraphNode } from "@/app/lib/api";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const NvlGraphViewer = dynamic(
  () => import("@/components/ui/NvlGraphViewer"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#FAFBFC]">
        <Skeleton className="h-[75%] w-[85%] rounded-[var(--radius-lg)]" />
      </div>
    ),
  }
);

interface RepoGraphViewProps {
  repoId: string;
  graphData: DependencyGraph | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  blastRadiusFiles: string[];
  activeBlastFilePath: string | null;
  blastRadiusLoading: boolean;
  onNodeSelect: (node: GraphNode) => void;
  onClearBlast: () => void;
}

export function RepoGraphView({
  repoId,
  graphData,
  searchQuery,
  onSearchChange,
  blastRadiusFiles,
  activeBlastFilePath,
  blastRadiusLoading,
  onNodeSelect,
  onClearBlast,
}: RepoGraphViewProps) {
  return (
    <div className="flex h-full flex-col bg-[var(--bg-canvas)] p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-[300px]">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--text-tertiary)]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Locate file or symbol…"
            aria-label="Search knowledge graph"
            className="h-8 bg-[var(--bg-surface)] pl-8 text-[13px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {blastRadiusLoading && (
            <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
              <Loader2 className="size-3.5 animate-spin text-[var(--accent)]" aria-hidden="true" />
              Computing blast radius…
            </span>
          )}
          {activeBlastFilePath && !blastRadiusLoading && (
            <div className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1 text-[12px] text-[var(--status-warning)]">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-[260px] truncate font-mono">{activeBlastFilePath}</span>
              <span className="tabular-nums">({blastRadiusFiles.length} impacted)</span>
              <button
                type="button"
                onClick={onClearBlast}
                aria-label="Clear blast radius highlight"
                className="rounded-[4px] p-0.5 hover:bg-white/60"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="nvl-light-scope min-h-[420px] flex-1 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[#FAFBFC] shadow-[var(--shadow-xs)]">
        {!graphData ? (
          <div className="flex h-full items-center justify-center p-8 text-center">
            <div className="flex flex-col items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <p className="text-[13.5px] text-[var(--text-secondary)]">
                Loading knowledge graph…
              </p>
            </div>
          </div>
        ) : graphData.nodes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
            <p className="text-[14px] font-medium text-[var(--text-primary)]">
              No graph nodes available
            </p>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Resync this repository to rebuild the dependency graph.
            </p>
          </div>
        ) : (
          <NvlGraphViewer
            nodes={graphData.nodes}
            edges={graphData.edges}
            graphType="overview"
            repoId={repoId}
            blastRadiusFiles={blastRadiusFiles}
            searchQuery={searchQuery}
            onNodeSelect={onNodeSelect}
          />
        )}
      </div>

      {graphData && graphData.nodes.length > 0 && (
        <div className="mt-2.5 flex items-center justify-between text-[12px] text-[var(--text-tertiary)] tabular-nums">
          <span>Click any node to inspect details and highlight downstream blast radius.</span>
          <span>
            {graphData.nodes.length} nodes · {graphData.edges.length} edges
          </span>
        </div>
      )}
    </div>
  );
}
