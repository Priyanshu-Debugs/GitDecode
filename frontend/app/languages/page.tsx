"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { PageHeroBlueprint } from "../components/blueprint/PageHeroBlueprint";
import { ScrollReveal } from "../components/blueprint/ScrollReveal";
import { TypewriterHeading } from "../components/blueprint/TypewriterHeading";
import { ScrambleLabel } from "../components/blueprint/ScrambleLabel";
import { EyebrowChip } from "../components/blueprint/BlueprintPrimitives";
import { ClosingCta } from "../components/landing/ClosingCta";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Ecosystem = "all" | "web" | "systems" | "jvm" | "mobile";

interface LanguageSpec {
  name: string;
  mono: string;
  ext: string;
  ecosystem: Exclude<Ecosystem, "all">;
  ecosystemLabel: string;
  grammar: string;
  symbols: string;
  edges: string;
}

const LANGUAGES: LanguageSpec[] = [
  {
    name: "TypeScript",
    mono: "TS",
    ext: ".ts / .tsx",
    ecosystem: "web",
    ecosystemLabel: "Web & Full-Stack",
    grammar: "tree-sitter-typescript",
    symbols: "Interfaces, types, functions, classes, React components",
    edges: "IMPORTS · CALLS · HAS_METHOD · EXTENDS",
  },
  {
    name: "JavaScript",
    mono: "JS",
    ext: ".js / .jsx",
    ecosystem: "web",
    ecosystemLabel: "Web & Full-Stack",
    grammar: "tree-sitter-javascript",
    symbols: "Modules, functions, classes, arrow exports, routes",
    edges: "IMPORTS · CALLS · HAS_METHOD",
  },
  {
    name: "Python",
    mono: "PY",
    ext: ".py",
    ecosystem: "web",
    ecosystemLabel: "Web & Full-Stack",
    grammar: "tree-sitter-python",
    symbols: "Classes, functions, async defs, decorators, FastAPI routes",
    edges: "IMPORTS · CALLS · HAS_METHOD · INHERITS",
  },
  {
    name: "Go",
    mono: "GO",
    ext: ".go",
    ecosystem: "systems",
    ecosystemLabel: "Systems & Native",
    grammar: "tree-sitter-go",
    symbols: "Packages, structs, interfaces, receiver methods, funcs",
    edges: "IMPORTS · CALLS · HAS_METHOD",
  },
  {
    name: "Rust",
    mono: "RS",
    ext: ".rs",
    ecosystem: "systems",
    ecosystemLabel: "Systems & Native",
    grammar: "tree-sitter-rust",
    symbols: "Structs, enums, traits, impl blocks, pub functions",
    edges: "IMPORTS · CALLS · HAS_METHOD · IMPLS",
  },
  {
    name: "C++",
    mono: "C++",
    ext: ".cpp / .h",
    ecosystem: "systems",
    ecosystemLabel: "Systems & Native",
    grammar: "tree-sitter-cpp",
    symbols: "Classes, namespaces, templates, member functions",
    edges: "INCLUDES · CALLS · HAS_METHOD · INHERITS",
  },
  {
    name: "Java",
    mono: "JV",
    ext: ".java",
    ecosystem: "jvm",
    ecosystemLabel: "JVM & Scripting",
    grammar: "tree-sitter-java",
    symbols: "Packages, classes, interfaces, methods, annotations",
    edges: "IMPORTS · CALLS · HAS_METHOD · EXTENDS",
  },
  {
    name: "Ruby",
    mono: "RB",
    ext: ".rb",
    ecosystem: "jvm",
    ecosystemLabel: "JVM & Scripting",
    grammar: "tree-sitter-ruby",
    symbols: "Modules, classes, methods, mixins",
    edges: "REQUIRES · CALLS · HAS_METHOD",
  },
  {
    name: "PHP",
    mono: "PH",
    ext: ".php",
    ecosystem: "jvm",
    ecosystemLabel: "JVM & Scripting",
    grammar: "tree-sitter-php",
    symbols: "Namespaces, classes, traits, methods, functions",
    edges: "USES · CALLS · HAS_METHOD",
  },
  {
    name: "Swift",
    mono: "SW",
    ext: ".swift",
    ecosystem: "mobile",
    ecosystemLabel: "Mobile",
    grammar: "tree-sitter-swift",
    symbols: "Structs, classes, protocols, extensions, funcs",
    edges: "IMPORTS · CALLS · HAS_METHOD · CONFORMS",
  },
];

