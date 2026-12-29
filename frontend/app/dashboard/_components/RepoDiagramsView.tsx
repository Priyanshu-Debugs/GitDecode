"use client";

import dynamic from "next/dynamic";
import { motion } from "motion/react";
import type { RepoDiagrams } from "@/app/lib/api";
import { EASE_OUT } from "@/app/components/MotionPrimitives";
import { Skeleton } from "@/components/ui/skeleton";
import { CornerBrackets } from "@/app/components/blueprint/BlueprintPrimitives";
import { cn } from "@/lib/utils";

const MermaidDiagram = dynamic(
  () => import("@/components/ui/MermaidDiagram").then((m) => m.MermaidDiagram),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[calc(100dvh-180px)] w-full rounded-[var(--radius-lg)]" />,
  }
);

interface RepoDiagramsViewProps {
  diagrams: RepoDiagrams | null;
  loading: boolean;
  activeTab: "arch" | "flow" | "data";
  onTabChange: (tab: "arch" | "flow" | "data") => void;
}

const DIAGRAM_TABS: { id: "arch" | "flow" | "data"; label: string }[] = [
  { id: "arch", label: "System architecture" },
  { id: "flow", label: "User flow" },
  { id: "data", label: "Data flow" },
];

export function RepoDiagramsView({
  diagrams,
  loading,
  activeTab,
  onTabChange,
}: RepoDiagramsViewProps) {
  const chart =
    activeTab === "arch"
      ? (diagrams as any)?.architecture
      : activeTab === "flow"
        ? (diagrams as any)?.userFlow || (diagrams as any)?.user_flow
        : (diagrams as any)?.dataFlow || (diagrams as any)?.data_flow;

  return (
    <div className="flex h-full flex-col bg-[var(--bg-canvas)] p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Architecture diagrams
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Generated automatically from the parsed dependency graph.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Diagram types"
          className="inline-flex gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-xs)]"
        >
          {DIAGRAM_TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={cn(
                  "relative rounded-[var(--radius-xs)] px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors",
                  active
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="diagram-type-tab"
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className="absolute inset-0 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {loading ? (
          <Skeleton className="h-[calc(100dvh-180px)] w-full rounded-[var(--radius-lg)]" />
        ) : chart ? (
          <MermaidDiagram chart={chart} isDedicatedView />
        ) : (
          <div className="relative flex h-[380px] flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] px-6 text-center">
            <CornerBrackets size={10} stroke={1.25} color="#118D4F" />
            <p className="text-[14px] font-medium text-[var(--text-primary)]">
              Diagram not available for this view
            </p>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Try switching diagram tabs or resyncing the repository.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
