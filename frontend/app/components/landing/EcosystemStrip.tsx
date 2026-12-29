"use client";

import { motion } from "motion/react";
import { ProviderIcon } from "../ProviderIcon";
import { EASE_OUT } from "../MotionPrimitives";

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

const PROVIDERS = [
  { id: "google", name: "Google Gemini" },
  { id: "openai", name: "OpenAI" },
  { id: "anthropic", name: "Anthropic" },
  { id: "groq", name: "Groq" },
];

export function EcosystemStrip() {
  return (
    <section
      aria-label="Supported languages and model providers"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] py-10"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
        className="gd-container flex flex-col gap-6"
      >
        <div className="flex flex-col items-center gap-3 text-center lg:flex-row lg:justify-between lg:text-left">
          <p className="shrink-0 text-[13px] font-medium text-[var(--text-tertiary)]">
            AST parsing across 10 languages
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-2 lg:justify-end">
            {LANGUAGES.map((lang) => (
              <li
                key={lang}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-xs)] transition-[border-color,color,transform] duration-[var(--dur-micro)] hover:-translate-y-px hover:border-[var(--border-default)] hover:text-[var(--text-primary)]"
                translate="no"
              >
                {lang}
              </li>
            ))}
          </ul>
        </div>

        <div className="h-px w-full bg-[var(--border-subtle)]" />

        <div className="flex flex-col items-center gap-3 text-center lg:flex-row lg:justify-between lg:text-left">
          <p className="shrink-0 text-[13px] font-medium text-[var(--text-tertiary)]">
            Works with your preferred model provider
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-3 lg:justify-end">
            {PROVIDERS.map((provider) => (
              <li
                key={provider.id}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-[13px] font-semibold tracking-[-0.01em] text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition-[border-color,box-shadow,transform] duration-[var(--dur-micro)] hover:-translate-y-px hover:border-[var(--border-default)] hover:shadow-[var(--shadow-sm)]"
                translate="no"
              >
                <ProviderIcon provider={provider.id} size={14} />
                {provider.name}
              </li>
            ))}
          </ul>
        </div>
      </motion.div>
    </section>
  );
}
