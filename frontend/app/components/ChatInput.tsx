"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ArrowUp, AlertCircle, KeyRound, Square } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import ModelSelector from "./ModelSelector";
import { getRateLimitStatus } from "@/app/lib/api";
import { useSubscription } from "@/app/lib/useSubscription";
import { useLocalKeys } from "@/app/lib/useLocalKeys";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  repoId?: string;
  onSend: (value: string) => void;
  onStop?: () => void;
  disabled: boolean;
  initialValue?: string;
  onLimitReached?: () => void;
}

export default function ChatInput({
  repoId,
  onSend,
  onStop,
  disabled,
  initialValue = "",
  onLimitReached,
}: ChatInputProps) {
  const { isPro } = useSubscription();
  const [value, setValue] = useState(initialValue);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [rateLimit, setRateLimit] = useState<{
    remaining_daily: number;
    remaining_monthly: number;
    is_developer: boolean;
    is_pro?: boolean;
  } | null>(null);
  const { getPreference, getKey } = useLocalKeys();
  const pref = getPreference();
  const hasOwnKey = Boolean(getKey(pref.provider || "google"));
  const isDefaultModel = (!pref.provider || pref.provider === "google") && !hasOwnKey;
  const isPremiumUser =
    isPro || Boolean(rateLimit?.is_pro) || Boolean(rateLimit?.is_developer);

  const fetchRateLimit = async () => {
    if (!repoId || !isDefaultModel) {
      setRateLimit(null);
      return;
    }
    try {
      const res = await getRateLimitStatus(repoId);
      setRateLimit(res);
      if (
        res &&
        res.remaining_daily === 0 &&
        !res.is_developer &&
        !res.is_pro &&
        !isPro &&
        onLimitReached
      ) {
        onLimitReached();
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    fetchRateLimit();
  }, [repoId, isDefaultModel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!disabled) {
      const t = window.setTimeout(fetchRateLimit, 500);
      return () => window.clearTimeout(t);
    }
  }, [disabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-grow textarea height smoothly up to 160px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const isLimitReached = Boolean(
    !isPremiumUser && rateLimit && rateLimit.remaining_daily === 0 && isDefaultModel
  );

  const handleSubmit = () => {
    if (!value.trim() || disabled || isLimitReached) return;
    onSend(value.trim());
    setValue("");
  };

  return (
    <div className="w-full">
      {isLimitReached && (
        <div
          role="alert"
          className="mb-3 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 size-4.5 shrink-0 text-[var(--status-danger)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                Daily free message limit reached (0/3)
              </h3>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                Add your own LLM provider key in Settings or upgrade to Developer
                Pro to continue asking questions.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href="/dashboard/settings" />}
                >
                  <KeyRound className="size-3.5" aria-hidden="true" />
                  Configure API key
                </Button>
                <Button size="sm" render={<Link href="/pricing" />}>
                  Upgrade to Pro
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div
        className={cn(
          "rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 shadow-[0_2px_12px_-4px_rgba(6,35,20,0.08)] transition-[border-color,box-shadow] duration-[var(--dur-micro)]",
          !isLimitReached &&
            "focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_rgba(17,141,79,0.10),0_4px_16px_-6px_rgba(6,35,20,0.10)]"
        )}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          disabled={disabled || isLimitReached}
          aria-label="Ask a question about this repository"
          placeholder={
            isLimitReached
              ? "Daily limit reached. Add an API key or upgrade to continue."
              : "Ask anything about this codebase…"
          }
          className="min-h-[42px] max-h-[160px] w-full resize-none bg-transparent px-1.5 py-1 text-[14.5px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none disabled:cursor-not-allowed disabled:text-[var(--text-tertiary)]"
        />

        <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <ModelSelector />
            {rateLimit && !isPremiumUser && isDefaultModel && (
              <Badge
                variant={
                  rateLimit.remaining_daily === 0
                    ? "destructive"
                    : rateLimit.remaining_daily === 1
                      ? "warning"
                      : "secondary"
                }
                className="tabular-nums"
              >
                {rateLimit.remaining_daily}/3 daily
              </Badge>
            )}
            {isPremiumUser && (
              <span className="inline-flex h-5 items-center gap-1 rounded-[2px] bg-[#062314] px-1.5 font-mono text-[10px] font-medium text-white">
                <span className="size-1.5 rounded-full bg-[#4DEA9C]" aria-hidden="true" />
                Pro
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-[10.5px] text-[var(--text-tertiary)] sm:inline">
              {disabled ? "Generating…" : "Enter to send · Shift+Enter new line"}
            </span>
            <AnimatePresence mode="wait" initial={false}>
              {disabled && onStop ? (
                <motion.button
                  key="stop"
                  type="button"
                  onClick={onStop}
                  aria-label="Stop generating"
                  title="Stop generating"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
                  className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#062314] text-white transition-[background-color,transform] duration-[var(--dur-press)] hover:bg-[#0D3822] active:scale-[0.92]"
                >
                  <Square className="size-3 fill-current" aria-hidden="true" />
                </motion.button>
              ) : (
                <motion.button
                  key="send"
                  type="button"
                  onClick={handleSubmit}
                  disabled={disabled || !value.trim() || isLimitReached}
                  aria-label="Send message"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
                  className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[var(--shadow-xs)] transition-[background-color,transform,opacity] duration-[var(--dur-press)] ease-[var(--ease-out)] hover:bg-[var(--accent-hover)] active:scale-[0.92] disabled:cursor-not-allowed disabled:bg-[var(--bg-hover)] disabled:text-[var(--text-disabled)] disabled:shadow-none"
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
