"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EyebrowChip } from "../blueprint/BlueprintPrimitives";
import { MorphingBlueprintFigure } from "../blueprint/MorphingBlueprintFigure";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ScrollReveal } from "../blueprint/ScrollReveal";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    id: "map",
    title: "One map of the code",
    body: "Tree-sitter parses files, classes, functions, methods, and routes into an explicit AST graph stored in PostgreSQL JSONB — no lossy chunking.",
    meta: "AST symbols · IMPORTS · CALLS · HAS_METHOD",
    variant: "cube" as const,
  },
  {
    id: "proof",
    title: "Answers with proof",
    body: "Every question traverses 2 hops via breadth-first search and returns answers grounded in exact file paths, line ranges, and full source context.",
    meta: "Depth 0 full source · Depth 1 callers · Depth 2 signatures",
    variant: "sphere" as const,
  },
  {
    id: "break",
    title: "See what breaks",
    body: "Walk up to 3 hops downstream before editing a shared module so you know every route, worker, and serializer affected by your change.",
    meta: "3-hop transitive blast radius · risk hotspot ranking",
    variant: "wave" as const,
  },
];

/**
 * Sticky 3-band scroll-spy split (`#features`).
 * Desktop (`lg+`) pins the inner frame while scrolling through 3 equal bands
 * to advance `One map of the code` -> `Answers with proof` -> `See what breaks`.
 * Mobile and `prefers-reduced-motion` degrade cleanly to click-only switching.
 */
