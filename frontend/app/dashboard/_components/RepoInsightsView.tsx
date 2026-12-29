"use client";

import { useState, useMemo } from "react";
import { Activity, Loader2 } from "lucide-react";
import type { DependencyGraph } from "@/app/lib/api";
import { getBlastRadius } from "@/app/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getLangColor } from "./helpers";

interface RepoInsightsViewProps {
  repoId: string;
  summaryData: any | null;
  graphData: DependencyGraph | null;
}

export function RepoInsightsView({
  repoId,
  summaryData,
  graphData,
}: RepoInsightsViewProps) {
  const [selectedFile, setSelectedFile] = useState("");
  const [runningBlast, setRunningBlast] = useState(false);
  const [affectedFiles, setAffectedFiles] = useState<string[] | null>(null);
  const [blastError, setBlastError] = useState<string | null>(null);

  const fileOptions = useMemo(() => {
    if (!graphData?.nodes) return [];
    const set = new Set<string>();
    graphData.nodes.forEach((n) => {
      if (n.file_path) set.add(n.file_path);
    });
    return Array.from(set).sort();
  }, [graphData]);

  const langBreakdown = useMemo(() => {
    if (summaryData?.languages && typeof summaryData.languages === "object") {
      const entries = Object.entries(summaryData.languages as Record<string, number>)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]);
      const total = entries.reduce((sum, [, c]) => sum + c, 0) || 1;
      return entries.map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / total) * 100),
      }));
    }
    if (!graphData?.nodes) return [];
    const counts: Record<string, number> = {};
    graphData.nodes.forEach((n) => {
      if (n.language) counts[n.language] = (counts[n.language] || 0) + 1;
    });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, [, c]) => sum + c, 0) || 1;
    return entries.map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / total) * 100),
    }));
  }, [summaryData, graphData]);

  const stats = summaryData?.stats || {
    files: graphData?.nodes?.filter((n) => (n.type || "file").toLowerCase() === "file").length || 0,
    classes: graphData?.nodes?.filter((n) => n.type?.toLowerCase() === "class").length || 0,
    functions: graphData?.nodes?.filter((n) => {
      const t = n.type?.toLowerCase();
      return t === "function" || t === "method";
    }).length || 0,
    routes: graphData?.nodes?.filter((n) => n.type?.toLowerCase() === "route").length || 0,
    edges: graphData?.edges?.length || 0,
  };

  const handleRunBlast = async () => {
    if (!selectedFile) return;
    setRunningBlast(true);
    setBlastError(null);
    try {
      const res = await getBlastRadius(repoId, selectedFile);
      setAffectedFiles(res.affected_files || []);
    } catch (err) {
      setBlastError(
        err instanceof Error ? err.message : "Failed to compute blast radius."
      );
      setAffectedFiles(null);
    } finally {
      setRunningBlast(false);
    }
  };

  return (
    <div className="min-h-full bg-[var(--bg-canvas)] px-4 py-8 sm:px-8">
      <div className="mx-auto flex max-w-[1040px] flex-col gap-6">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Repository insights
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Structural metrics, language distribution, and 3-hop impact analysis.
          </p>
        </div>

        {/* Ruled KPI Strip (zero nested cards) */}
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-5">
          {[
            { label: "Files", value: stats.files ?? 0 },
            { label: "Classes", value: stats.classes ?? 0 },
            { label: "Functions", value: stats.functions ?? 0 },
            { label: "Routes", value: stats.routes ?? 0 },
            { label: "Edges", value: stats.edges ?? 0 },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-[var(--bg-surface)] p-5">
              <div className="text-[12px] font-medium text-[var(--text-tertiary)]">
                {kpi.label}
              </div>
              <div className="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
                {Number(kpi.value).toLocaleString()}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          {/* Language Breakdown */}
          <section className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              Language distribution
            </h2>
            {langBreakdown.length === 0 ? (
              <p className="mt-4 text-[13px] text-[var(--text-tertiary)]">
                No language metadata available yet.
              </p>
            ) : (
              <div className="mt-5 flex flex-col gap-3.5">
                {langBreakdown.slice(0, 8).map((lang) => (
                  <div key={lang.name}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                        <span
                          className="size-2.5 rounded-[2px]"
                          style={{ backgroundColor: getLangColor(lang.name) }}
                          aria-hidden="true"
                        />
                        {lang.name}
                      </span>
                      <span className="font-mono text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                        {lang.pct}% ({lang.count})
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-[2px]"
                        style={{
                          width: `${Math.max(2, lang.pct)}%`,
                          backgroundColor: getLangColor(lang.name),
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Blast Radius Simulator */}
          <section className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                3-hop blast radius analyzer
              </h2>
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Choose a module to inspect every downstream dependent affected by a change.
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <select
                value={selectedFile}
                onChange={(e) => setSelectedFile(e.target.value)}
                aria-label="Select file for blast radius analysis"
                className="h-9 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 font-mono text-[12px] text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="">Select a file path…</option>
                {fileOptions.map((fp) => (
                  <option key={fp} value={fp}>
                    {fp}
                  </option>
                ))}
              </select>
              <Button
                disabled={!selectedFile || runningBlast}
                onClick={handleRunBlast}
              >
                {runningBlast && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {runningBlast ? "Analyzing…" : "Analyze impact"}
              </Button>
            </div>

            {blastError && (
              <p role="alert" className="mt-3 text-[13px] text-[var(--status-danger)]">
                {blastError}
              </p>
            )}

            {affectedFiles !== null && (
              <div className="mt-5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Impacted modules
                  </span>
                  <Badge
                    variant={
                      affectedFiles.length >= 8
                        ? "destructive"
                        : affectedFiles.length >= 3
                          ? "warning"
                          : "success"
                    }
                    className="tabular-nums"
                  >
                    {affectedFiles.length} affected
                  </Badge>
                </div>

                {affectedFiles.length === 0 ? (
                  <p className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3 text-[13px] text-[var(--text-secondary)]">
                    No downstream dependents found within 3 hops.
                  </p>
                ) : (
                  <ul className="max-h-[240px] divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                    {affectedFiles.map((file) => (
                      <li
                        key={file}
                        className="truncate px-3.5 py-2 font-mono text-[12px] text-[var(--text-primary)]"
                      >
                        {file}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
