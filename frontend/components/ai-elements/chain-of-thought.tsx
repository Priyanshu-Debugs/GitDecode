"use client";

import { useControllableState } from "@radix-ui/react-use-controllable-state";
import { cn } from "@/lib/utils";
import { ChevronRightIcon } from "lucide-react";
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

    const ctx = useMemo(() => ({ isOpen, setIsOpen }), [isOpen, setIsOpen]);

    return (
      <ChainOfThoughtContext.Provider value={ctx}>
        <div className={cn("not-prose w-full", className)} {...props}>
          {children}
        </div>
      </ChainOfThoughtContext.Provider>
    );
  }
);

export type ChainOfThoughtHeaderProps = ComponentProps<"button"> & {
  active?: boolean;
};

/**
 * Box-free, calm frontier-lab thinking trigger.
 * Zero glittering/star icons and zero blinking/spinning icons: uses a subtle
 * left-to-right text shimmer while active and settles to crisp quiet ink.
 */
export const ChainOfThoughtHeader = memo(
  ({ className, active = false, children, onClick, ...props }: ChainOfThoughtHeaderProps) => {
    const { isOpen, setIsOpen } = useChainOfThought();

    return (
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={(e) => {
          setIsOpen(!isOpen);
          onClick?.(e);
        }}
        className={cn(
          "group inline-flex max-w-full cursor-pointer items-center gap-1.5 py-0.5 text-left text-[13px] font-medium text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:text-[var(--text-primary)]",
          className
        )}
        {...props}
      >
        <span className={cn("truncate", active && "gd-thinking-shimmer")}>
          {children ?? "Thought"}
        </span>
        <ChevronRightIcon
          className={cn(
            "size-3.5 shrink-0 text-[var(--text-tertiary)] transition-transform duration-200 ease-[var(--ease-out)] group-hover:text-[var(--text-primary)]",
            isOpen && "rotate-90"
          )}
          aria-hidden="true"
        />
      </button>
    );
  }
);

