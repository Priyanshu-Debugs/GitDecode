"use client";

import { useState } from "react";
import { EyebrowChip } from "../blueprint/BlueprintPrimitives";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ScrollReveal } from "../blueprint/ScrollReveal";
import { TypewriterHeading } from "../blueprint/TypewriterHeading";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "How is GitDecode different from standard vector RAG?",
    a: "Standard RAG chops files into fixed line blocks and ranks by embedding similarity, which breaks call chains. GitDecode parses your code with Tree-sitter into an explicit AST graph stored in PostgreSQL JSONB and runs deterministic BFS traversal.",
  },
  {
    q: "Do you store my LLM API keys on your servers?",
    a: "No. BYOK keys for Google Gemini, OpenAI, Anthropic, and Groq are stored strictly in your browser's localStorage and passed in memory only for the duration of an individual request.",
  },
  {
    q: "Which programming languages are supported?",
    a: "GitDecode parses TypeScript, JavaScript, Python, Go, Rust, C++, Java, Ruby, PHP, and Swift into unified file, class, function, method, and route nodes.",
  },
  {
    q: "How long does indexing a repository take?",
    a: "Most public and private repositories finish shallow cloning, AST parsing, edge stitching, and initial diagram generation in under 60 seconds via asynchronous background workers.",
  },
  {
    q: "Can I use GitDecode for free?",
    a: "Yes. Public repositories are free with GitHub sign-in and no credit card required. Upgrade to Developer Pro or bring your own API key when you need private repos and higher daily limits.",
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number>(0);

  return (
    <section
      id="faq"
      className="border-b border-dashed border-[rgba(6,35,20,0.12)] bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ScrollReveal>
              <EyebrowChip>
                <ScrambleLabel text="FAQ" hoverScramble />
              </EyebrowChip>
            </ScrollReveal>
            <TypewriterHeading
              text="Frequently Asked Questions"
              className="mt-4 text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.14] font-normal tracking-[-0.03em] text-[#062314]"
            />
            <ScrollReveal delay={0.06}>
              <p className="mt-3 max-w-[340px] text-[15px] leading-[1.6] text-[rgba(6,35,20,0.62)]">
                Everything you need to know about AST indexing, privacy, and BYOK
                model routing.
              </p>
            </ScrollReveal>
          </div>

          <ScrollReveal delay={0.08} className="flex flex-col gap-3">
            {FAQS.map((item, idx) => {
              const open = openIdx === idx;
              return (
                <div
                  key={item.q}
                  data-open={open ? "true" : "false"}
                  className="gf-faq-row bg-white"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenIdx(open ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15.5px] font-medium tracking-[-0.01em] text-[#062314]"
                  >
                    <span className="gf-faq-qt">{item.q}</span>
                    {/* Single persistent + morphing cleanly into − via vertical stroke rotation */}
                    <span
                      aria-hidden="true"
                      className="relative flex size-4 shrink-0 items-center justify-center"
                    >
                      <span
                        className={cn(
                          "absolute h-[1.5px] w-3 transition-colors duration-200",
                          open ? "bg-[#118D4F]" : "bg-[rgba(6,35,20,0.48)]"
                        )}
                      />
                      <span
                        className={cn(
                          "absolute h-3 w-[1.5px] transition-[transform,opacity,background-color] duration-200 ease-[cubic-bezier(0.215,0.61,0.355,1)]",
                          open
                            ? "rotate-90 bg-[#118D4F] opacity-0"
                            : "rotate-0 bg-[rgba(6,35,20,0.48)] opacity-100"
                        )}
                      />
                    </span>
                  </button>
                  <div className="gf-faq-body">
                    <div className="overflow-hidden">
                      <p className="px-5 pb-5 text-[14.5px] leading-[1.65] text-[rgba(6,35,20,0.68)]">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
