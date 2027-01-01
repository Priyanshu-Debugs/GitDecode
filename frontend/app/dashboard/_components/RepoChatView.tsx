"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  FileCode2,
  ArrowUpRight,
  ArrowDown,
  ChevronRight,
  Download,
  SquarePen,
} from "lucide-react";
import type { ChatMessage, TraceStep } from "@/app/lib/api";
import { ChatMarkdown, parseThinkBlocks } from "@/components/ui/ChatMarkdown";
import { BrandMark } from "@/app/components/BrandMark";
import { code as shikiCodePlugin } from "@streamdown/code";
import type { BundledLanguage } from "shiki";
import {
  ChainOfThought,
  ChainOfThoughtHeader,
  ChainOfThoughtContent,
  ChainOfThoughtStep,
} from "@/components/ai-elements/chain-of-thought";
import { EASE_OUT } from "@/app/components/MotionPrimitives";
import ChatInput from "@/app/components/ChatInput";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STARTER_PROMPTS = [
  {
    label: "Architecture",
    prompt: "Summarize the high-level architecture of this repository",
  },
  {
    label: "Auth & security",
    prompt: "Where is authentication and authorization handled?",
  },
  {
    label: "Entry points",
    prompt: "What are the main entry points and API routes?",
  },
  {
    label: "Blast radius",
    prompt: "Which modules have the highest downstream blast radius?",
  },
];

interface NormalizedSource {
  file_path: string;
  start_line?: number;
  end_line?: number;
  node_type?: string;
}

interface RepoChatViewProps {
  repoId: string;
  repoName: string;
  messages: ChatMessage[];
  historyLoading: boolean;
  sending: boolean;
  onSend: (query: string) => void;
  onStop?: () => void;
  onNewChat?: () => void;
  onFeedback: (msgId: string, type: "up" | "down") => void;
  onOpenFile: (filePath: string) => void;
  feedbackState: Record<string, string>;
  fileViewerOpen: boolean;
  onFileViewerOpenChange: (open: boolean) => void;
  fileName: string;
  fileContent: string | null;
  fileLoading: boolean;
}

const EXT_TO_LANG: Record<string, BundledLanguage> = {
  py: "python",
  pyi: "python",
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  mjs: "javascript",
  cjs: "javascript",
  json: "json",
  yml: "yaml",
  yaml: "yaml",
  toml: "toml",
  md: "markdown",
  sql: "sql",
  sh: "bash",
  css: "css",
  scss: "scss",
  html: "html",
  go: "go",
  rs: "rust",
  java: "java",
  kt: "kotlin",
  rb: "ruby",
  php: "php",
  swift: "swift",
  c: "c",
  cpp: "cpp",
  h: "c",
  hpp: "cpp",
  dockerfile: "dockerfile",
};