const PATH_LINE_RE =
  /((?:[A-Za-z0-9_.\-/]+\/)?[A-Za-z0-9_.\-]+\.(?:py|pyi|ts|tsx|js|jsx|mjs|cjs|json|yml|yaml|toml|md|sql|sh|css|scss|html|go|rs|java|kt|rb|php|swift|c|cpp|h|hpp)(?::\d+(?:-\d+)?|#L\d+(?:-L?\d+)?|#[A-Za-z_]\w*)?)/;

const URL_RE = /(https?:\/\/[^\s)]+)/;

/** Render detail strings with clickable file paths and URLs (zero extra boxes). */
function DetailLine({
  text,
  onOpenFile,
}: {
  text: string;
  onOpenFile?: (filePath: string) => void;
}) {
  const urlMatch = URL_RE.exec(text);
  if (urlMatch) {
    const url = urlMatch[1];
    const idx = urlMatch.index;
    return (
      <>
        {text.slice(0, idx)}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-2 hover:text-[var(--accent-hover)]"
        >
          {url}
        </a>
        {text.slice(idx + url.length)}
      </>
    );
  }

  if (onOpenFile) {
    const pathMatch = PATH_LINE_RE.exec(text);
    if (pathMatch) {
      const raw = pathMatch[1];
      const idx = pathMatch.index;
      // Strip #symbolName (keep #L12 or :12)
      const clickable = raw.replace(/#(?!L\d+)[A-Za-z_]\w*$/, "");
      return (
        <>
          {text.slice(0, idx)}
          <button
            type="button"
            onClick={() => onOpenFile(clickable)}
            className="cursor-pointer font-mono text-[var(--accent)] underline decoration-[var(--accent-border)] decoration-dotted underline-offset-2 transition-colors hover:text-[var(--accent-hover)] hover:decoration-solid"
          >
            {raw}
          </button>
          {text.slice(idx + raw.length)}
        </>
      );
    }
  }

  return <>{text}</>;
}

export interface ChainOfThoughtSubStep {
  title: string;
  summary?: string;
  details?: string[];
}

export type ChainOfThoughtStepProps = ComponentProps<"div"> & {
  label: ReactNode;
  description?: ReactNode;
  status?: "complete" | "active" | "pending";
  durationMs?: number | null;
  details?: string[];
  substeps?: ChainOfThoughtSubStep[];
  defaultExpanded?: boolean;
  onOpenFile?: (filePath: string) => void;
};

/**
 * Clean, borderless step line aligned along the parent hairline rail.
 */
export const ChainOfThoughtStep = memo(
  ({
    className,
    label,
    description,
    status = "complete",
    durationMs,
    details = [],
    substeps = [],
    defaultExpanded = false,
    onOpenFile,
    children,
    ...props
  }: ChainOfThoughtStepProps) => {
    const hasExpandable =
      details.length > 0 || substeps.length > 0 || Boolean(children);
    const [expanded, setExpanded] = useState(defaultExpanded);

    const durationLabel =
      typeof durationMs === "number"
        ? durationMs < 1000
          ? `${durationMs}ms`
          : `${(durationMs / 1000).toFixed(1)}s`
        : null;

    const headerBody = (
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            className={cn(
              "text-[12.5px] font-medium leading-snug",
              status === "active"
                ? "gd-thinking-shimmer"
                : "text-[var(--text-secondary)]"
            )}
          >
            {label}
          </span>
          {durationLabel && (
            <span className="font-mono text-[10.5px] text-[var(--text-tertiary)] tabular-nums">
              {durationLabel}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-tertiary)]">
            {typeof description === "string" ? (
              <DetailLine text={description} onOpenFile={onOpenFile} />
            ) : (
              description
            )}
          </p>
        )}
      </div>
    );

    return (
      <div className={cn("py-1.5 text-[12.5px]", className)} {...props}>
        {hasExpandable ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="group/step flex w-full cursor-pointer items-start justify-between gap-2 text-left transition-colors duration-[var(--dur-micro)] hover:text-[var(--text-primary)]"
          >
            {headerBody}
            <ChevronRightIcon
              className={cn(
                "mt-0.5 size-3 shrink-0 text-[var(--text-tertiary)] transition-transform duration-150 ease-[var(--ease-out)] group-hover/step:text-[var(--text-primary)]",
                expanded && "rotate-90"
              )}
              aria-hidden="true"
            />
          </button>
        ) : (
          headerBody
        )}

        {hasExpandable && (
          <div className="gd-accordion" data-open={expanded ? "true" : "false"}>
            <div className="gd-accordion-inner">
              <div className="mt-1.5 space-y-1.5 border-l border-[var(--border-subtle)] pl-3">
                {substeps.length > 0
                  ? substeps.map((sub, idx) => (
                      <div key={`${sub.title}-${idx}`} className="space-y-0.5">
                        <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                          {sub.title}
                        </div>
                        {sub.summary && (
                          <p className="text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
                            <DetailLine text={sub.summary} onOpenFile={onOpenFile} />
                          </p>
                        )}
                        {sub.details && sub.details.length > 0 && (
                          <ul className="mt-0.5 space-y-0.5 font-mono text-[11px] text-[var(--text-tertiary)]">
                            {sub.details.map((d, dIdx) => (
                              <li key={dIdx} className="break-all">
                                <DetailLine text={d} onOpenFile={onOpenFile} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))
                  : details.map((d, idx) => (
                      <div
                        key={idx}
                        className="break-all font-mono text-[11px] leading-relaxed text-[var(--text-tertiary)]"
                      >
                        <DetailLine text={d} onOpenFile={onOpenFile} />
                      </div>
                    ))}
                {children}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

export type ChainOfThoughtContentProps = ComponentProps<"div">;

export const ChainOfThoughtContent = memo(
  ({ className, children, ...props }: ChainOfThoughtContentProps) => {
    const { isOpen } = useChainOfThought();
    return (
      <div
        className={cn("gd-accordion", className)}
        data-open={isOpen ? "true" : "false"}
        {...props}
      >
        <div className="gd-accordion-inner">
          <div className="mt-1.5 mb-2 ml-0.5 border-l border-[var(--border-subtle)] pl-3.5">
            {children}
          </div>
        </div>
      </div>
    );
  }
);

ChainOfThought.displayName = "ChainOfThought";
ChainOfThoughtHeader.displayName = "ChainOfThoughtHeader";
ChainOfThoughtStep.displayName = "ChainOfThoughtStep";
ChainOfThoughtContent.displayName = "ChainOfThoughtContent";
