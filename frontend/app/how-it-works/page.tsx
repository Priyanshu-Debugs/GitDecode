"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  GitBranch,
  Network,
  Compass,
  Workflow,
  Radio,
  ArrowRight,
  ChevronRight,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { howItWorksData } from "../lib/howItWorksData";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeroBlueprint } from "../components/blueprint/PageHeroBlueprint";
import { ScrollReveal } from "../components/blueprint/ScrollReveal";
import { TypewriterHeading } from "../components/blueprint/TypewriterHeading";
import { ClosingCta } from "../components/landing/ClosingCta";
import { EASE_OUT } from "../components/MotionPrimitives";
import { cn } from "@/lib/utils";

const STEP_ICONS = [GitBranch, Network, Compass, Workflow, Radio];

const AGENT_ROUTES = [
  { name: "Code Q&A", role: "Depth-stratified answers with line-accurate citations" },
  { name: "Visualizer", role: "Subsets graph nodes and edges for interactive exploration" },
  { name: "Blast Radius", role: "Traces downstream dependents up to 3 hops" },
  { name: "Repo Summary", role: "File counts, module distribution, and language metrics" },
  { name: "Guardrail", role: "Filters off-topic or malformed prompts safely" },
];

export default function HowItWorksPage() {
  const [activeId, setActiveId] = useState<number>(1);
  const activeStep =
    howItWorksData.steps.find((s) => s.id === activeId) || howItWorksData.steps[0];
  const ActiveIcon = STEP_ICONS[activeStep.id - 1] || GitBranch;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-surface)]">
      <Navbar />
      <main id="main-content" className="flex-1 pt-[var(--navbar-height)]">
        {/* Emerald Wash Hero with 3D Isometric Keyboard (PIPELINE key highlighted) */}
        <PageHeroBlueprint
          eyebrow="Architecture"
          titleLines={["From repository URL to", "structured understanding."]}
          subtitle="GitDecode replaces lossy vector chunking with Tree-sitter AST graphs, deterministic breadth-first traversal, and stateful multi-agent routing."
          figure="keyboard"
          activeKeyLabel="PIPELINE"
          figureLabel="PIPELINE"
          edgeFill="#F5F7F6"
          actions={
            <>
              <Button size="lg" className="gf-pill gf-arrow-link" render={<Link href="/auth/sign-in" />}>
                Analyze a repository
                <ArrowRight className="gf-arrow-icon size-4" aria-hidden="true" />
              </Button>
              <Button variant="outline" size="lg" className="gf-pill bg-white/80" render={<Link href="/security" />}>
                Security overview
              </Button>
            </>
          }
        />

        {/* Interactive 5-Step Architecture Explorer */}
        <section className="bg-[var(--bg-canvas)] py-16 sm:py-20">
          <div className="gd-container">
            <TypewriterHeading
              text="The 5-stage indexing and query pipeline"
              className="text-[clamp(1.5rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
            />
            <ScrollReveal delay={0.06}>
              <p className="mt-2 max-w-[600px] text-[15px] text-[var(--text-secondary)]">
                Select any stage to inspect its inputs, tooling, and runtime output.
              </p>
            </ScrollReveal>

            <div className="mt-10 grid gap-6 lg:grid-cols-[320px_1fr]">
              {/* Left Step List */}
              <div
                role="tablist"
                aria-label="Pipeline stages"
                className="flex flex-col gap-2"
              >
                {howItWorksData.steps.map((step) => {
                  const active = step.id === activeId;
                  return (
                    <button
                      key={step.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setActiveId(step.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-[var(--radius-md)] border p-3.5 text-left transition-[background-color,border-color,box-shadow] duration-[var(--dur-micro)] ease-[var(--ease-out)]",
                        active
                          ? "border-[var(--accent-border)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]"
                          : "border-transparent bg-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]/70"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[12px] font-semibold tabular-nums",
                          active
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        )}
                      >
                        {step.id}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-semibold text-[var(--text-primary)]">
                          {step.title}
                        </div>
                        <div className="truncate text-[12px] text-[var(--text-tertiary)]">
                          {step.headline}
                        </div>
                      </div>
                      <ChevronRight
                        className={cn(
                          "size-4 shrink-0 transition-transform duration-[var(--dur-micro)]",
                          active
                            ? "translate-x-0.5 text-[var(--accent)]"
                            : "text-[var(--text-tertiary)]"
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Right Detail Panel */}
              <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={activeStep.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className="flex flex-col gap-6"
                  >
                    <div className="flex items-start gap-4">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent)]">
                        <ActiveIcon className="size-5" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="text-[12px] font-medium text-[var(--accent)] tabular-nums">
                          Stage {activeStep.id} of {howItWorksData.steps.length}
                        </div>
                        <h3 className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                          {activeStep.title}
                        </h3>
                        <p className="mt-1 text-[14px] font-medium text-[var(--text-secondary)]">
                          {activeStep.headline}
                        </p>
                      </div>
                    </div>

                    <p className="max-w-[68ch] text-[15px] leading-[1.68] text-[var(--text-secondary)]">
                      {activeStep.description}
                    </p>

                    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[#F8F9FA]">
                      <div className="border-b border-[var(--border-subtle)] px-4 py-2 text-[12px] font-medium text-[var(--text-tertiary)]">
                        Pipeline trace
                      </div>
                      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)]">
                        <code>{activeStep.codePreview}</code>
                      </pre>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {activeStep.tech.map((item) => (
                        <Badge key={item} variant="secondary" className="h-6 px-2.5 text-[12px]">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* LangGraph Multi-Agent Routing */}
        <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 sm:py-20">
          <div className="gd-container">
            <div className="max-w-[620px]">
              <TypewriterHeading
                text="Stateful multi-agent orchestration"
                className="text-[clamp(1.5rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
              />
              <ScrollReveal delay={0.06}>
                <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)]">
                  A central LangGraph supervisor classifies developer intent and
                  routes every request to a focused specialist node backed by the
                  repository knowledge graph.
                </p>
              </ScrollReveal>
            </div>

            <div className="mt-10 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--border-subtle)] grid grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-5">
              {AGENT_ROUTES.map((agent) => (
                <div key={agent.name} className="bg-[var(--bg-surface)] p-5">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {agent.name}
                  </div>
                  <p className="mt-2 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                    {agent.role}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-5">
              <div>
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Ready to inspect your own repository?
                </h3>
                <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
                  Sign in with GitHub and map a public codebase for free.
                </p>
              </div>
              <Button render={<Link href="/auth/sign-in" />}>
                Get started
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </section>
        <ClosingCta />
      </main>
      <Footer />
    </div>
  );
}
