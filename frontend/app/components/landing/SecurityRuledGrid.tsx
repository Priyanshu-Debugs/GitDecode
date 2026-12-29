"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { EyebrowChip } from "../blueprint/BlueprintPrimitives";
import { RotatingWireframe } from "../blueprint/RotatingWireframe";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ScrollReveal } from "../blueprint/ScrollReveal";
import { TypewriterHeading } from "../blueprint/TypewriterHeading";

const PILLARS: {
  variant: "sphere" | "helix" | "icosahedron" | "wave";
  title: string;
  description: string;
  delay: number;
}[] = [
  {
    variant: "sphere",
    title: "Browser-only BYOK",
    description:
      "LLM API keys stay in your browser localStorage and exist solely in memory for the duration of a single request.",
    delay: 0,
  },
  {
    variant: "helix",
    title: "No model training",
    description:
      "Your repositories, AST graphs, and conversations are never used to train foundation models.",
    delay: 0.05,
  },
  {
    variant: "icosahedron",
    title: "Tenant-isolated RLS",
    description:
      "Every parsed graph and chat session is partitioned per user UUID inside PostgreSQL row-level security.",
    delay: 0.095,
  },
  {
    variant: "wave",
    title: "TLS 1.3 & JWT auth",
    description:
      "Every API route validates HS256-signed Supabase Bearer tokens and audience claims over encrypted transit.",
    delay: 0.135,
  },
];

export function SecurityRuledGrid() {
  const [hoveredTitle, setHoveredTitle] = useState<string | null>(null);

  return (
    <section
      id="trust"
      className="border-b border-dashed border-[rgba(6,35,20,0.12)] bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <ScrollReveal>
              <EyebrowChip>
                <ScrambleLabel text="Trust" hoverScramble />
              </EyebrowChip>
            </ScrollReveal>
            <TypewriterHeading
              text="Built for private codebases from day one."
              className="mt-4 max-w-[600px] text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.14] font-normal tracking-[-0.03em] text-[#062314]"
            />
            <ScrollReveal delay={0.06}>
              <p className="mt-3 max-w-[490px] text-[15.5px] leading-[1.55] text-[rgba(6,35,20,0.62)]">
                Strict key isolation, JWT verification, and tenant partitioning at
                every layer of the stack.
              </p>
            </ScrollReveal>
          </div>
          <ScrollReveal delay={0.1}>
            <Link
              href="/security"
              className="gf-pill gf-arrow-link inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-dashed border-[rgba(6,35,20,0.28)] px-4 font-mono text-[12.5px] text-[#062314] hover:border-[#118D4F] hover:text-[#118D4F]"
            >
              How we handle security
              <ArrowRight className="gf-arrow-icon size-3.5" aria-hidden="true" />
            </Link>
          </ScrollReveal>
        </div>

        <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12">
          {PILLARS.map((pillar) => (
            <ScrollReveal
              key={pillar.title}
              delay={pillar.delay}
              className="flex flex-col gap-4"
            >
              <div
                onMouseEnter={() => setHoveredTitle(pillar.title)}
                onMouseLeave={() => setHoveredTitle(null)}
                className="flex flex-col gap-4"
              >
                <RotatingWireframe
                  variant={pillar.variant}
                  size={96}
                  speed={0.5}
                  speedBoost={hoveredTitle === pillar.title}
                />
                <h3 className="text-[16px] font-medium tracking-[-0.015em] text-[#062314]">
                  {pillar.title}
                </h3>
                <p className="text-[14px] leading-[1.6] text-[rgba(6,35,20,0.62)]">
                  {pillar.description}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>

        {/* Full-width bottom status anchor strip */}
        <ScrollReveal delay={0.14} className="mt-12">
          <Link
            href="/security"
            className="gf-arrow-link gf-pill flex w-full flex-wrap items-center justify-between gap-3 rounded-[2px] border border-dashed border-[rgba(6,35,20,0.2)] bg-[rgba(6,35,20,0.02)] px-4 py-3 font-mono text-[12.5px] text-[#062314] hover:border-[#118D4F] hover:bg-[#F5FBF7]"
          >
            <span className="font-medium">BYOK Credential Isolation</span>
            <span className="inline-flex items-center gap-2 text-[rgba(6,35,20,0.62)]">
              <span className="size-2 rounded-full bg-[#118D4F]" aria-hidden="true" />
              Zero server key storage
              <ArrowUpRight className="gf-arrow-diag size-3.5 text-[rgba(6,35,20,0.45)]" aria-hidden="true" />
            </span>
          </Link>
        </ScrollReveal>
      </div>
    </section>
  );
}