function parseFileTarget(raw: string): { path: string; line: number | null } {
  const cleaned = raw.trim().replace(/^['"`]|['"`]$/g, "");
  const colonMatch = cleaned.match(/^(.*?):(\d+)(?:-\d+)?$/);
  if (colonMatch) return { path: colonMatch[1], line: Number(colonMatch[2]) };
  const hashMatch = cleaned.match(/^(.*?)#L(\d+)(?:-L?\d+)?$/i);
  if (hashMatch) return { path: hashMatch[1], line: Number(hashMatch[2]) };
  return { path: cleaned, line: null };
}

function HighlightedSourceCode({
  fileName,
  content,
  highlightLine,
}: {
  fileName: string;
  content: string;
  highlightLine?: number | null;
}) {
  const [tokens, setTokens] = useState<Array<Array<{ content: string; color?: string }>> | null>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const ext = (fileName.split(".").pop() || "").toLowerCase();
  const base = (fileName.split("/").pop() || "").toLowerCase();
  const lang: BundledLanguage | null =
    base === "dockerfile" ? "dockerfile" : EXT_TO_LANG[ext] ?? null;

  useEffect(() => {
    let active = true;
    setTokens(null);
    if (!content || !lang || !shikiCodePlugin.supportsLanguage(lang)) return;
    const res = shikiCodePlugin.highlight(
      { code: content, language: lang, themes: ["github-light", "github-light"] },
      (asyncResult) => {
        if (active && asyncResult?.tokens) setTokens(asyncResult.tokens);
      }
    );
    if (res?.tokens) setTokens(res.tokens);
    return () => {
      active = false;
    };
  }, [content, lang]);

  useEffect(() => {
    if (highlightLine && highlightRef.current) {
      highlightRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlightLine, content]);

  const lines = content.split(/\r?\n/);

  return (
    <pre className="font-mono text-[12px] leading-[1.65] text-[var(--text-primary)]">
      <code>
        {lines.map((line, idx) => {
          const lineNum = idx + 1;
          const isHighlighted = highlightLine === lineNum;
          const lineTokens = tokens?.[idx];
          return (
            <div
              key={idx}
              ref={isHighlighted ? highlightRef : undefined}
              className={cn(
                "flex min-w-max px-2 transition-colors",
                isHighlighted
                  ? "bg-[var(--accent-subtle)]"
                  : "hover:bg-[var(--bg-subtle)]/70"
              )}
            >
              <span
                className={cn(
                  "mr-4 inline-block w-10 shrink-0 select-none text-right text-[11px] tabular-nums",
                  isHighlighted
                    ? "font-semibold text-[var(--accent)]"
                    : "text-[var(--text-tertiary)]"
                )}
              >
                {lineNum}
              </span>
              <span className="flex-1 whitespace-pre">
                {lineTokens
                  ? lineTokens.map((tok, tIdx) => (
                      <span key={tIdx} style={tok.color ? { color: tok.color } : undefined}>
                        {tok.content}
                      </span>
                    ))
                  : line || " "}
              </span>
            </div>
          );
        })}
      </code>
    </pre>
  );
}

/** Deduplicate and normalize citation objects for clean rendering. */
function normalizeSources(rawSources: ChatMessage["sources"] | undefined): NormalizedSource[] {
  if (!rawSources || rawSources.length === 0) return [];
  const seen = new Set<string>();
  const out: NormalizedSource[] = [];
  for (const src of rawSources as Array<string | (NormalizedSource & { path?: string; file?: string })>) {
    const filePath =
      typeof src === "string"
        ? src.trim()
        : (src.file_path || src.path || src.file || "").trim();
    if (!filePath || seen.has(filePath)) continue;
    seen.add(filePath);
    if (typeof src === "string") {
      out.push({ file_path: filePath });
    } else {
      out.push({
        file_path: filePath,
        start_line: src.start_line,
        end_line: src.end_line,
        node_type: src.node_type,
      });
    }
  }
  return out;
}

function splitPath(filePath: string): { name: string; dir: string } {
  const clean = filePath.replace(/\\/g, "/");
  const idx = clean.lastIndexOf("/");
  if (idx === -1) return { name: clean, dir: "" };
  return { name: clean.slice(idx + 1), dir: clean.slice(0, idx) };
}

const COMMIT_NODE_TYPES = new Set(["added", "modified", "deleted", "changed"]);

function isCommitSourcesList(sources: NormalizedSource[]): boolean {
  return (
    sources.length > 0 &&
    sources.every((s) => Boolean(s.node_type && COMMIT_NODE_TYPES.has(s.node_type)))
  );
}

/** Box-free, minimal expandable/collapsible Sources or Changed Files section. */
function SourcesAccordion({
  sources,
  onOpenFile,
}: {
  sources: NormalizedSource[];
  onOpenFile: (filePath: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const isCommitList = useMemo(() => isCommitSourcesList(sources), [sources]);

  const statusCounts = useMemo(() => {
    const counts = { added: 0, modified: 0, deleted: 0 };
    for (const s of sources) {
      if (s.node_type === "added") counts.added += 1;
      else if (s.node_type === "modified") counts.modified += 1;
      else if (s.node_type === "deleted") counts.deleted += 1;
    }
    return counts;
  }, [sources]);

  const previewText = useMemo(() => {
    if (isCommitList && (statusCounts.added || statusCounts.modified || statusCounts.deleted)) {
      const parts: string[] = [];
      if (statusCounts.added) parts.push(`${statusCounts.added} added`);
      if (statusCounts.modified) parts.push(`${statusCounts.modified} modified`);
      if (statusCounts.deleted) parts.push(`${statusCounts.deleted} deleted`);
      return parts.join(" · ");
    }
    const previewNames = sources.slice(0, 3).map((s) => splitPath(s.file_path).name);
    const extraCount = Math.max(0, sources.length - previewNames.length);
    return `${previewNames.join(", ")}${extraCount > 0 ? ` +${extraCount}` : ""}`;
  }, [isCommitList, sources, statusCounts]);

  const handleCopyPaths = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(sources.map((s) => s.file_path).join("\n"));
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mt-1">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="group/stoggle inline-flex min-w-0 cursor-pointer items-center gap-2 py-1 text-left text-[12.5px] font-medium text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:text-[var(--text-primary)]"
        >
          <span className="text-[var(--text-secondary)] group-hover/stoggle:text-[var(--text-primary)]">
            {isCommitList ? "Changed files" : "Sources"}
          </span>
          <span className="font-mono text-[11.5px] text-[var(--text-tertiary)] tabular-nums">
            {sources.length}
          </span>
          {!open && (
            <span className="hidden truncate font-mono text-[11px] font-normal text-[var(--text-tertiary)]/80 sm:inline">
              {previewText}
            </span>
          )}
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 text-[var(--text-tertiary)] transition-transform duration-200 ease-[var(--ease-out)]",
              open && "rotate-90"
            )}
            aria-hidden="true"
          />
        </button>

        {open && (
          <button
            type="button"
            onClick={handleCopyPaths}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[var(--radius-xs)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            {copiedAll ? (
              <>
                <Check className="size-3 text-[var(--status-success)]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="size-3" aria-hidden="true" />
                Copy paths
              </>
            )}
          </button>
        )}
      </div>

      <div className="gd-accordion" data-open={open ? "true" : "false"}>
        <div className="gd-accordion-inner">
          <ul className="mt-1 ml-0.5 divide-y divide-[var(--border-subtle)]/70 border-l border-[var(--border-subtle)] pl-3">
            {sources.map((src) => {
              const { name, dir } = splitPath(src.file_path);
              const lineLabel =
                src.start_line != null
                  ? src.end_line && src.end_line !== src.start_line
                    ? `L${src.start_line}–${src.end_line}`
                    : `L${src.start_line}`
                  : null;
              const target = src.start_line ? `${src.file_path}:${src.start_line}` : src.file_path;
              const status = isCommitList ? src.node_type : undefined;
              const isDeleted = status === "deleted";
              const statusBadgeClass =
                status === "added"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : status === "modified"
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : status === "deleted"
                      ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : "bg-[var(--bg-subtle)] text-[var(--text-tertiary)]";

              const rowContent = (
                <>
                  <div className="flex min-w-0 items-center gap-2">
                    <FileCode2
                      className={cn(
                        "size-3.5 shrink-0 text-[var(--text-tertiary)] transition-colors",
                        !isDeleted && "group-hover/src:text-[var(--accent)]"
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cn(
                        "truncate text-[12.5px] font-medium",
                        isDeleted
                          ? "text-[var(--text-tertiary)] line-through"
                          : "text-[var(--text-primary)] group-hover/src:text-[var(--accent)]"
                      )}
                    >
                      {name}
                    </span>
                    {status && (
                      <span
                        className={cn(
                          "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium capitalize leading-none",
                          statusBadgeClass
                        )}
                      >
                        {status}
                      </span>
                    )}
                    {lineLabel && (
                      <span className="shrink-0 font-mono text-[10.5px] text-[var(--accent)] tabular-nums">
                        {lineLabel}
                      </span>
                    )}
                    {dir && (
                      <span className="hidden truncate font-mono text-[11px] text-[var(--text-tertiary)] sm:inline">
                        {dir}
                      </span>
                    )}
                  </div>
                  {isDeleted ? (
                    <span className="shrink-0 text-[10.5px] text-[var(--text-tertiary)]">
                      Removed
                    </span>
                  ) : (
                    <ArrowUpRight
                      className="size-3.5 shrink-0 text-[var(--text-tertiary)] opacity-0 transition-[transform,color,opacity] duration-[var(--dur-micro)] group-hover/src:translate-x-0.5 group-hover/src:-translate-y-0.5 group-hover/src:text-[var(--accent)] group-hover/src:opacity-100"
                      aria-hidden="true"
                    />
                  )}
                </>
              );

              return (
                <li key={`${src.file_path}:${status || "src"}`}>
                  {isDeleted ? (
                    <div className="flex w-full items-center justify-between gap-3 py-1.5 text-left">
                      {rowContent}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenFile(target)}
                      className="group/src flex w-full cursor-pointer items-center justify-between gap-3 py-1.5 text-left transition-colors duration-[var(--dur-micro)] hover:text-[var(--accent)]"
                    >
                      {rowContent}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

/**
 * Calm, box-free real-time thinking block.
 * Auto-expands while streaming prior to answer text, then collapses smoothly
 * into a quiet single line ("Thought for Xs · N steps").
 */
function LiveThinkingBlock({
  traceSteps,
  legacyThoughts,
  isStreaming,
  isInlineThinking,
  hasDisplayContent,
  onOpenFile,
}: {
  traceSteps: TraceStep[];
  legacyThoughts: string[];
  isStreaming: boolean;
  isInlineThinking: boolean;
  hasDisplayContent: boolean;
  onOpenFile: (filePath: string) => void;
}) {
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const startMsRef = useRef<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const hasActiveStep =
    isInlineThinking || traceSteps.some((s) => s.status === "active");
  const isActivelyThinking = (isStreaming && !hasDisplayContent) || hasActiveStep;

  useEffect(() => {
    if (!isActivelyThinking) return;
    if (startMsRef.current === null) {
      startMsRef.current = Date.now();
    }
    const id = window.setInterval(() => {
      if (startMsRef.current !== null) {
        setElapsedMs(Date.now() - startMsRef.current);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [isActivelyThinking]);

  const totalStepCount =
    traceSteps.length > 0 ? traceSteps.length : legacyThoughts.length;
  const recordedMs = traceSteps.reduce(
    (acc, s) => acc + (typeof s.duration_ms === "number" ? s.duration_ms : 0),
    0
  );
  const displayMs = recordedMs > 0 && !isActivelyThinking ? recordedMs : elapsedMs;

  const controlledOpen =
    userOpen !== null ? userOpen : isActivelyThinking && !hasDisplayContent;
  const activeTitle =
    traceSteps.find((s) => s.status === "active")?.title ||
    (isInlineThinking ? "Thinking" : "Analyzing repository");

  const label = isActivelyThinking
    ? `${activeTitle}${elapsedMs >= 200 ? ` · ${(elapsedMs / 1000).toFixed(1)}s` : "…"}`
    : `Thought${displayMs >= 100 ? ` for ${(displayMs / 1000).toFixed(1)}s` : ""} · ${totalStepCount} ${totalStepCount === 1 ? "step" : "steps"}`;

  if (totalStepCount === 0 && !isActivelyThinking) return null;

  return (
    <ChainOfThought
      open={controlledOpen}
      onOpenChange={(next) => setUserOpen(next)}
    >
      <ChainOfThoughtHeader active={isActivelyThinking}>
        {label}
      </ChainOfThoughtHeader>
      <ChainOfThoughtContent>
        {traceSteps.length > 0
          ? traceSteps.map((step) => (
              <ChainOfThoughtStep
                key={step.id}
                label={step.title}
                description={step.summary}
                status={
                  !isStreaming && step.status === "active"
                    ? "complete"
                    : step.status || "complete"
                }
                durationMs={step.duration_ms}
                details={step.details}
                substeps={step.substeps}
                onOpenFile={onOpenFile}
              />
            ))
          : legacyThoughts.length > 0
            ? legacyThoughts.map((step, idx) => (
                <ChainOfThoughtStep
                  key={`${idx}-${step.slice(0, 12)}`}
                  label={step}
                  status={
                    isActivelyThinking && idx === legacyThoughts.length - 1
                      ? "active"
                      : "complete"
                  }
                  onOpenFile={onOpenFile}
                />
              ))
            : (
              <ChainOfThoughtStep
                label="Loading repository context"
                status="active"
                onOpenFile={onOpenFile}
              />
            )}
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function RepoChatView({
  repoId,
  repoName,
  messages,
  historyLoading,
  sending,
  onSend,
  onStop,
  onNewChat,
  onFeedback,
  onOpenFile,
  feedbackState,
  fileViewerOpen,
  onFileViewerOpenChange,
  fileName,
  fileContent,
  fileLoading,
}: RepoChatViewProps) {
  const prefersReduced = useReducedMotion();
  const [copiedIds, setCopiedIds] = useState<Set<string>>(new Set());
  const [showJumpBottom, setShowJumpBottom] = useState(false);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  const lastMsg = messages[messages.length - 1];
  const scrollSignature = `${messages.length}:${lastMsg?.content?.length ?? 0}:${lastMsg?.trace?.length ?? 0}`;

  useEffect(() => {
    if (!nearBottomRef.current) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    const id = window.requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => window.cancelAnimationFrame(id);
  }, [scrollSignature]);

  const handleOpenFileTarget = (rawTarget: string) => {
    const { path, line } = parseFileTarget(rawTarget);
    setHighlightLine(line);
    onOpenFile(path);
  };

  const scrollToBottom = () => {
    nearBottomRef.current = true;
    setShowJumpBottom(false);
    endRef.current?.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
  };

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIds((prev) => new Set(prev).add(id));
      window.setTimeout(() => {
        setCopiedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, 1800);
    } catch {
      // ignore
    }
  };

  const handleExportMarkdown = () => {
    if (messages.length === 0) return;
    const md = messages
      .map((m) => {
        const clean =
          m.role === "assistant"
            ? parseThinkBlocks(m.content || "").content
            : m.content;
        const heading = m.role === "user" ? "## You" : "## GitDecode";
        const srcs = normalizeSources(m.sources);
        const srcHeading = isCommitSourcesList(srcs) ? "Changed files" : "Sources";
        const srcBlock =
          srcs.length > 0
            ? `\n\n**${srcHeading}:**\n${srcs
                .map((s) =>
                  isCommitSourcesList(srcs) && s.node_type
                    ? `- \`${s.file_path}\` (${s.node_type})`
                    : `- \`${s.file_path}\``
                )
                .join("\n")}`
            : "";
        return `${heading}\n\n${clean}${srcBlock}`;
      })
      .join("\n\n---\n\n");

    const blob = new Blob([`# ${repoName} — Conversation\n\n${md}`], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${repoName.replace(/[^\w.-]+/g, "_")}_chat.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="relative flex h-full flex-col bg-[var(--bg-surface)]">
      {/* Minimal Box-Free Toolbar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)]/70 bg-[var(--bg-surface)]/95 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="truncate text-[13px] font-medium text-[var(--text-secondary)]"
            translate="no"
          >
            {repoName}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleExportMarkdown}
              title="Export conversation as Markdown"
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-[12px] font-medium text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.97]"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}
          {onNewChat && (
            <button
              type="button"
              onClick={onNewChat}
              title="Start a new chat"
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.97]"
            >
              <SquarePen className="size-3.5" aria-hidden="true" />
              <span>New chat</span>
            </button>
          )}
        </div>
      </div>

      {/* Message Scroll Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
        onScroll={(e) => {
          const el = e.currentTarget;
          const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
          nearBottomRef.current = dist <= 160;
          setShowJumpBottom(dist > 280);
        }}
      >
        <div className="mx-auto flex w-full max-w-[700px] flex-col gap-8">
          {historyLoading ? (
            <div className="flex flex-col gap-6 py-8">
              <Skeleton className="ml-auto h-10 w-[44%] rounded-[18px]" />
              <div className="flex items-start gap-3">
                <Skeleton className="size-5 shrink-0 rounded-[4px]" />
                <div className="flex flex-1 flex-col gap-2.5">
                  <Skeleton className="h-4 w-[80%]" />
                  <Skeleton className="h-4 w-[66%]" />
                  <Skeleton className="h-20 w-full rounded-[6px]" />
                </div>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="flex flex-col items-start py-14 sm:py-20"
            >
              <BrandMark size={28} showWordmark={false} />
              <h2 className="mt-5 text-[28px] leading-[1.2] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
                Explore{" "}
                <span className="text-[var(--accent)]" translate="no">
                  {repoName}
                </span>
              </h2>
              <p className="mt-2 max-w-[460px] text-[15px] leading-relaxed text-[var(--text-tertiary)]">
                Ask about architecture, data flow, or what breaks when you change
                a file. Every answer links back to source files.
              </p>

              {/* Clean hairline starter suggestions (no heavy card boxes) */}
              <div className="mt-9 w-full divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
                {STARTER_PROMPTS.map(({ label, prompt }) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSend(prompt)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-canvas)]/70"
                  >
                    <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
                      <span className="w-28 shrink-0 text-[12px] font-medium text-[var(--text-tertiary)]">
                        {label}
                      </span>
                      <span className="text-[14px] text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                        {prompt}
                      </span>
                    </div>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-[var(--text-tertiary)] opacity-50 transition-[transform,color,opacity] duration-[var(--dur-micro)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)] group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            messages.map((msg, msgIdx) => {
              const isUser = msg.role === "user";
              const copied = copiedIds.has(msg.message_id);
              const fb = feedbackState[msg.message_id];
              const isLastMessage = msgIdx === messages.length - 1;
              const isStreamingMsg = sending && isLastMessage && !isUser;
              const isTempMsg =
                msg.message_id.startsWith("temp-") ||
                msg.message_id.startsWith("err-");
              const timeLabel = formatMessageTime(msg.created_at);

              if (isUser) {
                return (
                  <motion.div
                    key={msg.message_id}
                    initial={
                      isTempMsg && !prefersReduced
                        ? { opacity: 0, y: 10, scale: 0.985 }
                        : false
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                    className="group flex flex-col items-end gap-1"
                  >
                    <div className="max-w-[82%] rounded-[18px] bg-[var(--bg-subtle)] px-4 py-2.5 text-[14.5px] leading-[1.6] text-[var(--text-primary)] whitespace-pre-wrap break-words sm:max-w-[74%]">
                      {msg.content}
                    </div>
                    <div className="flex items-center gap-1.5 pr-1 opacity-0 transition-opacity duration-[var(--dur-micro)] group-hover:opacity-100 focus-within:opacity-100">
                      {timeLabel && (
                        <span className="font-mono text-[10px] text-[var(--text-tertiary)] tabular-nums">
                          {timeLabel}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.message_id, msg.content)}
                        aria-label="Copy prompt"
                        className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.92]"
                      >
                        {copied ? (
                          <Check className="size-3 text-[var(--status-success)]" aria-hidden="true" />
                        ) : (
                          <Copy className="size-3" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </motion.div>
                );
              }

              const parsed = parseThinkBlocks(msg.content || "");
              const displayContent = parsed.content;
              const traceSteps = msg.trace || [];
              const normalizedSources = normalizeSources(msg.sources);
              const sourceFilePaths = normalizedSources.map((s) => s.file_path);

              const inlineSteps = parsed.thoughts.flatMap((block) => {
                const lines = block
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .filter(Boolean);
                if (lines.length > 1) {
                  return lines.map((l) => l.replace(/^[-*]\s+/, ""));
                }
                if (block.startsWith("- ")) {
                  return block
                    .split(/\s+-\s+/)
                    .map((s) => s.replace(/^-\s+/, "").trim())
                    .filter(Boolean);
                }
                return [block];
              });
              const legacyThoughts = [...(msg.thinking || []), ...inlineSteps];

              return (
                <article
                  key={msg.message_id}
                  className="group flex items-start gap-3 sm:gap-3.5"
                >
                  <div className="mt-1 shrink-0">
                    <BrandMark size={18} showWordmark={false} />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <LiveThinkingBlock
                      traceSteps={traceSteps}
                      legacyThoughts={legacyThoughts}
                      isStreaming={isStreamingMsg}
                      isInlineThinking={parsed.isThinking}
                      hasDisplayContent={Boolean(displayContent)}
                      onOpenFile={handleOpenFileTarget}
                    />

                    {displayContent ? (
                      <ChatMarkdown
                        content={displayContent}
                        sourceFiles={sourceFilePaths}
                        onOpenFile={handleOpenFileTarget}
                        isStreaming={isStreamingMsg}
                      />
                    ) : !isStreamingMsg ? (
                      <p className="text-[13.5px] text-[var(--text-tertiary)]">
                        No response generated.
                      </p>
                    ) : null}

                    {/* Only reveal Sources + actions once streaming finishes (matches Claude/ChatGPT/Gemini — zero layout jump!) */}
                    {displayContent && !isStreamingMsg && (
                      <div className="gd-footer-reveal flex flex-col gap-2">
                        {normalizedSources.length > 0 && (
                          <SourcesAccordion
                            sources={normalizedSources}
                            onOpenFile={handleOpenFileTarget}
                          />
                        )}

                        <div className="flex flex-wrap items-center gap-0.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.message_id, displayContent)}
                            aria-label="Copy response"
                            title="Copy response"
                            className="gd-chat-action inline-flex h-7 cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[12px] text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.92]"
                          >
                            {copied ? (
                              <>
                                <Check className="size-3.5 text-[var(--status-success)]" aria-hidden="true" />
                                <span className="text-[var(--status-success)]">Copied</span>
                              </>
                            ) : (
                              <Copy className="size-3.5" aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isTempMsg}
                            onClick={() => onFeedback(msg.message_id, "up")}
                            aria-label="Helpful response"
                            title="Good response"
                            aria-pressed={fb === "up"}
                            className={cn(
                              "gd-chat-action inline-flex size-7 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-subtle)] active:scale-[0.92] disabled:cursor-not-allowed disabled:opacity-35",
                              fb === "up"
                                ? "text-[var(--status-success)]"
                                : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                            )}
                          >
                            <ThumbsUp
                              className={cn("size-3.5", fb === "up" && "fill-current")}
                              aria-hidden="true"
                            />
                          </button>

                          <button
                            type="button"
                            disabled={isTempMsg}
                            onClick={() => onFeedback(msg.message_id, "down")}
                            aria-label="Unhelpful response"
                            title="Poor response"
                            aria-pressed={fb === "down"}
                            className={cn(
                              "gd-chat-action inline-flex size-7 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-subtle)] active:scale-[0.92] disabled:cursor-not-allowed disabled:opacity-35",
                              fb === "down"
                                ? "text-[var(--status-danger)]"
                                : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                            )}
                          >
                            <ThumbsDown
                              className={cn("size-3.5", fb === "down" && "fill-current")}
                              aria-hidden="true"
                            />
                          </button>

                          {timeLabel && (
                            <span className="ml-auto font-mono text-[10.5px] text-[var(--text-tertiary)] tabular-nums opacity-70">
                              {timeLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* Floating Jump-to-bottom button */}
      <AnimatePresence>
        {showJumpBottom && (
          <motion.button
            key="jump-bottom"
            type="button"
            onClick={scrollToBottom}
            aria-label="Jump to latest message"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="absolute bottom-[126px] left-1/2 z-20 inline-flex h-8 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full bg-[#062314] px-3 text-[12px] font-medium text-white shadow-[var(--shadow-md)] transition-colors duration-[var(--dur-micro)] hover:bg-[#0D3822] active:scale-[0.95]"
          >
            <ArrowDown className="size-3.5" aria-hidden="true" />
            Latest
          </motion.button>
        )}
      </AnimatePresence>

      {/* Composer Footer */}
      <div className="shrink-0 bg-gradient-to-t from-[var(--bg-surface)] via-[var(--bg-surface)] to-transparent px-4 pt-2 pb-4 sm:px-8">
        <div className="mx-auto w-full max-w-[700px]">
          <ChatInput
            repoId={repoId}
            onSend={onSend}
            onStop={onStop}
            disabled={sending}
          />
        </div>
      </div>

      {/* Source File Drawer */}
      <Sheet open={fileViewerOpen} onOpenChange={onFileViewerOpenChange}>
        <SheetContent side="right" className="w-[min(640px,95vw)] p-0">
          <SheetHeader className="flex flex-row items-center justify-between gap-2 border-b border-[var(--border-subtle)] pr-12">
            <div className="flex min-w-0 items-center gap-2">
              <SheetTitle className="truncate font-mono text-[13px]">
                {fileName || "Source file"}
              </SheetTitle>
              {highlightLine && (
                <span className="shrink-0 rounded-[2px] bg-[var(--accent-subtle)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--accent)] tabular-nums">
                  L{highlightLine}
                </span>
              )}
            </div>
            {fileContent && (
              <button
                type="button"
                onClick={() => handleCopy("file-drawer", fileContent)}
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] px-2 text-[11.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.96]"
              >
                {copiedIds.has("file-drawer") ? (
                  <>
                    <Check className="size-3 text-[var(--status-success)]" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-3" aria-hidden="true" />
                    Copy file
                  </>
                )}
              </button>
            )}
          </SheetHeader>
          <div className="flex-1 overflow-auto bg-[#FFFFFF] py-3">
            {fileLoading ? (
              <div className="flex flex-col gap-2 px-4">
                <Skeleton className="h-4 w-[70%]" />
                <Skeleton className="h-4 w-[90%]" />
                <Skeleton className="h-4 w-[65%]" />
                <Skeleton className="h-4 w-[82%]" />
              </div>
            ) : fileContent ? (
              <HighlightedSourceCode
                fileName={fileName}
                content={fileContent}
                highlightLine={highlightLine}
              />
            ) : (
              <p className="px-4 text-[13px] text-[var(--text-tertiary)]">
                Unable to load source file content.
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
