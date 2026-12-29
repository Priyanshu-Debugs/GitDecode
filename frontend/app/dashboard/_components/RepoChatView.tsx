"use client";

import { useState, useRef, useEffect } from "react";
import {
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  FileCode2,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import type { ChatMessage } from "@/app/lib/api";
import { ChatMarkdown } from "@/components/ui/ChatMarkdown";
import {
  ChainOfThought,
  ChainOfThoughtHeader,
  ChainOfThoughtContent,
  ChainOfThoughtStep,
} from "@/components/ai-elements/chain-of-thought";
import ChatInput from "@/app/components/ChatInput";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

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
  onDeleteMessage: (msgId: string) => void;
  onOpenFile: (filePath: string) => void;
  feedbackState: Record<string, string>;
  fileViewerOpen: boolean;
  onFileViewerOpenChange: (open: boolean) => void;
  fileName: string;
  fileContent: string | null;
  fileLoading: boolean;
}

export function RepoChatView({
  repoId,
  repoName,
  messages,
  historyLoading,
  sending,
  onSend,
  onFeedback,
  onDeleteMessage,
  onOpenFile,
  feedbackState,
  fileViewerOpen,
  onFileViewerOpenChange,
  fileName,
  fileContent,
  fileLoading,
}: RepoChatViewProps) {
  const [copiedIds, setCopiedIds] = useState<Set<string>>(new Set());
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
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
            <div className="flex flex-col items-center py-14 text-center">
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Ask anything about{" "}
                <span className="font-mono text-[20px]" translate="no">
                  {repoName}
                </span>
              </h2>
              <p className="mt-2 max-w-[460px] text-[14px] leading-relaxed text-[var(--text-secondary)]">
                Responses traverse the indexed AST dependency graph and cite
                exact source files.
              </p>
              <div className="mt-8 grid w-full max-w-[600px] gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSend(prompt)}
                    className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-left text-[13px] font-medium leading-snug text-[var(--text-primary)] transition-[border-color,background-color] duration-[var(--dur-micro)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-subtle)]/60"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              const copied = copiedIds.has(msg.message_id);
              const fb = feedbackState[msg.message_id];

              if (isUser) {
                return (
                  <div key={msg.message_id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-[var(--radius-md)] bg-[var(--bg-subtle)] px-4 py-2.5 text-[14px] leading-[1.6] text-[var(--text-primary)]">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              return (
                <article
                  key={msg.message_id}
                  className="group flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-6 last:border-b-0"
                >
                  {msg.thinking && msg.thinking.length > 0 && (
                    <ChainOfThought defaultOpen={false}>
                      <ChainOfThoughtHeader className="text-[12px] text-[var(--text-tertiary)]">
                        Reasoning trace ({msg.thinking.length} steps)
                      </ChainOfThoughtHeader>
                      <ChainOfThoughtContent>
                        {msg.thinking.map((step, idx) => (
                          <ChainOfThoughtStep
                            key={`${idx}-${step.slice(0, 12)}`}
                            label={step}
                            status="complete"
                          />
                        ))}
                      </ChainOfThoughtContent>
                    </ChainOfThought>
                  )}

                  {msg.content ? (
                    <ChatMarkdown content={msg.content} />
                  ) : (
                    <div className="inline-flex items-center gap-2 text-[13px] text-[var(--text-tertiary)]">
                      <Loader2 className="size-3.5 animate-spin text-[var(--accent)]" aria-hidden="true" />
                      Traversing AST graph…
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
                  {msg.content && (
                    <div className="flex items-center gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.message_id, msg.content)}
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
                        className={`inline-flex size-7 items-center justify-center rounded-[var(--radius-xs)] transition-colors hover:bg-[var(--bg-subtle)] ${
                          fb === "up"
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
                        className={`inline-flex size-7 items-center justify-center rounded-[var(--radius-xs)] transition-colors hover:bg-[var(--bg-subtle)] ${
                          fb === "down"
                            ? "text-[var(--status-danger)]"
                            : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <ThumbsDown className="size-3.5" aria-hidden="true" />
                      </button>
                      {!msg.message_id.startsWith("temp-") && !msg.message_id.startsWith("err-") && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(msg.message_id)}
                          aria-label="Delete message"
                          className="ml-auto inline-flex size-7 items-center justify-center rounded-[var(--radius-xs)] text-[var(--text-tertiary)] opacity-0 transition-opacity hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] focus-visible:opacity-100 group-hover:opacity-100"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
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
        <SheetContent side="right" className="w-[min(560px,94vw)] p-0">
          <SheetHeader>
            <SheetTitle className="truncate font-mono text-[13px]">
              {fileName || "Source file"}
            </SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-auto bg-[#F8F9FA] p-4">
            {fileLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-[70%]" />
                <Skeleton className="h-4 w-[90%]" />
                <Skeleton className="h-4 w-[65%]" />
                <Skeleton className="h-4 w-[82%]" />
              </div>
            ) : (
              <pre className="font-mono text-[12px] leading-[1.65] text-[var(--text-primary)]">
                <code>{fileContent || "Unable to load source file content."}</code>
              </pre>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Confirm Delete Message */}
      <AlertDialog
        open={Boolean(pendingDeleteId)}
        onOpenChange={(o) => {
          if (!o) setPendingDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the response from the current conversation history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose variant="outline">Cancel</AlertDialogClose>
            <Button
              variant="destructive-solid"
              onClick={() => {
                if (pendingDeleteId) onDeleteMessage(pendingDeleteId);
                setPendingDeleteId(null);
              }}
            >
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
