"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  RefreshCw,
  XCircle,
  ExternalLink,
  FolderUp,
  GitBranch,
  Lock,
  Globe,
  Loader2,
  MoreHorizontal,
  ArrowRight,
  FolderGit2,
} from "lucide-react";
import { motion } from "motion/react";
import type { RepoItem } from "@/app/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EASE_OUT } from "@/app/components/MotionPrimitives";
import { CornerBrackets } from "@/app/components/blueprint/BlueprintPrimitives";
import {
  githubUrlToRepoPath,
  repoDisplayName,
  formatRelativeTime,
} from "./helpers";
import { cn } from "@/lib/utils";

interface WorkspaceHomeProps {
  repos: RepoItem[];
  loading: boolean;
  isPro: boolean;
  githubRepos: any[];
  githubLoading: boolean;
  prefillUrl?: string | null;
  syncLoading: boolean;
  localUploading: boolean;
  resyncingRepoId: string | null;
  cancellingRepoId: string | null;
  urlChecking: boolean;
  urlCheckResult: any | null;
  urlCheckError: string | null;
  urlPreviewBranch: string;
  onBranchChange: (b: string) => void;
  onCheckUrl: (url: string) => void;
  onSyncRepo: (url: string, branch: string) => void;
  onResyncRepo: (repo: RepoItem) => void;
  onCancelSync: (repoId: string) => void;
  onLocalFolderUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

type StatusFilter = "all" | "completed" | "processing" | "failed";

function StatusBadge({ status }: { status: RepoItem["status"] }) {
  if (status === "completed") {
    return (
      <Badge variant="success" className="gap-1.5">
        <span className="size-1.5 rounded-full bg-[var(--status-success)]" aria-hidden="true" />
        Synced
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge variant="destructive" className="gap-1.5">
        <span className="size-1.5 rounded-full bg-[var(--status-danger)]" aria-hidden="true" />
        Failed
      </Badge>
    );
  }
  return (
    <Badge variant="warning" className="gap-1.5">
      <Loader2 className="size-3 animate-spin" aria-hidden="true" />
      {status === "queued" ? "Queued" : "Indexing"}
    </Badge>
  );
}

export function WorkspaceHome({
  repos,
  loading,
  isPro,
  githubRepos,
  githubLoading,
  prefillUrl,
  syncLoading,
  localUploading,
  resyncingRepoId,
  cancellingRepoId,
  urlChecking,
  urlCheckResult,
  urlCheckError,
  urlPreviewBranch,
  onBranchChange,
  onCheckUrl,
  onSyncRepo,
  onResyncRepo,
  onCancelSync,
  onLocalFolderUpload,
}: WorkspaceHomeProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [addOpen, setAddOpen] = useState(Boolean(prefillUrl));
  const [addTab, setAddTab] = useState<"url" | "github" | "local">("url");
  const [urlInput, setUrlInput] = useState(prefillUrl || "");
  const [ghFilter, setGhFilter] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (prefillUrl) {
      setUrlInput(prefillUrl);
      setAddOpen(true);
      setAddTab("url");
    }
  }, [prefillUrl]);

  useEffect(() => {
    if (fileInputRef.current) {
      fileInputRef.current.setAttribute("webkitdirectory", "true");
      fileInputRef.current.setAttribute("directory", "true");
    }
  }, [addTab, addOpen]);

  const filteredRepos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repos.filter((r) => {
      if (filter === "completed" && r.status !== "completed") return false;
      if (filter === "failed" && r.status !== "failed") return false;
      if (filter === "processing" && r.status !== "queued" && r.status !== "processing") return false;
      if (!q) return true;
      return (
        r.github_url.toLowerCase().includes(q) ||
        r.branch.toLowerCase().includes(q)
      );
    });
  }, [repos, filter, query]);

  const filteredGithubRepos = useMemo(() => {
    const q = ghFilter.trim().toLowerCase();
    return githubRepos.filter(
      (r) =>
        !q ||
        r.full_name?.toLowerCase().includes(q) ||
        r.name?.toLowerCase().includes(q)
    );
  }, [githubRepos, ghFilter]);

  const counts = {
    all: repos.length,
    completed: repos.filter((r) => r.status === "completed").length,
    processing: repos.filter((r) => r.status === "queued" || r.status === "processing").length,
    failed: repos.filter((r) => r.status === "failed").length,
  };

  return (
    <div className="min-h-full bg-[var(--bg-canvas)]">
      <div className="mx-auto w-full max-w-[1160px] px-4 py-8 sm:px-8 sm:py-10">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] leading-[1.15] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
              Repositories
            </h1>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              Connect, index, and inspect your codebase dependency graphs.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {!isPro && (
              <Button variant="outline" size="sm" render={<Link href="/pricing" />}>
                Upgrade to Pro
              </Button>
            )}
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Add repository
            </Button>
          </div>
        </div>

        {/* Interactive 4-Column Hairline KPI Bar */}
        <div
          role="group"
          aria-label="Repository status summary"
          className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-4"
        >
          {(
            [
              {
                id: "all" as StatusFilter,
                label: "Total repositories",
                value: counts.all,
                dotClass: "bg-[var(--text-primary)]",
                note: "Connected",
              },
              {
                id: "completed" as StatusFilter,
                label: "Synced graphs",
                value: counts.completed,
                dotClass: "bg-[var(--accent)]",
                note: "Ready to query",
              },
              {
                id: "processing" as StatusFilter,
                label: "Indexing now",
                value: counts.processing,
                dotClass:
                  counts.processing > 0
                    ? "bg-[var(--status-warning)] gd-pulse-dot"
                    : "bg-[var(--border-strong)]",
                note: counts.processing > 0 ? "Active queue" : "Idle",
              },
              {
                id: "failed" as StatusFilter,
                label: "Needs attention",
                value: counts.failed,
                dotClass:
                  counts.failed > 0
                    ? "bg-[var(--status-danger)]"
                    : "bg-[var(--border-strong)]",
                note: counts.failed > 0 ? "Retry required" : "All healthy",
              },
            ] as const
          ).map((kpi) => {
            const selected = filter === kpi.id;
            return (
              <button
                key={kpi.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(kpi.id)}
                className={cn(
                  "group relative flex flex-col items-start bg-[var(--bg-surface)] px-5 py-4 text-left transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-canvas)]/70 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]",
                  selected && "bg-[var(--accent-subtle)]/35"
                )}
              >
                {selected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]"
                  />
                )}
                <span className="flex w-full items-center justify-between gap-2 text-[12px] font-medium text-[var(--text-tertiary)]">
                  <span>{kpi.label}</span>
                  <span className={cn("size-1.5 rounded-full", kpi.dotClass)} aria-hidden="true" />
                </span>
                <span className="mt-1.5 flex w-full items-baseline justify-between gap-2">
                  <span className="text-[26px] leading-none font-semibold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
                    {loading ? "—" : kpi.value}
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--text-tertiary)]">
                    {kpi.note}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter & View Bar */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Filter repositories by status"
            className="inline-flex w-fit items-center gap-0.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "completed", label: "Synced" },
                { id: "processing", label: "Indexing" },
                { id: "failed", label: "Failed" },
              ] as { id: StatusFilter; label: string }[]
            ).map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setFilter(item.id)}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-[12.5px] font-medium whitespace-nowrap transition-colors duration-[var(--dur-micro)]",
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="repo-status-filter"
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className="absolute inset-0 rounded-[2px] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                  <span className="relative z-10 font-mono text-[10.5px] text-[var(--text-tertiary)] tabular-nums">
                    {counts[item.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-[260px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--text-tertiary)]"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by name or branch…"
                aria-label="Filter repositories"
                className="h-8 pl-8 text-[13px]"
              />
            </div>

            <div className="inline-flex shrink-0 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 shadow-[var(--shadow-xs)]">
              <button
                type="button"
                onClick={() => setView("grid")}
                aria-label="Grid view"
                aria-pressed={view === "grid"}
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-[2px] transition-colors duration-[var(--dur-micro)]",
                  view === "grid"
                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                )}
              >
                <LayoutGrid className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                aria-label="List view"
                aria-pressed={view === "list"}
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-[2px] transition-colors duration-[var(--dur-micro)]",
                  view === "list"
                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                )}
              >
                <List className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Repo Collection */}
        <div className="mt-5">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                >
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-5 w-16" />
                  </div>
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-2 h-8 w-full" />
                </div>
              ))}
            </div>
          ) : filteredRepos.length === 0 ? (
            <div className="relative flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] px-6 py-16 text-center">
              <CornerBrackets size={10} stroke={1.25} color="#118D4F" />
              <span className="flex size-11 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent)]">
                <FolderGit2 className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                {repos.length === 0
                  ? "Connect your first repository"
                  : "No repositories match your filter"}
              </h2>
              <p className="mt-1.5 max-w-[390px] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                {repos.length === 0
                  ? "Paste a GitHub URL, pick from your connected account, or upload a local project folder."
                  : "Try adjusting your search query or switching status tabs."}
              </p>
              <div className="mt-5">
                {repos.length === 0 ? (
                  <Button onClick={() => setAddOpen(true)}>
                    <Plus className="size-4" aria-hidden="true" />
                    Add repository
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQuery("");
                      setFilter("all");
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            </div>
          ) : view === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRepos.map((repo) => {
                const name = repoDisplayName(repo.github_url);
                const href = githubUrlToRepoPath(repo.github_url);
                const isLocal = repo.github_url.startsWith("local://");
                const isActiveSync = repo.status === "queued" || repo.status === "processing";

                return (
                  <article
                    key={repo.id}
                    className="group relative flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] transition-[border-color,box-shadow] duration-[var(--dur-micro)] hover:border-[var(--accent)]/55 hover:shadow-[var(--shadow-sm)]"
                  >
                    <CornerBrackets
                      size={9}
                      stroke={1.25}
                      color="#118D4F"
                      className="opacity-0 transition-opacity duration-[var(--dur-micro)] group-hover:opacity-100"
                    />
                    <div>
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="flex size-7 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] group-hover:border-[var(--accent-border)] group-hover:bg-[var(--accent-subtle)] group-hover:text-[var(--accent)]"
                          >
                            {isLocal ? (
                              <FolderUp className="size-3.5" />
                            ) : (
                              <FolderGit2 className="size-3.5" />
                            )}
                          </span>
                          <Link
                            href={href}
                            prefetch={repo.status === "completed"}
                            transitionTypes={["nav-forward"]}
                            className="min-w-0 flex-1 truncate text-[14.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] after:absolute after:inset-0 after:content-[''] hover:text-[var(--accent)]"
                            translate="no"
                          >
                            {name}
                          </Link>
                        </div>
                        <StatusBadge status={repo.status} />
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--text-tertiary)]">
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[11px] leading-none text-[var(--text-secondary)]">
                          <GitBranch className="size-2.5" aria-hidden="true" />
                          {repo.branch}
                        </span>
                        {repo.last_synced_commit && (
                          <span className="font-mono text-[11px] text-[var(--text-tertiary)]">
                            {repo.last_synced_commit.slice(0, 7)}
                          </span>
                        )}
                        {repo.last_synced_at && (
                          <span className="ml-auto text-[11.5px] tabular-nums">
                            {formatRelativeTime(repo.last_synced_at)}
                          </span>
                        )}
                      </div>

                      {repo.status === "failed" && repo.error_message && (
                        <p className="mt-3 line-clamp-2 rounded-[2px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-[12px] text-[var(--status-danger)]">
                          {repo.error_message}
                        </p>
                      )}
                      {isActiveSync && (
                        <div className="mt-3">
                          {repo.detailed_status && (
                            <p className="mb-1.5 text-[12px] text-[var(--text-secondary)]">
                              {repo.detailed_status}
                            </p>
                          )}
                          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[var(--status-warning-border)]/50">
                            <div className="h-full w-2/5 animate-pulse rounded-full bg-[var(--status-warning)]" />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="relative z-10 mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                      <span className="inline-flex items-center text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors duration-[var(--dur-micro)] group-hover:text-[var(--accent)]">
                        {isActiveSync ? "View progress" : "Open workspace"}
                        <ArrowRight
                          className="ml-1 size-3.5 transition-transform duration-[var(--dur-micro)] group-hover:translate-x-[3px]"
                          aria-hidden="true"
                        />
                      </span>

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <button
                              type="button"
                              aria-label={`Actions for ${name}`}
                              className="inline-flex size-7 items-center justify-center rounded-[2px] text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                            />
                          }
                        >
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          {!isActiveSync && (
                            <DropdownMenuItem
                              disabled={resyncingRepoId === repo.id}
                              onClick={() => onResyncRepo(repo)}
                            >
                              <RefreshCw className="size-3.5" aria-hidden="true" />
                              Resync repository
                            </DropdownMenuItem>
                          )}
                          {isActiveSync && (
                            <DropdownMenuItem
                              disabled={cancellingRepoId === repo.id}
                              onClick={() => onCancelSync(repo.id)}
                            >
                              <XCircle className="size-3.5" aria-hidden="true" />
                              Cancel indexing
                            </DropdownMenuItem>
                          )}
                          {!isLocal && (
                            <DropdownMenuItem
                              render={
                                <a
                                  href={repo.github_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                />
                              }
                            >
                              <ExternalLink className="size-3.5" aria-hidden="true" />
                              Open on GitHub
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]">
              <table className="w-full min-w-[660px] text-left text-[13.5px]">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-tertiary)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Repository</th>
                    <th className="px-4 py-2.5 font-medium">Branch</th>
                    <th className="px-4 py-2.5 font-medium">Commit</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Last synced</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredRepos.map((repo) => {
                    const name = repoDisplayName(repo.github_url);
                    const href = githubUrlToRepoPath(repo.github_url);
                    const isLocal = repo.github_url.startsWith("local://");
                    const isActiveSync = repo.status === "queued" || repo.status === "processing";
                    return (
                      <tr
                        key={repo.id}
                        className="transition-colors duration-[var(--dur-micro)] hover:bg-[var(--accent-subtle)]/30"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={href}
                            prefetch={repo.status === "completed"}
                            transitionTypes={["nav-forward"]}
                            className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                            translate="no"
                          >
                            {isLocal ? (
                              <FolderUp className="size-3.5 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true" />
                            ) : (
                              <FolderGit2 className="size-3.5 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true" />
                            )}
                            {name}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[11px] leading-none text-[var(--text-secondary)]">
                            <GitBranch className="size-2.5" aria-hidden="true" />
                            {repo.branch}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11.5px] text-[var(--text-tertiary)]">
                          {repo.last_synced_commit ? repo.last_synced_commit.slice(0, 7) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={repo.status} />
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-tertiary)] tabular-nums">
                          {formatRelativeTime(repo.last_synced_at || repo.created_at) || "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {isActiveSync ? (
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={cancellingRepoId === repo.id}
                                onClick={() => onCancelSync(repo.id)}
                              >
                                Cancel
                              </Button>
                            ) : (
                              <Button
                                size="xs"
                                variant="ghost"
                                disabled={resyncingRepoId === repo.id}
                                onClick={() => onResyncRepo(repo)}
                              >
                                <RefreshCw className="size-3" aria-hidden="true" />
                                Resync
                              </Button>
                            )}
                            <Button
                              size="xs"
                              variant="outline"
                              render={<Link href={href} prefetch={repo.status === "completed"} />}
                            >
                              Open
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Repository Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>Add repository</DialogTitle>
            <DialogDescription>
              Connect a GitHub URL, import from your account, or upload a local project folder.
            </DialogDescription>
          </DialogHeader>

          <div
            role="tablist"
            className="flex gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
          >
            {(
              [
                { id: "url", label: "GitHub URL" },
                { id: "github", label: "Your GitHub" },
                { id: "local", label: "Local folder" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={addTab === t.id}
                onClick={() => setAddTab(t.id)}
                className={cn(
                  "flex-1 rounded-[var(--radius-xs)] px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                  addTab === t.id
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {addTab === "url" && (
            <div className="flex flex-col gap-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onCheckUrl(urlInput);
                }}
                className="flex gap-2"
              >
                <Input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://github.com/owner/repository"
                  aria-label="GitHub repository URL"
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono text-[13px]"
                />
                <Button type="submit" variant="outline" disabled={urlChecking || !urlInput.trim()}>
                  {urlChecking ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : "Verify"}
                </Button>
              </form>

              {urlCheckError && (
                <p role="alert" className="rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-[13px] text-[var(--status-danger)]">
                  {urlCheckError}
                </p>
              )}

              {urlCheckResult && (
                <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                      {urlCheckResult.full_name || urlInput}
                    </span>
                    <Badge variant={urlCheckResult.is_private ? "warning" : "success"}>
                      {urlCheckResult.is_private ? (
                        <Lock className="size-3" aria-hidden="true" />
                      ) : (
                        <Globe className="size-3" aria-hidden="true" />
                      )}
                      {urlCheckResult.is_private ? "Private" : "Public"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="preview-branch" className="text-[12px] text-[var(--text-secondary)]">
                      Branch
                    </label>
                    <Input
                      id="preview-branch"
                      value={urlPreviewBranch}
                      onChange={(e) => onBranchChange(e.target.value)}
                      className="h-8 w-40 font-mono text-[12px]"
                    />
                  </div>
                </div>
              )}

              <Button
                disabled={syncLoading || !urlInput.trim()}
                onClick={() => {
                  const target = urlCheckResult?.html_url || urlInput.trim();
                  setAddOpen(false);
                  onSyncRepo(target, urlPreviewBranch || "main");
                }}
              >
                {syncLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {syncLoading ? "Starting sync…" : "Connect & analyze"}
              </Button>
            </div>
          )}

          {addTab === "github" && (
            <div className="flex flex-col gap-3">
              <Input
                type="search"
                value={ghFilter}
                onChange={(e) => setGhFilter(e.target.value)}
                placeholder="Search your GitHub repositories…"
                aria-label="Search GitHub repositories"
              />
              <div className="flex max-h-[280px] flex-col gap-1.5 overflow-y-auto pr-1">
                {githubLoading ? (
                  [1, 2, 3].map((i) => <Skeleton key={i} className="h-11 w-full" />)
                ) : filteredGithubRepos.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-[var(--text-tertiary)]">
                    No GitHub repositories found.
                  </p>
                ) : (
                  filteredGithubRepos.slice(0, 40).map((gh) => (
                    <div
                      key={gh.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                          {gh.full_name || gh.name}
                        </div>
                        <div className="font-mono text-[11px] text-[var(--text-tertiary)]">
                          {gh.default_branch || "main"} {gh.private ? "· private" : "· public"}
                        </div>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setAddOpen(false);
                          onSyncRepo(gh.html_url, gh.default_branch || "main");
                        }}
                      >
                        Analyze
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {addTab === "local" && (
            <div className="flex flex-col items-center gap-3 rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--bg-canvas)] px-6 py-10 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)]">
                <FolderUp className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[14px] font-medium text-[var(--text-primary)]">
                  Upload a local project directory
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  Up to 50 MB uncompressed. Automatically skips{" "}
                  <code className="font-mono">node_modules</code>,{" "}
                  <code className="font-mono">.git</code>, and{" "}
                  <code className="font-mono">.venv</code>.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => {
                  setAddOpen(false);
                  onLocalFolderUpload(e);
                }}
                className="sr-only"
                id="local-folder-upload"
              />
              <Button
                disabled={localUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {localUploading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {localUploading ? "Uploading…" : "Choose folder"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