export function HowItWorksSplit() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [snapKey, setSnapKey] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const activeIdxRef = useRef(0);
  const current = STEPS[activeIdx];

  useEffect(() => {
    activeIdxRef.current = activeIdx;
  }, [activeIdx]);

  useEffect(() => {
    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;

    const updateFromScroll = () => {
      rafId = 0;
      const track = trackRef.current;
      if (!track || window.innerWidth < 1024 || mqReduce.matches) return;

      const rect = track.getBoundingClientRect();
      const stickyTop = 64;
      const viewportBand = Math.max(360, window.innerHeight - stickyTop);
      const scrollable = Math.max(1, rect.height - viewportBand);
      const raw = (stickyTop - rect.top) / scrollable;
      const progress = Math.max(0, Math.min(1, raw));

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleY(${progress.toFixed(3)})`;
      }

      const nextIdx = progress < 0.34 ? 0 : progress < 0.67 ? 1 : 2;
      if (nextIdx !== activeIdxRef.current) {
        activeIdxRef.current = nextIdx;
        setActiveIdx(nextIdx);
        setSnapKey((k) => k + 1);
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateFromScroll);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleSelect = (idx: number) => {
    if (idx !== activeIdx) {
      activeIdxRef.current = idx;
      setActiveIdx(idx);
      setSnapKey((k) => k + 1);
    }

    const track = trackRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (track && window.innerWidth >= 1024 && !reduced) {
      const rect = track.getBoundingClientRect();
      const trackTop = rect.top + window.scrollY;
      const stickyTop = 64;
      const viewportBand = Math.max(360, window.innerHeight - stickyTop);
      const scrollable = Math.max(1, rect.height - viewportBand);
      const targetProgress = idx === 0 ? 0.08 : idx === 1 ? 0.5 : 0.92;
      window.scrollTo({
        top: trackTop - stickyTop + scrollable * targetProgress,
        behavior: "smooth",
      });
    }
  };

  return (
    <section
      id="features"
      className="border-b border-dashed border-[rgba(6,35,20,0.12)] bg-white"
    >
      <div ref={trackRef} className="lg:min-h-[1560px]">
        <div className="py-20 sm:py-24 lg:sticky lg:top-[var(--navbar-height)] lg:flex lg:min-h-[calc(100dvh-var(--navbar-height))] lg:items-center lg:py-12">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-8">
            <ScrollReveal>
              <div className="flex items-center justify-between gap-4">
                <EyebrowChip>
                  <ScrambleLabel text="How it works" hoverScramble />
                </EyebrowChip>
                <span className="hidden font-mono text-[11px] text-[rgba(6,35,20,0.45)] lg:inline tabular-nums">
                  step 0{activeIdx + 1} / 03
                </span>
              </div>
            </ScrollReveal>

            <div className="mt-10 grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
              {/* Left: 3 Step Strips with thin vertical progress rail */}
              <div className="relative flex flex-col lg:pl-6">
                {/* Desktop blueprint scroll progress rail */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 left-0 hidden w-[2px] bg-[rgba(6,35,20,0.08)] lg:block"
                >
                  <div
                    ref={progressRef}
                    className="h-full w-full origin-top bg-[#118D4F]"
                    style={{ transform: "scaleY(0)" }}
                  />
                </div>

                {STEPS.map((step, idx) => {
                  const active = idx === activeIdx;
                  return (
                    <div
                      key={step.id}
                      className="border-b border-dashed border-[rgba(6,35,20,0.14)] py-6 first:pt-0 last:border-b-0"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelect(idx)}
                        aria-expanded={active}
                        className="group w-full origin-left text-left transition-transform duration-[120ms] active:scale-[0.97]"
                      >
                        <h2
                          key={`${step.id}-${active ? "on" : "off"}`}
                          className={cn(
                            "inline-block rounded-[2px] px-2.5 py-1 text-[clamp(1.65rem,2.8vw,2.2rem)] leading-[1.15] font-normal tracking-[-0.03em] transition-[background-color,color] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
                            active
                              ? "gf-h2-on-in gf-in bg-[#118D4F] text-white"
                              : "bg-transparent text-[rgba(6,35,20,0.38)] group-hover:text-[#062314]"
                          )}
                        >
                          {step.title}
                        </h2>
                      </button>

                      <div
                        className="grid transition-[grid-template-rows,opacity] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          gridTemplateRows: active ? "1fr" : "0fr",
                          opacity: active ? 1 : 0,
                        }}
                      >
                        <div className="overflow-hidden">
                          <p className="mt-4 max-w-[490px] pl-2.5 text-[16px] leading-[1.58] text-[#16211B]">
                            {step.body}
                          </p>
                          <div className="mt-3 pl-2.5 font-mono text-[12px] text-[#118D4F]">
                            {step.meta}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="mt-4 pl-2.5">
                  <Link
                    href="/how-it-works"
                    className="gf-arrow-link inline-flex items-center gap-1.5 font-mono text-[13px] font-medium text-[#062314] underline decoration-dashed decoration-[rgba(6,35,20,0.35)] underline-offset-4 transition-colors hover:text-[#118D4F] hover:decoration-[#118D4F]"
                  >
                    Read the pipeline docs
                    <ArrowRight className="gf-arrow-icon size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Right: 420×420 L-Bracketed Blueprint Frame with cornerGlitch + Morphing 120-Segment 3D Figure */}
              <ScrollReveal delay={0.08}>
                <div className="relative mx-auto flex aspect-square w-full max-w-[420px] flex-col items-center justify-center border border-dashed border-[rgba(6,35,20,0.16)] bg-[#F5F7F6] p-6">
                  {/* 4 × 20px SVG L-bracket corners with cornerGlitch on snap */}
                  <div key={snapKey} aria-hidden="true" className="pointer-events-none absolute inset-0">
                    <svg width="20" height="20" viewBox="0 0 20 20" className="gf-corner-snap absolute -top-px -left-px">
                      <path d="M19.25 0.75H0.75V19.25" fill="none" stroke="#118D4F" strokeWidth="1.5" />
                    </svg>
                    <svg width="20" height="20" viewBox="0 0 20 20" className="gf-corner-snap-tr absolute -top-px -right-px">
                      <path d="M0.75 0.75H19.25V19.25" fill="none" stroke="#118D4F" strokeWidth="1.5" />
                    </svg>
                    <svg width="20" height="20" viewBox="0 0 20 20" className="gf-corner-snap-bl absolute -bottom-px -left-px">
                      <path d="M0.75 0.75V19.25H19.25" fill="none" stroke="#118D4F" strokeWidth="1.5" />
                    </svg>
                    <svg width="20" height="20" viewBox="0 0 20 20" className="gf-corner-snap absolute -right-px -bottom-px">
                      <path d="M19.25 0.75V19.25H0.75" fill="none" stroke="#118D4F" strokeWidth="1.5" />
                    </svg>
                  </div>

                  <span className="absolute top-3.5 left-4 font-mono text-[11px] text-[rgba(6,35,20,0.48)]">
                    [ {current.id.toUpperCase()} ]
                  </span>
                  <span className="absolute top-3.5 right-4 font-mono text-[11px] text-[#118D4F]">
                    LIVE 3D
                  </span>

                  <MorphingBlueprintFigure
                    stepIndex={activeIdx}
                    className="h-full w-full max-w-[320px] cursor-crosshair"
                  />

                  <div className="mt-1 rounded-[2px] border border-dashed border-[rgba(6,35,20,0.22)] bg-white px-3 py-1.5 font-mono text-[11px] text-[#062314]">
                    {current.meta}
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
