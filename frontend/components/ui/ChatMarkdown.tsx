"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Streamdown, type AnimateOptions, type Components } from "streamdown";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import { cjk } from "@streamdown/cjk";
import { ArrowUpRight } from "lucide-react";
import { preprocessMermaidContent } from "@/app/lib/mermaid-utils";
import {
  FlowPipelineSvg,
  extractFlowChain,
  normalizeProseArtifacts,
} from "@/components/ui/ChatRichCards";

const STREAMDOWN_PLUGINS = { code, math, mermaid, cjk };
const LIGHT_SHIKI_THEME: ["github-light", "github-light"] = [
  "github-light",
  "github-light",
];
const STREAMDOWN_CONTROLS = {
  code: { copy: true, download: true },
  table: { copy: true, download: true, fullscreen: true },
  mermaid: { copy: true, download: true, fullscreen: true, panZoom: true },
};
const STREAM_ANIMATE_OPTIONS: AnimateOptions = {
  animation: "fadeIn",
  duration: 120,
  easing: "cubic-bezier(0.23, 1, 0.32, 1)",
  sep: "word",
  stagger: 0,
};

function childrenToPlainText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(childrenToPlainText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return childrenToPlainText(node.props?.children);
  }
  return "";
}

const FILE_EXT_RE =
  /\.(py|pyi|ts|tsx|js|jsx|mjs|cjs|json|yml|yaml|toml|md|txt|sql|sh|css|scss|html|go|rs|java|kt|rb|php|swift|c|cpp|h|hpp|env|dockerfile|makefile)$/i;

