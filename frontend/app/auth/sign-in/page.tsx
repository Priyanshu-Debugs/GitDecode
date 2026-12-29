"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 2.88-.39c.98 0 1.96.13 2.88.39 2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}
import { getSupabase } from "@/app/lib/supabase";
import { BrandMark } from "@/app/components/BrandMark";
import { Button } from "@/components/ui/button";

function SignInInner() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const searchParams = useSearchParams();
  const prefill = searchParams.get("prefill");

  const handleGitHubSignIn = async () => {
    setError("");
    setLoading(true);
    try {
      const supabase = getSupabase();
      const callbackUrl = prefill
        ? `${window.location.origin}/auth/callback-client?next=${encodeURIComponent(`/dashboard?prefill=${encodeURIComponent(prefill)}`)}`
        : `${window.location.origin}/auth/callback-client`;

      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo: callbackUrl,
          scopes: "repo read:user",
        },
      });
      if (authError) setError(authError.message);
    } catch {
      setError("Could not start GitHub sign-in. Verify your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-dvh w-full bg-[var(--bg-surface)] lg:grid-cols-2">
      {/* Left: Clean Sign-In Column */}
      <div className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <Link href="/">
            <BrandMark size={26} />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Home
          </Link>
        </div>

        <div className="mx-auto w-full max-w-[380px] py-12">
          <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Sign in to GitDecode
          </h1>
          <p className="mt-2 text-[14.5px] leading-[1.6] text-[var(--text-secondary)]">
            Connect your GitHub account to index repositories, explore dependency
            graphs, and run architectural audits.
          </p>

          {prefill && (
            <div className="mt-5 rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-3.5 py-2.5 text-[12.5px] text-[var(--text-primary)]">
              Ready to analyze{" "}
              <span className="break-all font-mono font-medium text-[var(--accent)]">
                {prefill}
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-danger)]"
            >
              {error}
            </div>
          )}

          <div className="mt-7">
            <Button
              variant="slate"
              size="lg"
              className="w-full"
              disabled={loading}
              onClick={handleGitHubSignIn}
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <GitHubIcon className="size-4" />
              )}
              {loading ? "Redirecting to GitHub…" : "Continue with GitHub"}
            </Button>
          </div>

          <div className="mt-6 flex items-start gap-2.5 text-[12.5px] leading-relaxed text-[var(--text-tertiary)]">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <p>
              We request GitHub identity and repository access solely to index the
              codebases you choose. BYOK LLM keys stay exclusively in your browser.
            </p>
          </div>
        </div>

        <p className="text-[12px] text-[var(--text-tertiary)]">
          By continuing, you agree to our{" "}
          <Link href="/security" className="underline underline-offset-3 hover:text-[var(--text-primary)]">
            security &amp; privacy practices
          </Link>
          .
        </p>
      </div>

      {/* Right: Factually Accurate Architectural Pipeline Panel */}
      <div className="hidden flex-col justify-center border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-12 lg:flex">
        <div className="mx-auto w-full max-w-[460px]">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Deterministic codebase indexing
          </h2>
          <p className="mt-2 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
            Every query traverses real AST relationships—not flat vector chunks.
          </p>

          <ol className="mt-8 flex flex-col gap-3">
            {[
              {
                title: "Shallow repository clone",
                detail: "Inngest fetches the active branch asynchronously at depth 1.",
              },
              {
                title: "Tree-sitter AST parsing",
                detail: "Extracts File, Class, Function, Method, and Route symbols.",
              },
              {
                title: "PostgreSQL JSONB graph",
                detail: "Persists IMPORTS, CALLS, and HAS_METHOD edges per tenant.",
              },
              {
                title: "Vectorless BFS retrieval",
                detail: "Loads full source at Depth 0–1 and AST outlines at Depth 2.",
              },
            ].map((step) => (
              <li
                key={step.title}
                className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"
              >
                <CheckCircle2
                  className="mt-0.5 size-4.5 shrink-0 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    {step.title}
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--bg-surface)]" />}>
      <SignInInner />
    </Suspense>
  );
}
