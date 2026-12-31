"use client";

import React, { useId, useState } from "react";
import { Check, Copy } from "lucide-react";

const LATEX_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\$\\rightarrow\$/g, "→"],
  [/\$\\longrightarrow\$/g, "⟶"],
  [/\$\\to\$/g, "→"],
  [/\$\\leftarrow\$/g, "←"],
  [/\$\\longleftarrow\$/g, "⟵"],
  [/\$\\leftrightarrow\$/g, "↔"],
  [/\$\\Rightarrow\$/g, "⇒"],
  [/\$\\Leftarrow\$/g, "⇐"],
  [/\$\\Leftrightarrow\$/g, "⇔"],
  [/\$\\ge(?:q)?\$/g, "≥"],
  [/\$\\le(?:q)?\$/g, "≤"],
  [/\$\\neq?\$/g, "≠"],
  [/\$\\times\$/g, "×"],
  [/\$\\approx\$/g, "≈"],
  [/\$\\cdot\$/g, "·"],
];

const BARE_FILE_PATH_RE =
  /(^|[\s(])([A-Za-z0-9_.\-]+\/(?:[A-Za-z0-9_.\-]+\/)*[A-Za-z0-9_.\-]+\.(?:py|pyi|ts|tsx|js|jsx|mjs|cjs|json|yml|yaml|toml|md|sql|sh|css|scss|html|go|rs|java|kt|rb|php|swift|c|cpp|h|hpp)(?::\d+(?:-\d+)?|#L\d+(?:-L?\d+)?)?)(?=[\s),.;:]|$)/g;

/**
 * Normalizes prose artifacts outside fenced code blocks and inline code spans:
 * 1. Converts raw inline LaTeX arrow/operator tokens (`$\rightarrow$`) into crisp Unicode.
 * 2. Wraps bare repo file paths (`backend/app/foo.py`) in backticks so they render as clickable links.
 */
export function normalizeProseArtifacts(raw: string): string {
  if (!raw) return "";

  // Split by fenced code blocks first so code examples stay untouched
  const fenceParts = raw.split(/(```[\s\S]*?```|```[\s\S]*$)/g);

  return fenceParts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // fenced code block

      // Split prose by inline code spans and markdown links so we don't double-wrap
      const inlineParts = part.split(/(`[^`\n]*`|\[[^\]]*\]\([^)]*\))/g);
      return inlineParts
        .map((seg, sIdx) => {
          if (sIdx % 2 === 1) return seg; // inline code or existing markdown link

          let clean = seg;
          for (const [pattern, replacement] of LATEX_REPLACEMENTS) {
            clean = clean.replace(pattern, replacement);
          }

          // Wrap bare repo paths in backticks (skip URLs containing ://)
          clean = clean.replace(BARE_FILE_PATH_RE, (full, lead: string, path: string, offset: number, str: string) => {
            const before = str.slice(Math.max(0, offset - 8), offset + lead.length);
            if (/:\/\/\S*$/.test(before) || path.startsWith("//")) return full;
            return `${lead}\`${path}\``;
          });

          return clean;
        })
        .join("");
    })
    .join("");
}

/**
 * Extracts a linear flow/state-machine chain (3+ stages) from text like
 * `inspect_workspace → analyze_and_plan → execute_build → verify`.
 */
