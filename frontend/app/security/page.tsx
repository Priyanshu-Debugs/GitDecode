import type { Metadata } from "next";
import { Shield, KeyRound, Database, Lock, Server, FileCheck2, ArrowRight } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { JsonLd } from "../components/JsonLd";
import { Badge } from "@/components/ui/badge";
import { PageHeroBlueprint } from "../components/blueprint/PageHeroBlueprint";
import { ScrollReveal } from "../components/blueprint/ScrollReveal";
import { ClosingCta } from "../components/landing/ClosingCta";
import { Button } from "@/components/ui/button";
import { createBreadcrumbSchema, createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Security & Privacy — Browser-Only BYOK",
  description:
    "Learn how GitDecode secures source code with Supabase JWT verification, browser-only BYOK API keys, PostgreSQL Row-Level Security, and TLS 1.3 encryption in transit.",
  path: "/security",
  keywords: [
    "GitDecode security",
    "BYOK code analysis",
    "private repository security",
  ],
});

const breadcrumb = createBreadcrumbSchema([
  { name: "Home", path: "/" },
  { name: "Security", path: "/security" },
]);

const PILLARS = [
  {
    id: "auth",
    icon: Shield,
    title: "Supabase JWT authentication",
    badge: "API security",
    summary:
      "Every FastAPI route verifies Supabase-issued Bearer tokens using HS256 signature validation against server-side secrets.",
    details: [
      "Extracts and decodes the Bearer token on every authenticated endpoint.",
      "Verifies the audience claim (aud) equals 'authenticated' to reject foreign tokens.",
      "Binds validated user UUID and role claims directly to request context.",
    ],
  },
  {
    id: "byok",
    icon: KeyRound,
    title: "Bring your own key (BYOK)",
    badge: "Credential isolation",
    summary:
      "LLM provider keys (Google Gemini, OpenAI, Anthropic, Groq) remain strictly in your browser and are never persisted on GitDecode servers.",
    details: [
      "Keys live exclusively in browser localStorage on your device.",
      "Transmitted only over TLS during active requests and discarded from memory immediately after.",
      "Remove any saved key in a single click from Settings.",
    ],
  },
  {
    id: "storage",
    icon: Server,
    title: "Structured codebase storage",
    badge: "Ingestion",
    summary:
      "Repositories are shallow-cloned at depth 1, parsed into symbolic AST graphs, and indexed in tenant-partitioned PostgreSQL for fast retrieval.",
    details: [
      "Shallow cloning avoids downloading full historical commit blobs.",
      "Individual file ingestion sizes are bounded to keep indexing reliable and predictable.",
      "Parsed dependency graphs remain isolated within your workspace scope.",
    ],
  },
  {
    id: "rls",
    icon: Database,
    title: "Tenant database isolation",
    badge: "Data partitioning",
    summary:
      "Every database record is scoped by user ownership with PostgreSQL row-level security and parameterized SQL queries.",
    details: [
      "Tables include explicit user_id indexing to enforce strict workspace separation.",
      "Supabase Row-Level Security blocks cross-tenant reads and writes.",
      "Parameterized query bindings protect against SQL injection vectors.",
    ],
  },
  {
    id: "transit",
    icon: Lock,
    title: "TLS 1.3 encryption in transit",
    badge: "Network security",
    summary:
      "All client-to-API communication uses HTTPS with modern cipher suites, HSTS enforcement, and secure session cookies.",
    details: [
      "Strict-Transport-Security headers enforce encrypted connections.",
      "Auth cookies are configured with Secure, SameSite=Lax, and HttpOnly attributes.",
      "Protects session tokens and ephemeral provider headers during transit.",
    ],
  },
  {
    id: "privacy",
    icon: FileCheck2,
    title: "Data privacy & deletion rights",
    badge: "Compliance",
    summary:
      "Clear tenant deletion flows and zero third-party sharing keep your source code metadata under your control.",
    details: [
      "Deleting a repository or account purges associated graph nodes and chat histories.",
      "Dependency graphs and parsed metadata are never sold or shared externally.",
      "Local browser keys can be cleared anytime without server intervention.",
    ],
  },
];

export default function SecurityPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-surface)]">
      <JsonLd data={breadcrumb} />
      <Navbar />
      <main id="main-content" className="flex-1 pt-[var(--navbar-height)]">
        {/* Emerald Wash Hero with 3D Isometric Keyboard (SECURITY key highlighted) */}
        <PageHeroBlueprint
          eyebrow="Trust & Security"
          eyebrowTone="green"
          titleLines={["Security built around", "your source code."]}
          subtitle="GitDecode isolates credentials in your browser, partitions every workspace at the database layer, and enforces strict token verification on every API request."
          figure="keyboard"
          activeKeyLabel="SECURITY"
          figureLabel="SECURITY"
          edgeFill="#F5F7F6"
        />

        {/* Trust Center Body */}
        <section className="bg-[var(--bg-canvas)] py-16 sm:py-20">
          <div className="gd-container grid items-start gap-12 lg:grid-cols-[220px_1fr]">
            {/* Sticky Jump Links */}
            <aside className="hidden lg:sticky lg:top-[88px] lg:block">
              <p className="mb-3 text-[12px] font-semibold text-[var(--text-tertiary)]">
                On this page
              </p>
              <nav aria-label="Security sections" className="flex flex-col gap-1">
                {PILLARS.map((pillar) => (
                  <a
                    key={pillar.id}
                    href={`#${pillar.id}`}
                    className="rounded-[var(--radius-xs)] px-2.5 py-1.5 text-[13px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  >
                    {pillar.title}
                  </a>
                ))}
              </nav>
            </aside>

            {/* Pillars */}
            <div className="flex flex-col gap-5">
              {PILLARS.map((pillar, idx) => {
                const Icon = pillar.icon;
                return (
                  <ScrollReveal
                    as="article"
                    key={pillar.id}
                    delay={Math.min(idx * 0.045, 0.16)}
                    className="rounded-none border border-dashed border-[rgba(6,35,20,0.22)] bg-[var(--bg-surface)] p-6 transition-colors duration-[180ms] hover:border-[#118D4F] hover:bg-[#FAFDFB] sm:p-7"
                  >
                    <div id={pillar.id}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent)]">
                          <Icon className="size-4.5" aria-hidden="true" />
                        </span>
                        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                          {pillar.title}
                        </h2>
                      </div>
                      <Badge variant="secondary">{pillar.badge}</Badge>
                    </div>
                    <p className="mt-4 max-w-[68ch] text-[15px] leading-[1.65] text-[var(--text-secondary)]">
                      {pillar.summary}
                    </p>
                    <ul className="mt-4 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4 text-[14px] text-[var(--text-secondary)]">
                      {pillar.details.map((detail) => (
                        <li key={detail} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                          />
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>
                    </div>
                  </ScrollReveal>
                );
              })}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-6 py-5">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Questions about security or data handling?
                  </h3>
                  <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
                    Reach our team directly for enterprise reviews or vulnerability reports.
                  </p>
                </div>
                <Button variant="outline" render={<a href="mailto:gitdecode.support@gmail.com" />}>
                  Contact security
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </section>
        <ClosingCta />
      </main>
      <Footer />
    </div>
  );
}
