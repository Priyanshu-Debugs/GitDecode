"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Terminal } from "lucide-react";
import { EASE_OUT } from "../MotionPrimitives";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    step: 1,
    title: "Connect repository",
    body: "Paste a GitHub URL, select from your connected account, or upload a local ZIP archive.",
    command: "POST /api/v1/repos  { github_url: 'acme/payments-api' }",
    duration: "0.2s",
  },
  {
    step: 2,
    title: "Shallow clone",
    body: "Inngest workers fetch the repository asynchronously at depth 1 without blocking your browser.",
    command: "git clone --depth 1 --branch main https://github.com/acme/payments-api",
    duration: "4.8s",
  },
  {
    step: 3,
    title: "Parse AST symbols",
    body: "Tree-sitter extracts files, classes, functions, methods, signatures, and routes across languages.",
    command: "tree-sitter.parse() → 148 files · 24 classes · 319 functions",
    duration: "11.4s",
  },
  {
    step: 4,
    title: "Stitch graph edges",
    body: "IMPORTS, CALLS, and HAS_METHOD relationships are persisted cleanly in PostgreSQL JSONB.",
    command: "INSERT INTO repo_graphs (edges_jsonb) VALUES (612 relationships)",
    duration: "2.1s",
  },
  {
    step: 5,
    title: "Explore & audit",
    body: "Diagrams compile in the background and context caches warm up for fast iterative Q&A.",
    command: "status: completed  ·  diagrams compiled  ·  graph ready",
    duration: "1.9s",
  },
];

export function IngestionPipeline() {
  const [activeStep, setActiveStep] = useState(2);
  const current = STEPS[activeStep];

  return (
    <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-20 sm:py-24">
      <div className="gd-container">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.48, ease: EASE_OUT }}
          className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div className="max-w-[580px]">
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] font-semibold tracking-[-0.028em] text-[var(--text-primary)]">
              From GitHub URL to navigable graph in under 60 seconds.
            </h2>
          </div>
          <Link
            href="/how-it-works"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent)] transition-colors duration-[var(--dur-micro)] hover:text-[var(--accent-hover)]"
          >
            Deep dive into the pipeline
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </motion.div>

        {/* Animated Progress Rail */}
        <div className="relative mt-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[21px] right-4 left-4 hidden h-[2px] rounded-full bg-[var(--border-subtle)] md:block"
          >
            <motion.div
              animate={{ scaleX: activeStep / (STEPS.length - 1) }}
              transition={{ duration: 0.34, ease: EASE_OUT }}
              style={{ transformOrigin: "left" }}
              className="h-full w-full rounded-full bg-[var(--accent)]"
            />
          </div>

          <ol className="relative grid gap-4 md:grid-cols-5">
            {STEPS.map((item, idx) => {
              const reached = idx <= activeStep;
              const active = idx === activeStep;
              return (
                <li key={item.step}>
                  <button
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={cn(
                      "flex h-full w-full flex-col gap-3 rounded-[var(--radius-lg)] border p-4 text-left transition-[background-color,border-color,box-shadow,transform] duration-[var(--dur-micro)] ease-[var(--ease-out)]",
                      active
                        ? "-translate-y-0.5 border-[var(--accent-border)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)]"
                        : "border-transparent bg-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]/70"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold tabular-nums transition-colors duration-[var(--dur-micro)]",
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-[0_0_0_4px_rgba(15,122,77,0.12)]"
                            : reached
                              ? "border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                              : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-tertiary)]"
                        )}
                      >
                        {item.step}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-tertiary)] tabular-nums">
                        ~{item.duration}
                      </span>
                    </div>
                    <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                      {item.body}
                    </p>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Live Stage Telemetry Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 shadow-[var(--shadow-xs)]">
          <div className="flex min-w-0 items-center gap-2.5">
            <Terminal className="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <AnimatePresence mode="wait" initial={false}>
              <motion.code
                key={current.step}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                className="truncate font-mono text-[12.5px] text-[var(--text-primary)]"
              >
                {current.command}
              </motion.code>
            </AnimatePresence>
          </div>
          <span className="shrink-0 rounded-full bg-[var(--accent-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)] tabular-nums">
            Stage {current.step} of {STEPS.length}
          </span>
        </div>
      </div>
    </section>
  );
}