export function extractFlowChain(text: string): string[] | null {
  if (!text) return null;
  if (!/[→⟶⇒]|->/.test(text)) return null;

  // Match a contiguous sequence of identifier-like stage tokens separated by arrows
  const chainRe =
    /([A-Za-z][A-Za-z0-9_.\- /]{1,30}(?:\s*(?:→|⟶|⇒|->)\s*[A-Za-z][A-Za-z0-9_.\- /]{1,30}){2,})/;
  const match = chainRe.exec(text);
  if (!match) return null;

  const steps = match[1]
    .split(/\s*(?:→|⟶|⇒|->)\s*/)
    .map((s) => s.trim().replace(/^['"`]|['"`]$/g, ""))
    .filter((s) => s.length >= 2 && s.length <= 36 && s.split(/\s+/).length <= 3);

  return steps.length >= 3 && steps.length <= 10 ? steps : null;
}

/**
 * Interactive SVG pipeline/state-machine card for inline flow chains.
 * Supports hover focus highlighting across connected nodes and click-to-copy.
 */
export function FlowPipelineSvg({ steps }: { steps: string[] }) {
  const uid = useId();
  const arrowId = `${uid}-arrow`;
  const arrowActiveId = `${uid}-arrow-active`;
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const nodeWidths = steps.map((label) =>
    Math.min(180, Math.max(96, label.length * 7.6 + 28))
  );
  const gap = 30;
  const padX = 16;
  const nodeH = 38;
  const topY = 20;
  const svgH = 78;

  const xs: number[] = [];
  let cursor = padX;
  for (let i = 0; i < steps.length; i++) {
    xs.push(cursor);
    cursor += nodeWidths[i] + gap;
  }
  const svgW = Math.max(360, cursor - gap + padX);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(steps.join(" → "));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="not-prose my-3 overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[#F8FAF9]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#F1F4F2]/80 px-3 py-1.5">
        <div className="flex items-center gap-2 font-mono text-[10.5px] text-[var(--text-tertiary)]">
          <span className="font-medium text-[var(--text-secondary)]">Flow</span>
          <span>
            {activeIdx !== null
              ? `Step ${activeIdx + 1} of ${steps.length} · ${steps[activeIdx]}`
              : `${steps.length} stages`}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy flow sequence"
          className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:bg-white hover:text-[var(--text-primary)]"
        >
          {copied ? (
            <>
              <Check className="size-3 text-[var(--accent)]" aria-hidden="true" />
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

      <div className="overflow-x-auto px-1 py-1">
        <svg
          width={svgW}
          height={svgH}
          viewBox={`0 0 ${svgW} ${svgH}`}
          role="img"
          aria-label={`Pipeline flow: ${steps.join(" to ")}`}
          className="block max-w-none"
        >
          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 8 8"
              refX="6.5"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#8AA396" />
            </marker>
            <marker
              id={arrowActiveId}
              viewBox="0 0 8 8"
              refX="6.5"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#118D4F" />
            </marker>
          </defs>

          {/* Connecting edges */}
          {steps.slice(0, -1).map((_, idx) => {
            const x1 = xs[idx] + nodeWidths[idx] + 2;
            const x2 = xs[idx + 1] - 3;
            const cy = topY + nodeH / 2;
            const isActiveEdge = activeIdx === idx || activeIdx === idx + 1;
            return (
              <line
                key={`edge-${idx}`}
                x1={x1}
                y1={cy}
                x2={x2}
                y2={cy}
                stroke={isActiveEdge ? "#118D4F" : "#A6B9AF"}
                strokeWidth={isActiveEdge ? 1.8 : 1.3}
                markerEnd={`url(#${isActiveEdge ? arrowActiveId : arrowId})`}
                style={{ transition: "stroke 150ms ease, stroke-width 150ms ease" }}
              />
            );
          })}

          {/* Interactive nodes */}
          {steps.map((label, idx) => {
            const x = xs[idx];
            const w = nodeWidths[idx];
            const isHovered = activeIdx === idx;
            const isNeighbor =
              activeIdx !== null &&
              (idx === activeIdx - 1 || idx === activeIdx + 1);
            const isDimmed = activeIdx !== null && !isHovered && !isNeighbor;

            return (
              <g
                key={`${label}-${idx}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                onFocus={() => setActiveIdx(idx)}
                onBlur={() => setActiveIdx(null)}
                onClick={handleCopy}
                role="button"
                tabIndex={0}
                aria-label={`Stage ${idx + 1}: ${label}`}
                style={{
                  cursor: "pointer",
                  opacity: isDimmed ? 0.52 : 1,
                  transition: "opacity 150ms ease",
                  outline: "none",
                }}
              >
                <rect
                  x={x}
                  y={topY}
                  width={w}
                  height={nodeH}
                  rx={6}
                  fill={isHovered ? "#062314" : "#FFFFFF"}
                  stroke={
                    isHovered
                      ? "#062314"
                      : isNeighbor
                        ? "#118D4F"
                        : "#D0DAD5"
                  }
                  strokeWidth={isHovered || isNeighbor ? 1.4 : 1}
                  style={{ transition: "fill 150ms ease, stroke 150ms ease" }}
                />
                {/* Tiny stage index dot */}
                <circle
                  cx={x + 12}
                  cy={topY + nodeH / 2}
                  r={3}
                  fill={isHovered ? "#4DEA9C" : "#118D4F"}
                  style={{ transition: "fill 150ms ease" }}
                />
                <text
                  x={x + 21}
                  y={topY + nodeH / 2 + 4}
                  fontSize="11.5"
                  fontFamily="var(--font-mono), ui-monospace, monospace"
                  fontWeight={isHovered ? 600 : 500}
                  fill={isHovered ? "#FFFFFF" : "#16221C"}
                  style={{ transition: "fill 150ms ease" }}
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
