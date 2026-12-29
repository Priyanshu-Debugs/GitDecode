"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, ChevronDown, GitFork } from "lucide-react";
import { useAuth } from "@/app/lib/useAuth";
import { CornerBrackets, EyebrowChip } from "../blueprint/BlueprintPrimitives";
import { EmeraldCanvas, MathSymbolField, HeroPixelEdge } from "../blueprint/EmeraldCanvas";
import { ScrollReveal } from "../blueprint/ScrollReveal";
import { TypewriterHeading } from "../blueprint/TypewriterHeading";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ProviderIcon } from "../ProviderIcon";
import { HeroProductStage } from "./HeroProductStage";
import { cn } from "@/lib/utils";

const WORKS_WITH = [
  { id: "google", label: "Gemini" },
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Claude" },
  { id: "groq", label: "Groq" },
];

const HERO_STATS = [
  { value: "10+", label: "Languages via Tree-sitter" },
  { value: "3-hop", label: "Deterministic blast radius" },
  { value: "<60s", label: "Repository indexing" },
];

const QUICK_REPOS = [
  { label: "vercel/next.js", sub: "Full-stack React framework", url: "https://github.com/vercel/next.js" },
  { label: "tiangolo/fastapi", sub: "Python API framework", url: "https://github.com/fastapi/fastapi" },
  { label: "langgraph/langgraph", sub: "Stateful agent runtime", url: "https://github.com/langchain-ai/langgraph" },
  { label: "tree-sitter/tree-sitter", sub: "Incremental AST parser", url: "https://github.com/tree-sitter/tree-sitter" },
];

