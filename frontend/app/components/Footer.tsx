import Link from "next/link";
import { ArrowUpRight, MessageSquare, Shield } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { ScrollReveal } from "./blueprint/ScrollReveal";

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "/how-it-works" },
      { label: "Pricing", href: "/pricing" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "AST Knowledge Graph", href: "/how-it-works" },
      { label: "Supported Languages", href: "/languages" },
      { label: "Blast Radius Scan", href: "/how-it-works" },
      { label: "Architecture Audits", href: "/dashboard" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Security", href: "/security" },
      { label: "Feedback", href: "/feedback" },
      { label: "Sign in", href: "/auth/sign-in" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Team", href: "/developers" },
      {
        label: "GitHub",
        href: "https://github.com/Priyanshu-Debugs/GitDecode",
        external: true,
      },
    ],
  },
  {
    title: "Trust",
    links: [
      { label: "BYOK Isolation", href: "/security" },
      { label: "Tenant RLS", href: "/security" },
      { label: "TLS 1.3 Transit", href: "/security" },
    ],
  },
];

const AI_SUMMARY_QUERY = encodeURIComponent(
  "Summarize GitDecode (deterministic Tree-sitter AST knowledge graphs in PostgreSQL JSONB, vectorless 2-hop BFS code Q&A with line citations, blast radius scans, and browser-only BYOK keys) and when engineering teams should use it."
);

const ASK_AI_LINKS = [
  { label: "ChatGPT", href: `https://chatgpt.com/?q=${AI_SUMMARY_QUERY}` },
  { label: "Claude", href: `https://claude.ai/new?q=${AI_SUMMARY_QUERY}` },
  { label: "Perplexity", href: `https://www.perplexity.ai/search?q=${AI_SUMMARY_QUERY}` },
  { label: "Google AI", href: `https://www.google.com/search?udm=50&q=${AI_SUMMARY_QUERY}` },
  { label: "Grok", href: `https://grok.com/?q=${AI_SUMMARY_QUERY}` },
  { label: "DeepSeek", href: `https://chat.deepseek.com/?q=${AI_SUMMARY_QUERY}` },
];

const WORDMARK_LAYERS = [
  { cls: "gf-wm0", opacity: 0.42 },
  { cls: "gf-wm1", opacity: 0.34 },
  { cls: "gf-wm2", opacity: 0.28 },
  { cls: "gf-wm3", opacity: 0.22 },
  { cls: "gf-wm4", opacity: 0.16 },
];

