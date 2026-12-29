import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ScrollReveal } from "../blueprint/ScrollReveal";

const MILESTONES = [
  {
    tag: "AST · CORE",
    title: "Tree-sitter multi-language parser extracts imports, symbols, and call edges",
    href: "/how-it-works",
    delay: 0,
  },
  {
    tag: "GRAPH · DB",
    title: "PostgreSQL JSONB adjacency lists replace vector stores for exact traversal",
    href: "/how-it-works",
    delay: 0.05,
  },
  {
    tag: "AGENTS · Q&A",
    title: "LangGraph routes Q&A, blast radius scans, and Mermaid architecture audits",
    href: "/#preview",
    delay: 0.09,
  },
  {
    tag: "TRUST · BYOK",
    title: "Browser-only provider keys paired with HS256 JWT checks and tenant RLS",
    href: "/security",
    delay: 0.12,
  },
];

export function ChangelogStrip() {
  return (
    <section
      aria-label="Platform architecture log"
      className="border-t border-dashed border-[rgba(6,35,20,0.20)] bg-white py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <ScrollReveal>
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono text-[12px] tracking-[0.01em] text-[#118D4F]">
              <ScrambleLabel text="Changelog" hoverScramble />
            </span>
            <Link
              href="/how-it-works"
              className="gf-arrow-link inline-flex items-center gap-1 font-mono text-[12px] text-[rgba(6,35,20,0.56)] transition-colors hover:text-[#118D4F]"
            >
              Architecture docs
              <ArrowUpRight className="gf-arrow-diag size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>

        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {MILESTONES.map((item) => (
            <ScrollReveal as="li" key={item.tag} delay={item.delay}>
              <Link
                href={item.href}
                className="group block border-t border-dashed border-[rgba(6,35,20,0.18)] pt-4 transition-colors duration-[var(--dur-micro)] hover:border-solid hover:border-[#118D4F]"
              >
                <span className="font-mono text-[11px] tracking-[0.03em] text-[rgba(6,35,20,0.48)] tabular-nums">
                  {item.tag}
                </span>
                <p className="mt-2 font-mono text-[13px] leading-[1.5] text-[#062314] transition-colors duration-[var(--dur-micro)] group-hover:text-[#118D4F]">
                  {item.title}
                </p>
              </Link>
            </ScrollReveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
