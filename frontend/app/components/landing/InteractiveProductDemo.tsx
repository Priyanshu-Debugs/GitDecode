"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FileCode2, ShieldCheck, Activity, ArrowUpRight, GitBranch } from "lucide-react";
import { EASE_OUT } from "../MotionPrimitives";
import { cn } from "@/lib/utils";

type DemoKey = "qa" | "blast" | "report";

const DEMOS: {
  key: DemoKey;
  label: string;
  agentLabel: string;
  question: string;
  trace: string;
  answerTitle: string;
  answerBody: string;
  lines: { file: string; detail: string; badge: string; tone?: "warn" | "ok" | "neutral" }[];
}[] = [
  {
    key: "qa",
    label: "Ask a question",
    agentLabel: "Code QA Agent",
    question: "Which service handles retry backoff when a Stripe webhook fails?",
    trace: "Supervisor → Code QA Agent · 2-hop BFS traversal",
    answerTitle: "Webhook retry logic is managed by the Inngest worker queue",
    answerBody:
      "Incoming webhook events are verified synchronously, then dispatched to processStripeEvent with exponential backoff (up to 4 attempts) before alerting operations.",
    lines: [
      { file: "src/workers/stripe.ts:41–68", detail: "processStripeEvent retry config", badge: "Depth 0", tone: "ok" },
      { file: "src/lib/inngest.ts:12–29", detail: "Shared queue client & timeout", badge: "Depth 1", tone: "neutral" },
      { file: "src/alerts/notify.ts:19–33", detail: "Dead-letter escalation hook", badge: "Depth 2", tone: "neutral" },
    ],
  },
  {
    key: "blast",
    label: "Trace blast radius",
    agentLabel: "Blast Radius Agent",
    question: "What breaks if I rename the InvoiceStatus enum in schema.ts?",
    trace: "Supervisor → Blast Radius Agent · 3-hop downstream scan",
    answerTitle: "High impact: 11 modules reference InvoiceStatus across 3 hops",
    answerBody:
      "Direct consumers include billing mutations and API response serializers. Updating the enum requires synchronized migrations and webhook payload guards.",
    lines: [
      { file: "src/billing/mutations.ts", detail: "3 direct write paths", badge: "1 hop", tone: "warn" },
      { file: "src/api/invoices/route.ts", detail: "Serialized REST contract", badge: "2 hops", tone: "warn" },
      { file: "src/emails/receipt.tsx", detail: "Status-to-copy formatter", badge: "3 hops", tone: "neutral" },
    ],
  },
  {
    key: "report",
    label: "Inspect audit report",
    agentLabel: "Report Orchestrator",
    question: "Generate an architecture audit for engineering onboarding.",
    trace: "Planner → Orchestrator → 6 parallel section workers → Reducer",
    answerTitle: "Codebase Architecture Audit (A4 PDF ready)",
    answerBody:
      "Automatically classifies the repository, drafts structured sections with real module excerpts, embeds Mermaid diagrams, and exports as a clean printable PDF.",
    lines: [
      { file: "Section 1 · System Overview", detail: "Service boundaries & runtime stack", badge: "Included", tone: "ok" },
      { file: "Section 3 · Dependency Topology", detail: "Auto-generated Mermaid graph", badge: "Included", tone: "ok" },
      { file: "Section 6 · Risk Hotspots", detail: "High fan-in modules & test gaps", badge: "Included", tone: "ok" },
    ],
  },
];

export function InteractiveProductDemo() {
  const [selected, setSelected] = useState<DemoKey>("qa");
  const demo = DEMOS.find((d) => d.key === selected) || DEMOS[0];

  return (
    <section className="bg-[var(--bg-surface)] py-20 sm:py-24">
      <div className="gd-container">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.48, ease: EASE_OUT }}
            className="max-w-[580px]"
          >
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] font-semibold tracking-[-0.028em] text-[var(--text-primary)]">
              Multi-agent workflows routed by intent.
            </h2>
            <p className="mt-4 text-[16.5px] leading-[1.6] text-[var(--text-secondary)]">
              A stateful LangGraph supervisor sends every prompt to the right
              specialist—Q&amp;A, graph visualization, blast radius, or report
              generation.
            </p>
          </motion.div>

          <div
            role="tablist"
            aria-label="Workflow demos"
            className="inline-flex flex-wrap gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 shadow-[var(--shadow-xs)]"
          >
            {DEMOS.map((item) => {
              const active = item.key === selected;
              return (
                <button
                  key={item.key}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setSelected(item.key)}
                  className={cn(
                    "relative rounded-[var(--radius-xs)] px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-[var(--dur-micro)]",
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="workflow-demo-tab"
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="absolute inset-0 rounded-[var(--radius-xs)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="mt-10 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)]"
        >
          {/* Live LangGraph Router Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3.5 text-[12px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-primary)] shadow-[var(--shadow-xs)]">
                Prompt
              </span>
              <span className="h-px w-4 bg-[var(--accent)]" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-2.5 py-1 font-semibold text-[var(--accent)]">
                <GitBranch className="size-3" aria-hidden="true" />
                Supervisor
              </span>
              <span className="h-px w-4 bg-[var(--accent)]" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-1.5">
                {DEMOS.map((item) => {
                  const active = item.key === selected;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSelected(item.key)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 font-medium transition-[background-color,border-color,color,box-shadow] duration-[var(--dur-micro)]",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-[var(--shadow-xs)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-tertiary)] hover:border-[var(--border-default)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      {item.agentLabel}
                    </button>
                  );
                })}
              </div>
            </div>
            <span className="font-mono text-[11px] text-[var(--text-tertiary)]" translate="no">
              acme/payments-api
            </span>
          </div>

          <div className="p-6 sm:p-8">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={demo.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="grid gap-8 lg:grid-cols-[1.1fr_1fr]"
              >
                <div className="flex flex-col gap-4">
                  <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/75 px-4 py-3 text-[14px] font-medium text-[var(--text-primary)]">
                    {demo.question}
                  </div>
                  <div className="inline-flex w-fit items-center gap-2 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)]">
                    {selected === "blast" ? (
                      <Activity className="size-3.5 text-[var(--status-warning)]" aria-hidden="true" />
                    ) : selected === "report" ? (
                      <ShieldCheck className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                    ) : (
                      <FileCode2 className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                    )}
                    {demo.trace}
                  </div>
                  <div>
                    <h3 className="text-[17.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                      {demo.answerTitle}
                    </h3>
                    <p className="mt-2 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                      {demo.answerBody}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-center gap-2.5">
                  <div className="text-[12px] font-semibold text-[var(--text-tertiary)]">
                    Grounded evidence
                  </div>
                  {demo.lines.map((line, i) => (
                    <motion.div
                      key={line.file}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, delay: i * 0.05, ease: EASE_OUT }}
                      className="group flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 transition-[border-color,background-color,box-shadow,transform] duration-[var(--dur-micro)] hover:-translate-y-px hover:border-[var(--border-default)] hover:bg-[var(--bg-surface)] hover:shadow-[var(--shadow-sm)]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[12px] font-medium text-[var(--text-primary)]">
                          {line.file}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                          {line.detail}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-xs)] border px-2 py-0.5 text-[11px] font-medium tabular-nums",
                          line.tone === "warn"
                            ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                            : line.tone === "ok"
                              ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]"
                              : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                        )}
                      >
                        {line.badge}
                        <ArrowUpRight className="size-3 transition-transform duration-[var(--dur-micro)] group-hover:translate-x-px group-hover:-translate-y-px" aria-hidden="true" />
                      </span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
