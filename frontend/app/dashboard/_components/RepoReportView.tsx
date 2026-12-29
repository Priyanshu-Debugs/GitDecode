"use client";

import { useState } from "react";
import { FileText, Download, RefreshCw, Trash2, Loader2, FileDown } from "lucide-react";
import type { CodebaseReport, ReportPlan } from "@/app/lib/api";
import { ChatMarkdown } from "@/components/ui/ChatMarkdown";
import ReportGenerationView from "@/app/components/ReportGenerationView";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CornerBrackets } from "@/app/components/blueprint/BlueprintPrimitives";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface RepoReportViewProps {
  repoName: string;
  report: CodebaseReport | null;
  loading: boolean;
  generating: boolean;
  pdfDownloading: boolean;
  stages: string[];
  plan: ReportPlan | null;
  sectionProgress: { completed: number; total: number; title?: string } | null;
  error: string | null;
  canGenerate: boolean;
  onGenerate: () => void;
  onStop: () => void;
  onDownloadPdf: () => void;
  onDownloadMarkdown: () => void;
  onDeleteReport: () => void;
}

export function RepoReportView({
  repoName,
  report,
  loading,
  generating,
  pdfDownloading,
  stages,
  plan,
  sectionProgress,
  error,
  canGenerate,
  onGenerate,
  onStop,
  onDownloadPdf,
  onDownloadMarkdown,
  onDeleteReport,
}: RepoReportViewProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (loading) {
    return (
      <div className="mx-auto max-w-[780px] px-4 py-10 sm:px-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-6 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-[90%]" />
        <Skeleton className="mt-6 h-56 w-full rounded-[var(--radius-lg)]" />
      </div>
    );
  }

  if (generating) {
    return (
      <div className="px-4 py-10 sm:px-8">
        <ReportGenerationView
          stages={stages}
          plan={plan}
          sectionProgress={sectionProgress}
          repoName={repoName}
          onStop={onStop}
        />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="flex min-h-[420px] items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
        <div className="relative flex max-w-[460px] flex-col items-center rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] px-8 py-12 text-center">
          <CornerBrackets size={10} stroke={1.25} color="#118D4F" />
          <span className="flex size-11 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent)]">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Generate an architecture audit
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
            Compile a structured multi-section codebase report with embedded
            Mermaid diagrams ready for A4 PDF export.
          </p>
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-[13px] text-[var(--status-danger)]"
            >
              {error}
            </p>
          )}
          <Button
            className="mt-6"
            size="lg"
            disabled={!canGenerate}
            onClick={onGenerate}
          >
            Generate report
          </Button>
          {!canGenerate && (
            <p className="mt-2 text-[12px] text-[var(--text-tertiary)]">
              Daily free report limit reached. Try again later or upgrade to Pro.
            </p>
          )}
        </div>
      </div>
    );
  }

  const formattedDate = report.created_at
    ? new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(report.created_at))
    : "";

  return (
    <div className="min-h-full bg-[var(--bg-canvas)] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-[820px]">
        {/* Toolbar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
              Architecture audit
            </h1>
            {formattedDate && (
              <p className="mt-0.5 text-[12.5px] text-[var(--text-tertiary)] tabular-nums">
                Generated {formattedDate}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pdfDownloading}
              onClick={onDownloadPdf}
            >
              {pdfDownloading ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="size-3.5" aria-hidden="true" />
              )}
              {pdfDownloading ? "Exporting…" : "Export PDF"}
            </Button>
            <Button variant="outline" size="sm" onClick={onDownloadMarkdown}>
              <FileDown className="size-3.5" aria-hidden="true" />
              Markdown
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!canGenerate}
              onClick={onGenerate}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Regenerate
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Delete report"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4 text-[var(--status-danger)]" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* White Document Sheet */}
        <article className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-8 shadow-[var(--shadow-sm)] sm:px-10 sm:py-10">
          <ChatMarkdown content={report.report_markdown} />
        </article>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete architecture report?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the saved report for {repoName}. You can generate a
              new one anytime.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose variant="outline">Cancel</AlertDialogClose>
            <Button
              variant="destructive-solid"
              onClick={() => {
                setConfirmDelete(false);
                onDeleteReport();
              }}
            >
              Delete report
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
