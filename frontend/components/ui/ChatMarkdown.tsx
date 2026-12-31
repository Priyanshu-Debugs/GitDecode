"use client";

import React, { useMemo } from "react";
import { Streamdown, type Components } from "streamdown";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import { cjk } from "@streamdown/cjk";
import { FileCode2 } from "lucide-react";
import { preprocessMermaidContent } from "@/app/lib/mermaid-utils";

const STREAMDOWN_PLUGINS = { code, math, mermaid, cjk };
const LIGHT_SHIKI_THEME: [ "github-light", "github-light" ] = ["github-light", "github-light"];
const STREAMDOWN_CONTROLS = {
  code: { copy: true, download: true },
  table: { copy: true, download: true, fullscreen: true },
  mermaid: { copy: true, download: true, fullscreen: true, panZoom: true },
};

const FILE_EXT_RE = /\.(py|pyi|ts|tsx|js|jsx|mjs|cjs|json|yml|yaml|toml|md|txt|sql|sh|css|scss|html|go|rs|java|kt|rb|php|swift|c|cpp|h|hpp|env|dockerfile|makefile)$/i;

function resolveClickablePath(rawText: string, sourceFiles: string[]): string | null {
  const cleaned = rawText.trim().replace(/^['"`]|['"`]$/g, "");
  if (!cleaned || /\s/.test(cleaned)) return null;

  // Strip optional line suffix like ":12", ":12-20", or "#L12-L20"
  const withoutLines = cleaned.replace(/(?:#L\d+(?:-L?\d+)?|:\d+(?:-\d+)?)$/i, "");
  if (!withoutLines) return null;

  const exactMatch = sourceFiles.find((fp) => fp === withoutLines);
  if (exactMatch) return exactMatch;

  const suffixMatch = sourceFiles.find(
    (fp) => fp.endsWith("/" + withoutLines) || withoutLines.endsWith("/" + fp)
  );
  if (suffixMatch) return suffixMatch;

  // Allow direct basename match only if unique in sourceFiles
  if (!withoutLines.includes("/") && FILE_EXT_RE.test(withoutLines)) {
    const matches = sourceFiles.filter((fp) => fp.split("/").pop() === withoutLines);
    if (matches.length === 1) return matches[0];
  }

  return null;
}

export interface ParsedThinkResult {
  content: string;
  thoughts: string[];
  isThinking: boolean;
}

/**
 * Extracts leading inline `<think>...</think>` (and variant) reasoning blocks
 * emitted by reasoning LLMs or stored in earlier chat history.
 * Only strips leading blocks so code explanations mentioning `<think>` inline remain intact.
 */
export function parseThinkBlocks(raw: string): ParsedThinkResult {
  if (!raw) return { content: "", thoughts: [], isThinking: false };

  const thoughts: string[] = [];
  let isThinking = false;
  let cleaned = raw;

  const leadingClosedRe = /^\s*<(think|thinking|thought|reasoning)(?:\s[^>]*)?>([\s\S]*?)<\/\1\s*>/i;
  while (true) {
    const match = leadingClosedRe.exec(cleaned);
    if (!match) break;
    const trimmed = match[2].trim();
    if (trimmed) thoughts.push(trimmed);
    cleaned = cleaned.slice(match[0].length);
  }

  const leadingOpenRe = /^\s*<(think|thinking|thought|reasoning)(?:\s[^>]*)?>/i;
  const openMatch = leadingOpenRe.exec(cleaned);
  if (openMatch) {
    isThinking = true;
    const partial = cleaned.slice(openMatch[0].length).trim();
    if (partial) thoughts.push(partial);
    cleaned = "";
  }

  return {
    content: cleaned.trim(),
    thoughts,
    isThinking,
  };
}

interface ChatMarkdownProps {
  content: string;
  sourceFiles?: string[];
  onOpenFile?: (filePath: string) => void;
  isStreaming?: boolean;
}

export function ChatMarkdown({
  content,
  sourceFiles = [],
  onOpenFile,
  isStreaming = false,
}: ChatMarkdownProps) {
  const { content: withoutThink } = parseThinkBlocks(content || "");
  const safeContent = preprocessMermaidContent(withoutThink);

  const components = useMemo<Components>(() => {
    const InlineCode: NonNullable<Components["inlineCode"]> = ({
      children,
      className,
      ...props
    }) => {
      const text = String(children ?? "");
      const resolved =
        onOpenFile && sourceFiles.length > 0
          ? resolveClickablePath(text, sourceFiles)
          : null;

      if (resolved && onOpenFile) {
        return (
          <button
            type="button"
            onClick={() => onOpenFile(resolved)}
            title={`Open ${resolved}`}
            className="mx-0.5 inline-flex cursor-pointer items-center gap-1 rounded-[5px] border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-1.5 py-0.5 align-baseline font-mono text-[0.83em] font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-white"
          >
            <FileCode2 className="size-3 shrink-0" aria-hidden="true" />
            <span>{text}</span>
          </button>
        );
      }

      return (
        <code
          className={
            className ??
            "rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[0.84em] text-[var(--text-primary)]"
          }
          {...props}
        >
          {children}
        </code>
      );
    };

    return {
      inlineCode: InlineCode,
      h1({ children }) {
        return (
          <h1 className="mt-5 mb-2 text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            {children}
          </h1>
        );
      },
      h2({ children }) {
        return (
          <h2 className="mt-5 mb-2 border-b border-[var(--border-subtle)] pb-1 text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            {children}
          </h2>
        );
      },
      h3({ children }) {
        return (
          <h3 className="mt-4 mb-1.5 text-[15px] font-semibold text-[var(--text-primary)]">
            {children}
          </h3>
        );
      },
      h4({ children }) {
        return (
          <h4 className="mt-3 mb-1 text-[14px] font-semibold text-[var(--text-primary)]">
            {children}
          </h4>
        );
      },
      p({ children }) {
        return (
          <p className="my-2 text-[14px] leading-[1.7] text-[var(--text-primary)]">
            {children}
          </p>
        );
      },
      ul({ children }) {
        return (
          <ul className="my-2 ml-5 list-disc space-y-1.5 text-[14px] leading-[1.65] text-[var(--text-primary)]">
            {children}
          </ul>
        );
      },
      ol({ children }) {
        return (
          <ol className="my-2 ml-5 list-decimal space-y-1.5 text-[14px] leading-[1.65] text-[var(--text-primary)]">
            {children}
          </ol>
        );
      },
      blockquote({ children }) {
        return (
          <blockquote className="my-3 rounded-[var(--radius-sm)] border-l-2 border-[var(--accent)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[13.5px] text-[var(--text-secondary)]">
            {children}
          </blockquote>
        );
      },
      a({ href, children }) {
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-3 transition-colors hover:text-[var(--accent-hover)]"
          >
            {children}
          </a>
        );
      },
      strong({ children }) {
        return <strong className="font-semibold text-[var(--text-primary)]">{children}</strong>;
      },
      hr() {
        return <hr className="my-4 border-[var(--border-subtle)]" />;
      },
    };
  }, [onOpenFile, sourceFiles]);

  return (
    <div className="min-w-0 max-w-full break-words [&_table]:text-[13px] [&_th]:font-medium [&_pre]:text-[12.5px]">
      <Streamdown
        mode={isStreaming ? "streaming" : "static"}
        isAnimating={isStreaming}
        plugins={STREAMDOWN_PLUGINS}
        shikiTheme={LIGHT_SHIKI_THEME}
        controls={STREAMDOWN_CONTROLS}
        lineNumbers
        components={components}
      >
        {safeContent}
      </Streamdown>
    </div>
  );
}
