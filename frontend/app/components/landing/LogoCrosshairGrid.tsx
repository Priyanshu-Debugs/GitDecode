import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EyebrowChip } from "../blueprint/BlueprintPrimitives";
import { LanguageLogo } from "../blueprint/LanguageLogo";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ScrollReveal } from "../blueprint/ScrollReveal";

const LANGUAGES = [
  "TypeScript",
  "JavaScript",
  "Python",
  "Go",
  "Rust",
  "C++",
  "Java",
  "Ruby",
  "PHP",
  "Swift",
];

/**
 * 5×2 dashed blueprint grid with synchronized
 * `0.727s linear infinite` marching edges (`.gf-march`) and pure-CSS green `+`
 * crosshair junctions layered above at every interior cell intersection.
 */
export function LogoCrosshairGrid() {
  return (
    <section
      id="languages"
      className="border-b border-dashed border-[rgba(6,35,20,0.12)] bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <ScrollReveal>
          <div className="mb-6 flex items-center justify-between gap-4">
            <EyebrowChip>
              <ScrambleLabel text="AST parsing across 10 languages" hoverScramble />
            </EyebrowChip>
            <Link
              href="/languages"
              className="gf-arrow-link inline-flex items-center gap-1.5 font-mono text-[12px] text-[#062314] transition-colors hover:text-[#118D4F]"
            >
              View all 10 grammars
              <ArrowRight className="gf-arrow-icon size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.08}>
          <div className="grid grid-cols-2 p-[1px_0_0_1px] sm:grid-cols-5">
            {LANGUAGES.map((lang) => (
              <div
                key={lang}
                className="gf-ub-cell gf-march group flex h-[76px] items-center justify-center bg-white"
              >
                <span
                  className="gf-ub-corners pointer-events-none absolute inset-0"
                  aria-hidden="true"
                />
                <span
                  className="inline-flex items-center gap-2.5 font-mono text-[13.5px] font-medium text-[#062314] transition-opacity duration-[180ms] group-hover:opacity-60"
                  translate="no"
                >
                  <LanguageLogo language={lang} size={20} />
                  {lang}
                </span>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
