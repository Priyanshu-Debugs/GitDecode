import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ScrollReveal } from "../blueprint/ScrollReveal";
import { TypewriterHeading } from "../blueprint/TypewriterHeading";

/**
 * Blueprint `#cta` band with SVG perimeter rails animating via
 * `ctaDash 0.727s linear infinite`, masked with a vertical fade gradient.
 */
export function ClosingCta() {
  return (
    <section id="cta" className="relative overflow-hidden bg-white">
      <div className="relative mx-auto flex min-h-[340px] max-w-[1140px] flex-col items-center justify-center px-6 py-24 text-center">
        {/* Animated fading dotted SVG rails */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1140 340"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="gd-cta-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#118D4F" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#118D4F" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#118D4F" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M1 340V1H1139V340"
            fill="none"
            stroke="url(#gd-cta-fade)"
            strokeWidth="1.2"
            className="gf-cta-rule"
          />
        </svg>

        <TypewriterHeading
          text="Try GitDecode now."
          className="relative text-[clamp(2.25rem,4.6vw,3.5rem)] leading-[1.06] font-normal tracking-[-0.035em] text-[#062314]"
        />
        <ScrollReveal delay={0.08}>
          <p className="relative mx-auto mt-4 max-w-[460px] text-[16px] leading-[1.55] text-[rgba(6,35,20,0.62)]">
            Map a public GitHub repository in under 60 seconds with no credit card
            required.
          </p>
        </ScrollReveal>
        <ScrollReveal delay={0.14}>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/auth/sign-in"
              className="gf-pill gf-arrow-link inline-flex h-12 items-center gap-2 rounded-[2px] bg-[#062314] px-7 text-[16px] font-medium tracking-[-0.01em] text-white hover:bg-[#118D4F]"
            >
              Try for free
              <ArrowRight className="gf-arrow-icon size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/pricing"
              className="gf-pill inline-flex h-12 items-center rounded-[2px] border border-dashed border-[rgba(6,35,20,0.28)] px-6 text-[15px] font-medium text-[#062314] hover:border-[#062314]"
            >
              View pricing
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