function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer
      className="relative overflow-hidden bg-[#062314] text-white"
      style={{
        backgroundImage:
          "linear-gradient(180deg, rgba(17, 141, 79, 0.16) 0%, rgba(6, 35, 20, 0) 48%)",
      }}
    >
      <div className="mx-auto max-w-[1320px] px-4 pt-16 pb-6 sm:px-8 sm:pt-20">
        {/* Main Row */}
        <div className="grid gap-12 lg:grid-cols-[1.45fr_repeat(5,1fr)]">
          <div className="max-w-[276px]">
            <Link href="/" className="inline-flex">
              <BrandMark size={26} inverted />
            </Link>
            <p className="mt-4 text-[14px] leading-[1.6] text-white/60">
              An AI codebase explainer powered by deterministic AST knowledge
              graphs for fast codebase understanding.
            </p>

            {/* Dashed Status Box */}
            <Link
              href="/security"
              className="gf-arrow-link gf-pill mt-6 inline-flex items-center gap-2 rounded-[2px] border border-dashed border-white/20 bg-white/[0.05] px-3 py-2 font-mono text-[12px] text-white/80 hover:border-[#4DEA9C]/50 hover:bg-white/[0.10] hover:text-white"
            >
              <span className="size-2 rounded-full bg-[#4DEA9C]" aria-hidden="true" />
              BYOK browser-only keys
              <ArrowUpRight className="gf-arrow-diag size-3.5 text-white/50" aria-hidden="true" />
            </Link>

            {/* Social / Quick Links with 8px Mint L-Brackets on Hover */}
            <div className="mt-5 flex items-center gap-2">
              <a
                href="https://github.com/Priyanshu-Debugs/GitDecode"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitDecode on GitHub"
                className="gf-ft-soc"
              >
                <GitHubMark className="size-4" />
              </a>
              <Link
                href="/feedback"
                aria-label="Send feedback"
                className="gf-ft-soc"
              >
                <MessageSquare className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/security"
                aria-label="Security architecture"
                className="gf-ft-soc"
              >
                <Shield className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="font-mono text-[12.5px] font-normal tracking-[-0.01em] text-white/90">
                {col.title}
              </h3>
              <ul className="mt-4 flex flex-col gap-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {"external" in link && link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[13.5px] text-white/55 transition-colors duration-[var(--dur-micro)] hover:text-white"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-[13.5px] text-white/55 transition-colors duration-[var(--dur-micro)] hover:text-white"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Ask AI about GitDecode Pill Row */}
        <div className="mt-12 flex flex-wrap items-center gap-2 border-t border-dashed border-white/15 pt-6">
          <span className="mr-1.5 font-mono text-[11.5px] text-white/50">
            Ask AI about GitDecode
          </span>
          {ASK_AI_LINKS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="gf-arrow-link gf-pill inline-flex h-[28px] items-center gap-1 rounded-[2px] border border-dashed border-white/25 bg-white/[0.03] px-2.5 font-mono text-[11.5px] text-white/70 hover:border-white/50 hover:bg-white/[0.07] hover:text-white"
            >
              {item.label}
              <ArrowUpRight className="gf-arrow-diag size-3 text-white/40" aria-hidden="true" />
            </a>
          ))}
        </div>

        {/* Legal Meta Line */}
        <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-dashed border-white/12 pt-5 font-mono text-[12px] text-white/45 sm:flex-row sm:items-center">
          <p>© {year} GitDecode. All rights reserved.</p>
          <p>Vectorless AST engine · PostgreSQL JSONB · BYOK</p>
        </div>

        {/* Signature 5-Layer Moiré Marching Dot-Matrix Wordmark (wmA..wmE @ 0.727s) */}
        <ScrollReveal fadeOnly className="mt-8 select-none overflow-hidden">
          <div aria-hidden="true">
          <svg
            viewBox="0 0 1200 185"
            width="1200"
            height="185"
            className="block h-auto w-full"
            preserveAspectRatio="xMidYMax meet"
          >
            <defs>
              <pattern
                id="gd-footer-dots"
                x="0"
                y="0"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="3" cy="3" r="1.45" fill="#4DEA9C" fillOpacity="0.16" />
              </pattern>
            </defs>

            {/* Subtle halftone dot base */}
            <text
              x="600"
              y="162"
              textAnchor="middle"
              fill="url(#gd-footer-dots)"
              style={{
                fontFamily: "var(--font-rethink-sans), system-ui, sans-serif",
                fontSize: "212px",
                fontWeight: 600,
                letterSpacing: "-0.05em",
              }}
            >
              GitDecode
            </text>

            {/* 5 stacked alternating-direction moiré marching stroke layers */}
            {WORDMARK_LAYERS.map((layer) => (
              <text
                key={layer.cls}
                x="600"
                y="162"
                textAnchor="middle"
                fill="none"
                stroke={`rgba(77, 234, 156, ${layer.opacity})`}
                strokeWidth="1.2"
                className={layer.cls}
                style={{
                  fontFamily: "var(--font-rethink-sans), system-ui, sans-serif",
                  fontSize: "212px",
                  fontWeight: 600,
                  letterSpacing: "-0.05em",
                }}
              >
                GitDecode
              </text>
            ))}
          </svg>
          </div>
        </ScrollReveal>
      </div>
    </footer>
  );
}