const ECOSYSTEM_TABS: { id: Ecosystem; label: string; count: number }[] = [
  { id: "all", label: "All", count: LANGUAGES.length },
  { id: "web", label: "Web & Full-Stack", count: LANGUAGES.filter((l) => l.ecosystem === "web").length },
  { id: "systems", label: "Systems & Native", count: LANGUAGES.filter((l) => l.ecosystem === "systems").length },
  { id: "jvm", label: "JVM & Scripting", count: LANGUAGES.filter((l) => l.ecosystem === "jvm").length },
  { id: "mobile", label: "Mobile", count: LANGUAGES.filter((l) => l.ecosystem === "mobile").length },
];

const BANDS: { id: Exclude<Ecosystem, "all">; title: string; desc: string }[] = [
  {
    id: "web",
    title: "Web & Full-Stack",
    desc: "Frontend apps, Node services, and Python APIs unified into cross-file call chains.",
  },
  {
    id: "systems",
    title: "Systems & Native",
    desc: "Compiled services, CLIs, and engines with explicit struct, trait, and include edges.",
  },
  {
    id: "jvm",
    title: "JVM & Scripting",
    desc: "Enterprise backends and dynamic monoliths indexed without brittle regex chunking.",
  },
  {
    id: "mobile",
    title: "Mobile",
    desc: "Native iOS codebases mapped by protocols, structs, extensions, and call sites.",
  },
];