export function HeroSection() {
  const [repoUrl, setRepoUrl] = useState("");
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { user } = useAuth(false);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const navigateWithUrl = (url: string) => {
    const target = user ? "/dashboard" : "/auth/sign-in";
    const href = url ? `${target}?prefill=${encodeURIComponent(url)}` : target;
    router.push(href);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = repoUrl.trim();
    if (trimmed && !/^https?:\/\/github\.com\/[^/\s]+\/[^/\s]+/i.test(trimmed)) {
      setError("Enter a valid GitHub repository URL, e.g. https://github.com/vercel/next.js");
      return;
    }
    setError("");
    navigateWithUrl(trimmed);
  };

  return (
    <>
      {/* ── Full-Viewport Animated Canvas Emerald Hero ── */}
      <section className="gf-hero-scope relative flex h-svh max-h-[940px] min-h-[520px] w-full flex-col justify-between overflow-hidden pt-[var(--navbar-height)]">
        <EmeraldCanvas />
        <MathSymbolField />
        {/* Soft white top wash so dark logo and dashed nav boxes stay crisp at scrollY=0 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 left-0 z-[2] h-[112px]"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.28) 46%, rgba(255,255,255,0) 100%)",
          }}
        />

        <div className="relative z-10 mx-auto my-auto flex w-full max-w-[1160px] flex-col items-center justify-center px-4 py-3 text-center sm:px-8">
          {/* Signature Two-Line #062314 Highlight Strips with RGB Chromatic Glitch */}
          <h1 className="flex flex-col items-center gap-1.5 text-[clamp(1.75rem,3.6vw,3.1rem)] leading-[1.12] font-normal tracking-[-0.032em]">
            <ScrollReveal as="span" immediate delay={0.04} className="inline-block">
              <span
                className="gf-hero-line-on-in inline-block"
                style={{ ["--d" as string]: "0.04s" }}
              >
                Shared context of codebase
              </span>
            </ScrollReveal>
            <ScrollReveal as="span" immediate delay={0.1} className="inline-block">
              <span
                className="gf-hero-line-on-in inline-block"
                style={{ ["--d" as string]: "0.1s" }}
              >
                for engineers and AI agents
              </span>
            </ScrollReveal>
          </h1>

          {/* CTA Row */}
          <ScrollReveal immediate delay={0.16}>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 lg:mt-5">
              <Link
                href={user ? "/dashboard" : "/auth/sign-in"}
                className="gf-pill gf-arrow-link inline-flex h-10 items-center gap-2 rounded-[2px] bg-white px-5 text-[15px] font-medium tracking-[-0.01em] text-[#062314] hover:bg-[#86F2BD]"
              >
                Try for free
                <ArrowRight className="gf-arrow-icon size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/how-it-works"
                className="gf-pill inline-flex h-10 items-center rounded-[2px] border border-white/35 bg-[rgba(6,35,20,0.28)] px-5 text-[15px] font-medium tracking-[-0.01em] text-white backdrop-blur-sm hover:border-white/70 hover:bg-[rgba(6,35,20,0.48)]"
              >
                See how it works
              </Link>
            </div>
            <p className="mt-3 font-mono text-[12px] text-white/80">
              Free plan, no card
            </p>
          </ScrollReveal>

          {/* Dashed Prompt/Setup Bar with Upward Caret Dropdown */}
          <ScrollReveal immediate delay={0.24} className="w-full max-w-[560px]">
          <div ref={menuRef} className="relative mt-6 w-full lg:mt-5">
            {menuOpen && (
              <div
                role="menu"
                className="absolute bottom-full left-1/2 z-40 mb-2 w-[min(300px,90vw)] -translate-x-1/2 rounded-[2px] border border-[#C7DBD0] bg-white p-2 text-left shadow-[0_18px_48px_-16px_rgba(6,35,20,0.3)]"
              >
                <div className="px-2.5 py-1.5 font-mono text-[10.5px] tracking-[0.06em] text-[rgba(6,35,20,0.48)] uppercase">
                  Try a sample repository
                </div>
                {QUICK_REPOS.map((repo) => (
                  <button
                    key={repo.url}
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setRepoUrl(repo.url);
                      setMenuOpen(false);
                      navigateWithUrl(repo.url);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-[2px] px-2.5 py-2 text-left transition-colors hover:bg-[rgba(17,141,79,0.08)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-[12.5px] font-medium text-[#062314]">
                        {repo.label}
                      </div>
                      <div className="truncate text-[11.5px] text-[rgba(6,35,20,0.55)]">
                        {repo.sub}
                      </div>
                    </div>
                    <ArrowUpRight className="size-3.5 shrink-0 text-[#118D4F]" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="flex min-h-[44px] items-center rounded-[2px] border border-dashed border-white/55 bg-[rgba(6,35,20,0.28)] p-1 backdrop-blur-sm transition-colors focus-within:border-[#4DEA9C]">
                <GitFork className="ml-2.5 size-4 shrink-0 text-[#86F2BD]" aria-hidden="true" />
                <input
                  id="hero-repo-url"
                  type="url"
                  name="repoUrl"
                  value={repoUrl}
                  onChange={(e) => {
                    setRepoUrl(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="https://github.com/owner/repository"
                  aria-label="GitHub repository URL"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-9 min-w-0 flex-1 bg-transparent px-2.5 font-mono text-[12.5px] text-white placeholder:text-white/60 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Choose a sample repository"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((o) => !o)}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-[2px] text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <ChevronDown
                    className={cn(
                      "size-4 transition-transform duration-[180ms]",
                      menuOpen && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="submit"
                  className="gf-pill ml-1 inline-flex h-8 shrink-0 items-center rounded-[2px] bg-[#4DEA9C] px-3.5 font-mono text-[11.5px] font-medium tracking-[0.04em] text-[#062314] hover:bg-[#86F2BD]"
                >
                  INDEX
                </button>
              </div>
              {error && (
                <p role="alert" className="mt-2 font-mono text-[11.5px] text-[#FFE0DB]">
                  {error}
                </p>
              )}
            </form>
          </div>
          </ScrollReveal>

          {/* Works With Strip (fade-only decoration) */}
          <ScrollReveal immediate fadeOnly delay={0.28} className="mt-5 flex w-full flex-col items-center">
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <span className="font-mono text-[10.5px] tracking-[0.08em] text-white/65 uppercase">
                Works with
              </span>
              {WORKS_WITH.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 font-mono text-[12px] text-white/88"
                  translate="no"
                >
                  <span className="inline-flex size-4.5 items-center justify-center rounded-[2px] bg-white/95">
                    <ProviderIcon provider={item.id} size={11} />
                  </span>
                  {item.label}
                </span>
              ))}
              <span className="font-mono text-[11.5px] text-white/65">
                +10 languages
              </span>
            </div>
          </ScrollReveal>
        </div>

        {/* Hairline-divided bottom hero stats strip */}
        <ScrollReveal immediate fadeOnly delay={0.32} className="relative z-10 mx-auto w-full max-w-[1000px] px-4 sm:px-8">
          <dl className="grid grid-cols-3 border-t border-white/20 py-4 sm:py-5">
            {HERO_STATS.map((stat, idx) => (
              <div
                key={stat.label}
                className={cn(
                  "flex flex-col items-center gap-1.5 px-2 text-center sm:px-4",
                  idx > 0 && "border-l border-white/20"
                )}
              >
                <dd className="rounded-[2px] bg-white/20 px-1.5 py-0.5 font-sans text-[clamp(1.25rem,2.2vw,1.875rem)] leading-[1.15] font-medium tracking-[-0.01em] text-white tabular-nums backdrop-blur-[2px]">
                  {stat.value}
                </dd>
                <dt className="text-[11px] leading-[1.35] text-white/90 sm:text-[12px]">
                  {stat.label}
                </dt>
              </div>
            ))}
          </dl>
        </ScrollReveal>

        {/* Exact 7-row 4x4px Stepped Pixel-Dither Edge */}
        <div className="relative z-10 w-full">
          <HeroPixelEdge fill="#FFFFFF" />
        </div>
      </section>

      {/* ── Real Interactive GitDecode Dashboard Preview (below the fold) ── */}
      <section
        id="preview"
        className="border-b border-dashed border-[rgba(6,35,20,0.12)] bg-white py-20 sm:py-24"
      >
        <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
          <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <ScrollReveal>
                <EyebrowChip>
                  <ScrambleLabel text="Interactive preview" hoverScramble />
                </EyebrowChip>
              </ScrollReveal>
              <TypewriterHeading
                text="Explore the actual GitDecode workspace."
                className="mt-3 text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.14] font-normal tracking-[-0.03em] text-[#062314]"
              />
            </div>
            <ScrollReveal delay={0.08}>
              <p className="max-w-[390px] text-[14.5px] leading-[1.55] text-[rgba(6,35,20,0.60)]">
                Switch between Chat, Report, live NVL Knowledge Graph, Mermaid
                Diagrams, and Insights — or let the walkthrough guide you.
              </p>
            </ScrollReveal>
          </div>

          <ScrollReveal delay={0.06}>
            <div className="relative border border-dashed border-[rgba(6,35,20,0.22)] bg-[#F5F7F6] p-2 sm:p-4">
              <CornerBrackets color="#118D4F" size={16} stroke={1.5} />
              <HeroProductStage />
            </div>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
