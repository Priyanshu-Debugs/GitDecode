import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { JsonLd } from "../components/JsonLd";
import { CornerBrackets } from "../components/blueprint/BlueprintPrimitives";
import { PageHeroBlueprint } from "../components/blueprint/PageHeroBlueprint";
import { ScrollReveal } from "../components/blueprint/ScrollReveal";
import { ClosingCta } from "../components/landing/ClosingCta";
import { Button } from "@/components/ui/button";
import { createBreadcrumbSchema, createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Team — Engineers Behind GitDecode",
  description:
    "Meet the engineering team building GitDecode, the AST-based codebase explainer and dependency graph platform.",
  path: "/developers",
  keywords: ["GitDecode team", "Git Decode founders", "engineering team"],
});

const breadcrumb = createBreadcrumbSchema([
  { name: "Home", path: "/" },
  { name: "Team", path: "/developers" },
]);

const TEAM = [
  {
    name: "Mihir Patel",
    initials: "MP",
    github: "https://github.com/mihirpatel204",
    handle: "@mihirpatel204",
    focus: "Backend systems, ingestion workers, and API architecture.",
  },
  {
    name: "Priyanshu Patel",
    initials: "PP",
    github: "https://github.com/Priyanshu-Debugs",
    handle: "@Priyanshu-Debugs",
    focus: "AST graph engine, LangGraph workflows, and product engineering.",
  },
  {
    name: "Sameer Prajapati",
    initials: "SP",
    github: "https://github.com/Sameer-0904",
    handle: "@Sameer-0904",
    focus: "Full-stack interfaces, graph visualization, and platform tooling.",
  },
];

export default function TeamPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-surface)]">
      <JsonLd data={breadcrumb} />
      <Navbar />
      <main id="main-content" className="flex-1 pt-[var(--navbar-height)]">
        <PageHeroBlueprint
          eyebrow="Team"
          titleLines={["Built by engineers who", "read complex code."]}
          subtitle="GitDecode is engineered to replace guesswork when onboarding onto unfamiliar repositories, tracing changes, and auditing production architecture."
          figure="keyboard"
          activeKeyLabel="TEAM"
          figureLabel="TEAM"
          edgeFill="#F5F7F6"
        />

        <section className="bg-[#F5F7F6] py-16 sm:py-20">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
            <div className="grid gap-5 md:grid-cols-3">
              {TEAM.map((member, idx) => (
                <ScrollReveal
                  as="article"
                  key={member.handle}
                  delay={idx * 0.055}
                  className="relative flex flex-col rounded-none border border-dashed border-[rgba(6,35,20,0.22)] bg-white p-6"
                >
                  <CornerBrackets color="#118D4F" size={10} stroke={1.25} topOnly />
                  <div className="flex items-center gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex size-12 shrink-0 items-center justify-center rounded-[2px] bg-[#062314] font-mono text-[13px] font-medium text-[#4DEA9C]"
                    >
                      {member.initials}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-[17px] font-medium tracking-[-0.015em] text-[#062314]">
                        {member.name}
                      </h2>
                      <p className="font-mono text-[12px] text-[#118D4F]" translate="no">
                        {member.handle}
                      </p>
                    </div>
                  </div>
                  <p className="mt-5 flex-1 text-[14px] leading-[1.6] text-[rgba(6,35,20,0.65)]">
                    {member.focus}
                  </p>
                  <div className="mt-6 border-t border-dashed border-[rgba(6,35,20,0.14)] pt-4">
                    <a
                      href={member.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gf-arrow-link inline-flex items-center gap-1.5 font-mono text-[12.5px] text-[#062314] transition-colors hover:text-[#118D4F]"
                    >
                      GitHub profile
                      <ArrowUpRight className="gf-arrow-diag size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </ScrollReveal>
              ))}
            </div>

            <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border border-dashed border-[rgba(6,35,20,0.24)] bg-white px-6 py-5">
              <div>
                <h3 className="text-[16px] font-medium text-[#062314]">
                  Want to share ideas or report a bug?
                </h3>
                <p className="mt-0.5 text-[14px] text-[rgba(6,35,20,0.62)]">
                  Every submission goes directly to our engineering team.
                </p>
              </div>
              <Button variant="outline" render={<Link href="/feedback" />}>
                Send feedback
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
