"use client";

import { useState, useRef, useEffect } from "react";
import {
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  FileCode2,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import type { ChatMessage } from "@/app/lib/api";
import { ChatMarkdown, parseThinkBlocks } from "@/components/ui/ChatMarkdown";
import { code as shikiCodePlugin } from "@streamdown/code";
import type { BundledLanguage } from "shiki";
import {
  ChainOfThought,
  ChainOfThoughtHeader,
  ChainOfThoughtContent,
  ChainOfThoughtStep,
} from "@/components/ai-elements/chain-of-thought";
import ChatInput from "@/app/components/ChatInput";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CornerBrackets } from "@/app/components/blueprint/BlueprintPrimitives";

const STARTER_PROMPTS = [
  "Summarize the high-level architecture of this repository",
  "Where is authentication and authorization handled?",
  "What are the main entry points and API routes?",
  "Which modules have the highest downstream blast radius?",
];

interface RepoChatViewProps {
  repoId: string;
  repoName: string;
  messages: ChatMessage[];
  historyLoading: boolean;
  sending: boolean;
  onSend: (query: string) => void;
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

function HighlightedSourceCode({ fileName, content }: { fileName: string; content: string }) {
  const [tokens, setTokens] = useState<Array<Array<{ content: string; color?: string }>> | null>(null);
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

  const lines = content.split(/\r?\n/);

  return (
    <pre className="font-mono text-[12px] leading-[1.65] text-[var(--text-primary)]">
      <code>
        {lines.map((line, idx) => {
          const lineTokens = tokens?.[idx];
          return (
            <div key={idx} className="flex min-w-max hover:bg-[var(--bg-subtle)]/70">
              <span className="mr-4 inline-block w-10 shrink-0 select-none text-right text-[11px] text-[var(--text-tertiary)] tabular-nums">
                {idx + 1}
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

export function RepoChatView({
  repoId,
  repoName,
  messages,
  historyLoading,
  sending,
  onSend,
  onFeedback,
  onOpenFile,
  feedbackState,
  fileViewerOpen,
  onFileViewerOpenChange,
  fileName,
  fileContent,
  fileLoading,
}: RepoChatViewProps) {
  const [copiedIds, setCopiedIds] = useState<Set<string>>(new Set());
  const endRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  useEffect(() => {
    if (nearBottomRef.current) {
      endRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [messages]);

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

  return (
    <div className="flex h-full flex-col bg-[var(--bg-surface)]">
      {/* Message Scroll Area */}
      <div
        className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 150;
        }}
      >
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6">
          {historyLoading ? (
            <div className="flex flex-col gap-6 py-4">
              <Skeleton className="ml-auto h-12 w-[45%] rounded-[var(--radius-md)]" />
              <div className="flex flex-col gap-2.5">
                <Skeleton className="h-4 w-[88%]" />
                <Skeleton className="h-4 w-[76%]" />
                <Skeleton className="h-28 w-full rounded-[var(--radius-md)]" />
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="relative flex w-full max-w-[620px] flex-col items-center rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--bg-canvas)] px-6 py-10">
                <CornerBrackets size={10} stroke={1.25} color="#118D4F" />
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                  Ask anything about{" "}
                  <span className="font-mono text-[20px]" translate="no">
                    {repoName}
                  </span>
                </h2>
                <p className="mt-2 max-w-[460px] text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  Responses traverse the indexed AST dependency graph and cite
                  exact source files.
                </p>
              </div>
              <div className="mt-5 grid w-full max-w-[620px] gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSend(prompt)}
                    className="group relative flex items-start justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-left text-[13px] font-medium leading-snug text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition-[border-color,background-color] duration-[var(--dur-micro)] hover:border-[var(--accent)]/55 hover:bg-[var(--accent-subtle)]/40"
                  >
                    <span>{prompt}</span>
                    <ArrowUpRight
                      className="mt-0.5 size-3.5 shrink-0 text-[var(--text-tertiary)] transition-transform duration-[var(--dur-micro)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, msgIdx) => {
              const isUser = msg.role === "user";
              const copied = copiedIds.has(msg.message_id);
              const fb = feedbackState[msg.message_id];
              const isLastMessage = msgIdx === messages.length - 1;
              const isStreamingMsg = sending && isLastMessage && !isUser;

              if (isUser) {
                return (
                  <div key={msg.message_id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[14px] leading-[1.6] text-[var(--text-primary)]">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const parsed = parseThinkBlocks(msg.content || "");
              const displayContent = parsed.content;
              const traceSteps = msg.trace || [];
              const sourceFilePaths = (msg.sources || [])
                .map((src: any) =>
                  typeof src === "string"
                    ? src
                    : src.file_path || src.path || src.file || ""
                )
                .filter(Boolean);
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
              const hasActiveTrace =
                isStreamingMsg ||
                parsed.isThinking ||
                traceSteps.some((s) => s.status === "active");
              const totalStepCount =
                traceSteps.length > 0 ? traceSteps.length : legacyThoughts.length;
              const totalMs = traceSteps.reduce(
                (acc, s) => acc + (typeof s.duration_ms === "number" ? s.duration_ms : 0),
                0
              );

              return (
                <article
                  key={msg.message_id}
                  className="group flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-6 last:border-b-0"
                >
                  {totalStepCount > 0 && (
                    <ChainOfThought defaultOpen={isStreamingMsg && !displayContent}>
                      <ChainOfThoughtHeader>
                        {hasActiveTrace
                          ? `Thinking… (${totalStepCount} ${totalStepCount === 1 ? "step" : "steps"})`
                          : `Reasoning trace (${totalStepCount} ${totalStepCount === 1 ? "step" : "steps"}${totalMs > 0 ? ` · ${(totalMs / 1000).toFixed(1)}s` : ""})`}
                      </ChainOfThoughtHeader>
                      <ChainOfThoughtContent>
                        {traceSteps.length > 0
                          ? traceSteps.map((step) => (
                              <ChainOfThoughtStep
                                key={step.id}
                                label={step.title}
                                description={step.summary}
                                status={step.status || "complete"}
                                durationMs={step.duration_ms}
                                details={step.details}
                                substeps={step.substeps}
                                defaultExpanded={step.status === "active"}
                              />
                            ))
                          : legacyThoughts.map((step, idx) => (
                              <ChainOfThoughtStep
                                key={`${idx}-${step.slice(0, 12)}`}
                                label={step}
                                status={
                                  parsed.isThinking && idx === legacyThoughts.length - 1
                                    ? "active"
                                    : "complete"
                                }
                              />
                            ))}
                      </ChainOfThoughtContent>
                    </ChainOfThought>
                  )}

                  {displayContent ? (
                    <ChatMarkdown
                      content={displayContent}
                      sourceFiles={sourceFilePaths}
                      onOpenFile={onOpenFile}
                      isStreaming={isStreamingMsg}
                    />
                  ) : (
                    <div className="inline-flex items-center gap-2 text-[13px] text-[var(--text-tertiary)]">
                      <Loader2 className="size-3.5 animate-spin text-[var(--accent)]" aria-hidden="true" />
                      {parsed.isThinking ? "Thinking…" : "Analyzing repository context…"}
                    </div>
                  )}

                  {/* Grounded Sources */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.sources.map((src: any, idx: number) => {
                        const filePath =
                          typeof src === "string"
                            ? src
                            : src.file_path || src.path || src.file || "";
                        if (!filePath) return null;
                        return (
                          <button
                            key={`${filePath}-${idx}`}
                            type="button"
                            onClick={() => onOpenFile(filePath)}
                            className="inline-flex items-center gap-1 rounded-[var(--radius-xs)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-subtle)] hover:text-[var(--accent)]"
                          >
                            <FileCode2 className="size-3 shrink-0" aria-hidden="true" />
                            <span className="max-w-[260px] truncate">{filePath}</span>
                            <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Message Actions */}
                  {displayContent && (
                    <div className="flex items-center gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.message_id, displayContent)}
                        aria-label="Copy response"
                        className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-xs)] px-2 text-[12px] text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      >
                        {copied ? (
                          <>
                            <Check className="size-3.5 text-[var(--status-success)]" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="size-3.5" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onFeedback(msg.message_id, "up")}
                        aria-label="Helpful response"
                        aria-pressed={fb === "up"}
                        className={`inline-flex size-7 items-center justify-center rounded-[var(--radius-xs)] transition-colors hover:bg-[var(--bg-subtle)] ${fb === "up"
                          ? "text-[var(--status-success)]"
                          : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                          }`}
                      >
                        <ThumbsUp className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onFeedback(msg.message_id, "down")}
                        aria-label="Unhelpful response"
                        aria-pressed={fb === "down"}
                        className={`inline-flex size-7 items-center justify-center rounded-[var(--radius-xs)] transition-colors hover:bg-[var(--bg-subtle)] ${fb === "down"
                          ? "text-[var(--status-danger)]"
                          : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                          }`}
                      >
                        <ThumbsDown className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* Composer Footer */}
      <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-3 pb-4 sm:px-8">
        <div className="mx-auto w-full max-w-[760px]">
          <ChatInput repoId={repoId} onSend={onSend} disabled={sending} />
        </div>
      </div>

      {/* Source File Drawer */}
      <Sheet open={fileViewerOpen} onOpenChange={onFileViewerOpenChange}>
        <SheetContent side="right" className="w-[min(640px,95vw)] p-0">
          <SheetHeader className="flex flex-row items-center justify-between gap-2 border-b border-[var(--border-subtle)] pr-12">
            <SheetTitle className="truncate font-mono text-[13px]">
              {fileName || "Source file"}
            </SheetTitle>
            {fileContent && (
              <button
                type="button"
                onClick={() => handleCopy("file-drawer", fileContent)}
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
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
          <div className="flex-1 overflow-auto bg-[#FFFFFF] p-4">
            {fileLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-[70%]" />
                <Skeleton className="h-4 w-[90%]" />
                <Skeleton className="h-4 w-[65%]" />
                <Skeleton className="h-4 w-[82%]" />
              </div>
            ) : fileContent ? (
              <HighlightedSourceCode fileName={fileName} content={fileContent} />
            ) : (
              <p className="text-[13px] text-[var(--text-tertiary)]">
                Unable to load source file content.
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
