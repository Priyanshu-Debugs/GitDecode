"use client";

import { useControllableState } from "@radix-ui/react-use-controllable-state";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { BrainIcon, ChevronDownIcon, ChevronRightIcon, DotIcon, Loader2Icon, CheckCircle2Icon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { createContext, memo, useContext, useMemo, useState } from "react";

interface ChainOfThoughtContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

const ChainOfThoughtContext = createContext<ChainOfThoughtContextValue | null>(
  null
);

const useChainOfThought = () => {
  const context = useContext(ChainOfThoughtContext);
  if (!context) {
    throw new Error(
      "ChainOfThought components must be used within ChainOfThought"
    );
  }
  return context;
};

export type ChainOfThoughtProps = ComponentProps<"div"> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const ChainOfThought = memo(
  ({
    className,
    open,
    defaultOpen = false,
    onOpenChange,
    children,
    ...props
  }: ChainOfThoughtProps) => {
    const [isOpen, setIsOpen] = useControllableState({
      defaultProp: defaultOpen,
      onChange: onOpenChange,
      prop: open,
    });

    const chainOfThoughtContext = useMemo(
      () => ({ isOpen, setIsOpen }),
      [isOpen, setIsOpen]
    );

    return (
      <ChainOfThoughtContext.Provider value={chainOfThoughtContext}>
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
          <div className={cn("not-prose w-full space-y-2", className)} {...props}>
            {children}
          </div>
        </Collapsible>
      </ChainOfThoughtContext.Provider>
    );
  }
);

export type ChainOfThoughtHeaderProps = ComponentProps<
  typeof CollapsibleTrigger
>;

export const ChainOfThoughtHeader = memo(
  ({ className, children, ...props }: ChainOfThoughtHeaderProps) => {
    const { isOpen } = useChainOfThought();

    return (
      <CollapsibleTrigger
        className={cn(
          "flex w-full cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-default)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
          className
        )}
        {...props}
      >
        <BrainIcon className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <span className="flex-1 text-left">
          {children ?? "Reasoning trace"}
        </span>
        <ChevronDownIcon
          className={cn(
            "size-3.5 shrink-0 text-[var(--text-tertiary)] transition-transform duration-200",
            isOpen ? "rotate-180" : "rotate-0"
          )}
          aria-hidden="true"
        />
      </CollapsibleTrigger>
    );
  }
);

export interface ChainOfThoughtSubStep {
  title: string;
  summary?: string;
  details?: string[];
}

export type ChainOfThoughtStepProps = ComponentProps<"div"> & {
  icon?: LucideIcon;
  label: ReactNode;
  description?: ReactNode;
  status?: "complete" | "active" | "pending";
  durationMs?: number | null;
  details?: string[];
  substeps?: ChainOfThoughtSubStep[];
  defaultExpanded?: boolean;
};

const stepStatusStyles = {
  active: "text-[var(--text-primary)]",
  complete: "text-[var(--text-secondary)]",
  pending: "text-[var(--text-tertiary)]",
};

export const ChainOfThoughtStep = memo(
  ({
    className,
    icon: Icon,
    label,
    description,
    status = "complete",
    durationMs,
    details = [],
    substeps = [],
    defaultExpanded = false,
    children,
    ...props
  }: ChainOfThoughtStepProps) => {
    const hasExpandable = details.length > 0 || substeps.length > 0 || Boolean(children);
    const [expanded, setExpanded] = useState(defaultExpanded);

    const StatusIcon =
      Icon ??
      (status === "active"
        ? Loader2Icon
        : status === "complete"
          ? CheckCircle2Icon
          : DotIcon);

    return (
      <div
        className={cn(
          "rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs transition-colors",
          stepStatusStyles[status],
          className
        )}
        {...props}
      >
        {hasExpandable ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="flex w-full cursor-pointer items-start gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[var(--bg-canvas)]"
          >
            <StatusIcon
              className={cn(
                "mt-0.5 size-3.5 shrink-0",
                status === "active" && "animate-spin text-[var(--accent)]",
                status === "complete" && "text-[var(--accent)]"
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-medium text-[var(--text-primary)]">{label}</span>
                {typeof durationMs === "number" && (
                  <span className="font-mono text-[10.5px] text-[var(--text-tertiary)] tabular-nums">
                    {durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(1)}s`}
                  </span>
                )}
              </div>
              {description && (
                <div className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-tertiary)]">
                  {description}
                </div>
              )}
            </div>
            <ChevronRightIcon
              className={cn(
                "mt-0.5 size-3.5 shrink-0 text-[var(--text-tertiary)] transition-transform duration-150",
                expanded && "rotate-90"
              )}
              aria-hidden="true"
            />
          </button>
        ) : (
          <div className="flex items-start gap-2.5 px-3 py-2">
            <StatusIcon
              className={cn(
                "mt-0.5 size-3.5 shrink-0",
                status === "active" && "animate-spin text-[var(--accent)]",
                status === "complete" && "text-[var(--accent)]"
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="font-medium text-[var(--text-primary)]">{label}</div>
              {description && (
                <div className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-tertiary)]">
                  {description}
                </div>
              )}
            </div>
          </div>
        )}

        {hasExpandable && expanded && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3 py-2.5 space-y-2">
            {substeps.length > 0 && (
              <div className="space-y-1.5 border-l-2 border-[var(--accent-border)] pl-3">
                {substeps.map((sub, idx) => (
                  <div key={`${sub.title}-${idx}`} className="space-y-0.5">
                    <div className="text-[11.5px] font-medium text-[var(--text-primary)]">
                      {sub.title}
                    </div>
                    {sub.summary && (
                      <div className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {sub.summary}
                      </div>
                    )}
                    {sub.details && sub.details.length > 0 && (
                      <ul className="mt-1 space-y-0.5 font-mono text-[10.5px] text-[var(--text-tertiary)]">
                        {sub.details.map((d, dIdx) => (
                          <li key={dIdx} className="break-all">
                            • {d}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {details.length > 0 && substeps.length === 0 && (
              <ul className="space-y-0.5 font-mono text-[10.5px] text-[var(--text-secondary)]">
                {details.map((d, idx) => (
                  <li key={idx} className="break-all">
                    • {d}
                  </li>
                ))}
              </ul>
            )}

            {children}
          </div>
        )}
      </div>
    );
  }
);

export type ChainOfThoughtSearchResultsProps = ComponentProps<"div">;

export const ChainOfThoughtSearchResults = memo(
  ({ className, ...props }: ChainOfThoughtSearchResultsProps) => (
    <div
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    />
  )
);

export type ChainOfThoughtSearchResultProps = ComponentProps<typeof Badge>;

export const ChainOfThoughtSearchResult = memo(
  ({ className, children, ...props }: ChainOfThoughtSearchResultProps) => (
    <Badge
      className={cn("gap-1 px-2 py-0.5 font-normal text-xs", className)}
      variant="secondary"
      {...props}
    >
      {children}
    </Badge>
  )
);

export type ChainOfThoughtContentProps = ComponentProps<
  typeof CollapsibleContent
>;

export const ChainOfThoughtContent = memo(
  ({ className, children, ...props }: ChainOfThoughtContentProps) => (
    <CollapsibleContent
      className={cn(
        "space-y-1.5 overflow-hidden outline-none",
        "data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1",
        "data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-top-1",
        className
      )}
      {...props}
    >
      {children}
    </CollapsibleContent>
  )
);

export type ChainOfThoughtImageProps = ComponentProps<"div"> & {
  caption?: string;
};

export const ChainOfThoughtImage = memo(
  ({ className, children, caption, ...props }: ChainOfThoughtImageProps) => (
    <div className={cn("mt-2 space-y-2", className)} {...props}>
      <div className="relative flex max-h-[22rem] items-center justify-center overflow-hidden rounded-lg bg-muted p-3">
        {children}
      </div>
      {caption && <p className="text-muted-foreground text-xs">{caption}</p>}
    </div>
  )
);

ChainOfThought.displayName = "ChainOfThought";
ChainOfThoughtHeader.displayName = "ChainOfThoughtHeader";
ChainOfThoughtStep.displayName = "ChainOfThoughtStep";
ChainOfThoughtSearchResults.displayName = "ChainOfThoughtSearchResults";
ChainOfThoughtSearchResult.displayName = "ChainOfThoughtSearchResult";
ChainOfThoughtContent.displayName = "ChainOfThoughtContent";
ChainOfThoughtImage.displayName = "ChainOfThoughtImage";