function resolveClickablePath(
  rawText: string,
  sourceFiles: string[]
): string | null {
  const cleaned = rawText.trim().replace(/^['"`]|['"`]$/g, "");
  if (!cleaned || /\s/.test(cleaned)) return null;

  // Strip optional line suffix like ":12", ":12-20", or "#L12-L20"
  const withoutLines = cleaned.replace(
    /(?:#L\d+(?:-L?\d+)?|:\d+(?:-\d+)?)$/i,
    ""
  );
  if (!withoutLines) return null;

  const exactMatch = sourceFiles.find((fp) => fp === withoutLines);
  if (exactMatch) return exactMatch;

  const suffixMatch = sourceFiles.find(
    (fp) => fp.endsWith("/" + withoutLines) || withoutLines.endsWith("/" + fp)
  );
  if (suffixMatch) return suffixMatch;

  // Allow direct basename match only if unique in sourceFiles
  if (!withoutLines.includes("/") && FILE_EXT_RE.test(withoutLines)) {
    const matches = sourceFiles.filter(
      (fp) => fp.split("/").pop() === withoutLines
    );
    if (matches.length === 1) return matches[0];
  }

  // Also allow explicit repo-relative paths containing "/" with a known code extension
  if (
    withoutLines.includes("/") &&
    !withoutLines.startsWith("http") &&
    FILE_EXT_RE.test(withoutLines)
  ) {
    return withoutLines.replace(/^\.\//, "");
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

  const leadingClosedRe =
    /^\s*<(think|thinking|thought|reasoning)(?:\s[^>]*)?>([\s\S]*?)<\/\1\s*>/i;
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
  const normalized = normalizeProseArtifacts(withoutThink);
  const safeContent = preprocessMermaidContent(normalized);

  // Hold dynamic props in refs so Streamdown `components` stays referentially stable
  // during streaming (prevents remounting paragraphs/diagrams on every token!).
  const sourceFilesRef = useRef(sourceFiles);
  const onOpenFileRef = useRef(onOpenFile);
  const isStreamingRef = useRef(isStreaming);
  useEffect(() => {
    sourceFilesRef.current = sourceFiles;
    onOpenFileRef.current = onOpenFile;
    isStreamingRef.current = isStreaming;
  }, [sourceFiles, onOpenFile, isStreaming]);

  const components = useMemo<Components>(() => {
    const InlineCode: NonNullable<Components["inlineCode"]> = ({
      children,
      className,
      ...props
    }) => {
      const text = String(children ?? "").trim();

      // Make bare URLs in inline code clickable as external links
      if (/^https?:\/\/\S+$/i.test(text)) {
        return (
          <a
            href={text}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-mono text-[0.86em] font-medium text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-3 transition-colors duration-[var(--dur-micro)] hover:text-[var(--accent-hover)]"
          >
            <span>{text}</span>
            <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
          </a>
        );
      }

      const openFn = onOpenFileRef.current;
      const resolved = openFn
        ? resolveClickablePath(text, sourceFilesRef.current)
        : null;

      if (resolved && openFn) {
        return (
          <button
            type="button"
            onClick={() => openFn(text)}
            title={`Open ${resolved}`}
            className="gd-stream-chip mx-[1px] inline-flex cursor-pointer items-center rounded-[4px] bg-[var(--accent-subtle)]/85 px-1.5 py-[1px] align-baseline font-mono text-[0.84em] font-medium text-[#0E7441] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--accent)] hover:text-white"
          >
            {text}
          </button>
        );
      }

      return (
        <code
          className={
            className ??
            "gd-stream-chip mx-[1px] rounded-[4px] bg-[#EEF2F0] px-1.5 py-[1.5px] font-mono text-[0.85em] font-normal text-[#16221C]"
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
          <h1 className="mt-7 mb-2.5 text-[22px] leading-[1.28] font-semibold tracking-[-0.025em] text-[#062314]">
            {children}
          </h1>
        );
      },
      h2({ children }) {
        return (
          <h2 className="mt-7 mb-2 text-[18.5px] leading-[1.32] font-semibold tracking-[-0.02em] text-[#062314]">
            {children}
          </h2>
        );
      },
      h3({ children }) {
        return (
          <h3 className="mt-5 mb-1.5 text-[16px] leading-[1.38] font-semibold tracking-[-0.012em] text-[#062314]">
            {children}
          </h3>
        );
      },
      h4({ children }) {
        return (
          <h4 className="mt-4 mb-1 text-[14.5px] leading-[1.45] font-semibold text-[#062314]">
            {children}
          </h4>
        );
      },
      p({ children }) {
        const plain = childrenToPlainText(children);
        const chain = !isStreamingRef.current ? extractFlowChain(plain) : null;
        return (
          <>
            <p className="my-3.5 text-[15.5px] leading-[1.72] text-[#16221C]">
              {children}
            </p>
            {chain && <FlowPipelineSvg steps={chain} />}
          </>
        );
      },
      ul({ children }) {
        return (
          <ul className="my-3 ml-5 list-disc space-y-2 text-[15.5px] leading-[1.68] text-[#16221C] marker:text-[#8B9891] [&_ul]:my-1.5 [&_ol]:my-1.5">
            {children}
          </ul>
        );
      },
      ol({ children }) {
        return (
          <ol className="my-3 ml-5 list-decimal space-y-2 text-[15.5px] leading-[1.68] text-[#16221C] marker:font-medium marker:text-[#5B6B63] [&_ul]:my-1.5 [&_ol]:my-1.5">
            {children}
          </ol>
        );
      },
      li({ children }) {
        const plain = childrenToPlainText(children);
        const chain = !isStreamingRef.current ? extractFlowChain(plain) : null;
        return (
          <li className="pl-1">
            {children}
            {chain && <FlowPipelineSvg steps={chain} />}
          </li>
        );
      },
      blockquote({ children }) {
        return (
          <blockquote className="my-4 border-l-2 border-[var(--accent)]/60 pl-4 text-[14.5px] leading-[1.68] text-[var(--text-secondary)] [&>p]:my-1.5">
            {children}
          </blockquote>
        );
      },
      a({ href, children }) {
        const safeHref = href || "#";
        const isExternal = /^https?:\/\//i.test(safeHref);
        return (
          <a
            href={safeHref}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-3 transition-colors duration-[var(--dur-micro)] hover:text-[var(--accent-hover)] hover:decoration-[var(--accent)]"
          >
            <span>{children}</span>
            {isExternal && (
              <ArrowUpRight
                className="size-3.5 shrink-0 opacity-75"
                aria-hidden="true"
              />
            )}
          </a>
        );
      },
      strong({ children }) {
        return <strong className="font-semibold text-[#062314]">{children}</strong>;
      },
      em({ children }) {
        return <em className="italic text-[#27382F]">{children}</em>;
      },
      hr() {
        return <hr className="my-6 border-[var(--border-subtle)]" />;
      },
    };
  }, []);

  return (
    <div className="gd-prose min-w-0">
      <Streamdown
        mode={isStreaming ? "streaming" : "static"}
        isAnimating={isStreaming}
        animated={isStreaming ? STREAM_ANIMATE_OPTIONS : false}
        parseIncompleteMarkdown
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
