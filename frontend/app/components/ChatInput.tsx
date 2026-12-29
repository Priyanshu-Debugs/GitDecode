"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ArrowUp, AlertCircle, KeyRound } from "lucide-react";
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
  disabled: boolean;
  initialValue?: string;
  onLimitReached?: () => void;
}

export default function ChatInput({
  repoId,
  onSend,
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
          "rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5 shadow-[var(--shadow-sm)] transition-[border-color,box-shadow] duration-[var(--dur-micro)]",
          !isLimitReached &&
            "focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_3px_rgba(15,122,77,0.10)]"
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
          className="min-h-[44px] max-h-[160px] w-full resize-none bg-transparent px-2 py-1.5 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none disabled:cursor-not-allowed disabled:text-[var(--text-tertiary)]"
        />

        <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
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
              <Badge variant="default">Pro</Badge>
            )}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={disabled || !value.trim() || isLimitReached}
            aria-label="Send message"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[var(--shadow-xs)] transition-[background-color,transform,opacity] duration-[var(--dur-micro)] ease-[var(--ease-out)] hover:bg-[var(--accent-hover)] active:scale-[0.94] disabled:cursor-not-allowed disabled:bg-[var(--bg-hover)] disabled:text-[var(--text-disabled)] disabled:shadow-none"
          >
            <ArrowUp className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