export default function LanguagesPage() {
  const [filter, setFilter] = useState<Ecosystem>("all");
  const visibleBands = filter === "all" ? BANDS : BANDS.filter((b) => b.id === filter);

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <Navbar />
      <main id="main-content" className="flex-1 pt-[var(--navbar-height)]">
        {/* Emerald-wash hero with live 3D isometric keyboard */}
        <PageHeroBlueprint
          eyebrow="Languages"
          eyebrowTone="green"
          titleLines={["Every language,", "one AST graph."]}
          subtitle="GitDecode parses 10 core programming languages using Tree-sitter grammars into a unified PostgreSQL JSONB dependency graph — no lossy embeddings."
          figure="keyboard"
          keyboardMode="languages"
          activeKeyLabel="LANGS"
          figureLabel="LANGS"
          edgeFill="#FFFFFF"
          actions={
            <>
              <Button size="lg" className="gf-pill gf-arrow-link" render={<Link href="/auth/sign-in" />}>
                Index a repository
                <ArrowRight className="gf-arrow-icon size-4" aria-hidden="true" />
              </Button>
              <Button variant="outline" size="lg" className="gf-pill bg-white/80" render={<Link href="/how-it-works" />}>
                See AST pipeline
              </Button>
            </>
          }
        />

        {/* All 10 Languages Overview — 3-column dashed hairline grid */}
        <section id="all" className="bg-white pt-18 pb-16 sm:pt-22">
          <div className="mx-auto max-w-[1156px] px-4 sm:px-8">
            <ScrollReveal>
              <EyebrowChip>
                <ScrambleLabel text="10 grammars supported" hoverScramble />
              </EyebrowChip>
            </ScrollReveal>
            <TypewriterHeading
              text="Unified symbol & edge extraction."
              className="mt-4 text-[clamp(1.75rem,3vw,2.15rem)] leading-[1.18] font-normal tracking-[-0.03em] text-[#062314]"
            />
            <ScrollReveal delay={0.06}>
              <p className="mt-3 max-w-[540px] text-[15.5px] leading-[1.58] text-[rgba(6,35,20,0.58)]">
                Every file is parsed directly into files, classes, functions,
                methods, and import edges so multi-language repos connect in one
                graph.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.1} className="mt-10 border-t border-b border-dashed border-[rgba(6,35,20,0.14)]">
              <ul className="grid grid-cols-1 divide-y divide-dashed divide-[rgba(6,35,20,0.12)] sm:grid-cols-2 lg:grid-cols-3">
                {LANGUAGES.map((lang) => (
                  <li key={lang.name} className="flex border-dashed border-[rgba(6,35,20,0.12)] sm:odd:border-r lg:border-r lg:[&:nth-child(3n)]:border-r-0">
                    <a
                      href={`#eco-${lang.ecosystem}`}
                      onClick={() => setFilter("all")}
                      className="gf-arrow-link grid flex-1 grid-cols-[28px_minmax(0,1fr)_auto_16px] items-center gap-3 px-5 py-4 transition-colors duration-[180ms] hover:bg-[rgba(17,141,79,0.06)] active:bg-[rgba(17,141,79,0.1)]"
                    >
                      <span className="grid size-7 place-items-center rounded-[2px] bg-[rgba(6,35,20,0.06)] font-mono text-[10.5px] font-medium text-[#062314]">
                        {lang.mono}
                      </span>
                      <span className="truncate text-[15.5px] font-normal text-[#062314]">
                        {lang.name}
                      </span>
                      <span className="inline-flex h-6 items-center rounded-[2px] border border-dashed border-[rgba(6,35,20,0.28)] bg-white px-2 font-mono text-[11.5px] text-[rgba(6,35,20,0.68)]">
                        {lang.ext}
                      </span>
                      <ArrowUpRight className="gf-arrow-diag size-4 text-[rgba(6,35,20,0.4)]" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </ScrollReveal>
          </div>
        </section>

        {/* Sticky Ecosystem Filter Bar */}
        <div className="sticky top-[var(--navbar-height)] z-20 border-t border-b border-dashed border-[rgba(6,35,20,0.14)] bg-white/92 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1156px] items-center gap-1.5 overflow-x-auto px-4 py-3 sm:px-8">
            <div role="tablist" aria-label="Filter languages by ecosystem" className="inline-flex items-center gap-1 rounded-[2px] bg-[rgba(6,35,20,0.05)] p-1">
              {ECOSYSTEM_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      "gf-pill inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[2px] px-3 font-mono text-[12px] whitespace-nowrap",
                      active
                        ? "bg-[#118D4F] text-white"
                        : "text-[rgba(6,35,20,0.65)] hover:bg-white hover:text-[#062314]"
                    )}
                  >
                    {tab.label}
                    <span className={cn("tabular-nums", active ? "text-[#C9F5DE]" : "text-[rgba(6,35,20,0.4)]")}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Ecosystem Bands (264px left heading + dashed-ruled 2-col right grid) */}
        <section className="bg-white pb-16">
          <div className="mx-auto max-w-[1156px] px-4 sm:px-8">
            {visibleBands.map((band) => {
              const rows = LANGUAGES.filter((l) => l.ecosystem === band.id);
              return (
                <div
                  key={band.id}
                  id={`eco-${band.id}`}
                  className="grid border-b border-dashed border-[rgba(6,35,20,0.14)] md:grid-cols-[264px_minmax(0,1fr)]"
                >
                  <div className="py-8 pr-6 md:py-9">
                    <h2 className="text-[20px] leading-[1.2] font-normal tracking-[-0.025em] text-[#062314]">
                      {band.title}
                    </h2>
                    <p className="mt-2 text-[13.5px] leading-[1.55] text-[rgba(6,35,20,0.56)]">
                      {band.desc}
                    </p>
                  </div>

                  <ul className="grid grid-cols-1 border-t border-dashed border-[rgba(6,35,20,0.14)] md:grid-cols-2 md:border-t-0 md:border-l">
                    {rows.map((lang, idx) => (
                      <li
                        key={lang.name}
                        className={cn(
                          "flex flex-col gap-3 p-6 transition-colors duration-[180ms] hover:bg-[rgba(17,141,79,0.04)]",
                          idx > 0 && "border-t border-dashed border-[rgba(6,35,20,0.12)] md:border-t-0",
                          idx >= 2 && "md:border-t md:border-dashed md:border-[rgba(6,35,20,0.12)]",
                          idx % 2 === 1 && "md:border-l md:border-dashed md:border-[rgba(6,35,20,0.12)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-7 place-items-center rounded-[2px] bg-[#062314] font-mono text-[10.5px] font-medium text-[#4DEA9C]">
                              {lang.mono}
                            </span>
                            <h3 className="text-[16.5px] font-medium text-[#062314]">
                              {lang.name}
                            </h3>
                          </div>
                          <span className="inline-flex h-6 items-center rounded-[2px] border border-dashed border-[rgba(6,35,20,0.28)] bg-white px-2 font-mono text-[11px] text-[#062314]">
                            {lang.ext}
                          </span>
                        </div>
                        <p className="text-[13.5px] leading-[1.55] text-[rgba(6,35,20,0.62)]">
                          {lang.symbols}
                        </p>
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[rgba(6,35,20,0.12)] pt-3 font-mono text-[10.5px]">
                          <span className="text-[#118D4F]">{lang.edges}</span>
                          <span className="text-[rgba(6,35,20,0.45)]">{lang.grammar}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <ClosingCta />
      </main>
      <Footer />
    </div>
  );
}
