"use client";

import React, { useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Copy, Check } from "lucide-react";
import { MermaidDiagram } from "@/components/ui/MermaidDiagram";
import { preprocessMermaidContent, isMermaidContent } from "@/app/lib/mermaid-utils";

const ChatMarkdownContext = React.createContext({ isUnclosedCodeBlock: false });

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[#F8F9FA]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5">
        <span className="font-mono text-[11px] font-medium text-[var(--text-tertiary)]">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex w-[74px] items-center justify-center gap-1 rounded-[var(--radius-xs)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          {copied ? (
            <>
              <Check className="size-3 text-[var(--status-success)]" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="size-3" aria-hidden="true" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-[1.6] text-[var(--text-primary)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function MarkdownCode({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<"code">) {
  const { isUnclosedCodeBlock } = React.useContext(ChatMarkdownContext);
  const codeString = String(children).replace(/\n$/, "");
  const langMatch = /language-(\w+)/.exec(className || "");
  const lang = langMatch ? langMatch[1] : undefined;

  if (lang === "mermaid" || (!lang && isMermaidContent(codeString))) {
    return (
      <div className="my-3 w-full">
        <MermaidDiagram chart={codeString} isGenerating={isUnclosedCodeBlock} />
      </div>
    );
  }

  if (lang || (className && className.includes("language-"))) {
    return <CodeBlock language={lang || ""} code={codeString} />;
  }

  return (
    <code
      className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[0.84em] text-[var(--text-primary)]"
      {...props}
    >
      {children}
    </code>
  );
}

const SHARED_COMPONENTS: Components = {
  code: MarkdownCode,
  h1({ children }) {
    return (
      <h1 className="mt-5 mb-2 text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
        {children}
      </h1>
    );
  },
  h2({ children }) {
    return (
      <h2 className="mt-4 mb-2 border-b border-[var(--border-subtle)] pb-1 text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
        {children}
      </h2>
    );
  },
  h3({ children }) {
    return (
      <h3 className="mt-3.5 mb-1.5 text-[15px] font-semibold text-[var(--text-primary)]">
        {children}
      </h3>
    );
  },
  p({ children }) {
    return (
      <p className="my-2 text-[14px] leading-[1.68] text-[var(--text-primary)]">
        {children}
      </p>
    );
  },
  ul({ children }) {
    return (
      <ul className="my-2 ml-5 list-disc space-y-1 text-[14px] leading-[1.65] text-[var(--text-primary)]">
        {children}
      </ul>
    );
  },
  ol({ children }) {
    return (
      <ol className="my-2 ml-5 list-decimal space-y-1 text-[14px] leading-[1.65] text-[var(--text-primary)]">
        {children}
      </ol>
    );
  },
  blockquote({ children }) {
    return (
      <blockquote className="my-3 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[13.5px] text-[var(--text-secondary)]">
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
  table({ children }) {
    return (
      <div className="my-3 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
        <table className="w-full border-collapse text-left text-[13px]">
          {children}
        </table>
      </div>
    );
  },
  thead({ children }) {
    return (
      <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12px] font-medium text-[var(--text-secondary)]">
        {children}
      </thead>
    );
  },
  th({ children }) {
    return <th className="px-3.5 py-2 font-medium">{children}</th>;
  },
  td({ children }) {
    return (
      <td className="border-t border-[var(--border-subtle)] px-3.5 py-2 text-[var(--text-primary)]">
        {children}
      </td>
    );
  },
  hr() {
    return <hr className="my-4 border-[var(--border-subtle)]" />;
  },
};

export interface ParsedThinkResult {
  content: string;
  thoughts: string[];
  isThinking: boolean;
}

/**
 * Extracts inline `<think>...</think>` reasoning blocks emitted by reasoning LLMs.
 * Handles multiline blocks, multiple blocks, and unclosed `<think>` tags during streaming.
 */
export function parseThinkBlocks(raw: string): ParsedThinkResult {
  if (!raw) return { content: "", thoughts: [], isThinking: false };

  const thoughts: string[] = [];
  let isThinking = false;

  let cleaned = raw.replace(/<think>([\s\S]*?)<\/think>/gi, (_match, inner: string) => {
    const trimmed = inner.trim();
    if (trimmed) thoughts.push(trimmed);
    return "";
  });

  const openIdx = cleaned.search(/<think>/i);
  if (openIdx !== -1) {
    isThinking = true;
    const partial = cleaned.slice(openIdx).replace(/^<think>/i, "").trim();
    if (partial) thoughts.push(partial);
    cleaned = cleaned.slice(0, openIdx);
  }

  return {
    content: cleaned.trim(),
    thoughts,
    isThinking,
  };
}

export function ChatMarkdown({ content }: { content: string }) {
  const { content: withoutThink } = parseThinkBlocks(content || "");
  const safeContent = preprocessMermaidContent(withoutThink);
  const fenceCount = (safeContent.match(/```/g) || []).length;
  const isUnclosedCodeBlock = fenceCount % 2 === 1;

  return (
    <ChatMarkdownContext.Provider value={{ isUnclosedCodeBlock }}>
      <div className="min-w-0 max-w-full break-words">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={SHARED_COMPONENTS}>
          {safeContent}
        </ReactMarkdown>
      </div>
    </ChatMarkdownContext.Provider>
  );
}
