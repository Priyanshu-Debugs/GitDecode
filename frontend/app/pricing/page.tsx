"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Check, Minus } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useAuth } from "@/app/lib/useAuth";
import { useSubscription } from "@/app/lib/useSubscription";
import { upgradeUserSubscription, getProRequestStatus } from "@/app/lib/api";
import { CornerBrackets, EyebrowChip } from "../components/blueprint/BlueprintPrimitives";
import { HeroPixelEdge } from "../components/blueprint/EmeraldCanvas";
import { IsometricKeyboard } from "../components/blueprint/IsometricKeyboard";
import { ScrambleLabel } from "../components/blueprint/ScrambleLabel";
import { ScrollReveal } from "../components/blueprint/ScrollReveal";
import { TypewriterHeading } from "../components/blueprint/TypewriterHeading";
import { ClosingCta } from "../components/landing/ClosingCta";
import { cn } from "@/lib/utils";

interface PricingPlan {
  id: "hobby" | "developer" | "enterprise";
  name: string;
  price: string;
  originalPrice?: string;
  promoLabel?: string;
  period: string;
  description: string;
  features: string[];
  ctaLabel: string;
  recommended: boolean;
}

const PLANS: PricingPlan[] = [
  {
    id: "hobby",
    name: "Hobby",
    price: "₹0",
    period: "forever",
    description:
      "For individual developers exploring public open-source repositories.",
    features: [
      "Public GitHub repository sync",
      "Tree-sitter AST dependency indexing",
      "Depth-2 BFS Vectorless RAG",
      "Bring your own key (BYOK) LLMs",
      "Community support",
    ],
    ctaLabel: "Start free",
    recommended: false,
  },
  {
    id: "developer",
    name: "Developer",
    price: "₹999",
    originalPrice: "₹1,999",
    promoLabel: "50% off introductory offer",
    period: "month",
    description:
      "For active engineers analyzing private and production codebases.",
    features: [
      "Public and private repository sync",
      "Depth-3 deep-scan BFS graph walk",
      "Priority ingestion queue",
      "Pre-warmed Gemini Context Caching",
      "Dedicated Slack priority channel",
      "Unlimited diagram compilations",
    ],
    ctaLabel: "Upgrade to Pro",
    recommended: true,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "Custom",
    period: "annual",
    description:
      "Dedicated infrastructure, compliance controls, and SLAs for teams.",
    features: [
      "On-premises self-hosted parsing",
      "Unlimited repositories and scale",
      "Dedicated Inngest execution workers",
      "Custom model deployment options",
      "24/7 support and SLAs",
      "SAML / SSO access controls",
    ],
    ctaLabel: "Contact sales",
    recommended: false,
  },
];

const COMPARISON_ROWS = [
  { label: "Public repositories", hobby: true, dev: true, ent: true },
  { label: "Private repositories", hobby: false, dev: true, ent: true },
  { label: "BFS traversal depth", hobby: "Depth 2", dev: "Depth 3", ent: "Custom" },
  { label: "BYOK model providers", hobby: true, dev: true, ent: true },
  { label: "Pre-warmed context cache", hobby: false, dev: true, ent: true },
  { label: "Architecture PDF audits", hobby: "Standard", dev: "Priority", ent: "Unlimited" },
  { label: "Self-hosted deployment & SSO", hobby: false, dev: false, ent: true },
];

const FAQS = [
  {
    q: "Are my LLM API keys stored on GitDecode servers?",
    a: "No. Keys are saved exclusively in your browser's localStorage and passed transiently in memory only for the duration of each request.",
  },
  {
    q: "Can I start without adding a payment method?",
    a: "Yes. The Hobby plan is free forever for public GitHub repositories and includes GitHub OAuth sign-in with no credit card required.",
  },
  {
    q: "How does the introductory Pro offer work?",
    a: "During the Developer Beta, the Developer plan is offered at ₹999/month (50% off ₹1,999). You can submit an upgrade request directly from checkout.",
  },
];

function MatrixCell({ value }: { value: boolean | string }) {
  if (typeof value === "string") {
    return (
      <span className="text-[13px] font-medium text-[var(--text-primary)] tabular-nums">
        {value}
      </span>
    );
  }
  return value ? (
    <Check className="mx-auto size-4 text-[var(--accent)]" aria-label="Included" />
  ) : (
    <Minus className="mx-auto size-4 text-[var(--text-disabled)]" aria-label="Not included" />
  );
}

export default function PricingPage() {
  const router = useRouter();
  const { user } = useAuth(false);
  const { subscription, refreshSubscription } = useSubscription();
  const [proRequestStatus, setProRequestStatus] = useState<string | null>(null);
  const [switchingPlan, setSwitchingPlan] = useState(false);

  useEffect(() => {
    if (user) {
      getProRequestStatus()
        .then((res) => {
          if (res && res.has_request) {
            setProRequestStatus(res.status);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const handlePlanAction = async (planId: PricingPlan["id"]) => {
    if (planId === "enterprise") {
      window.location.assign("mailto:gitdecode.support@gmail.com");
      return;
    }
    if (!user) {
      router.push("/auth/sign-in");
      return;
    }
    if (planId === "hobby") {
      if (subscription?.plan !== "free") {
        setSwitchingPlan(true);
        try {
          await upgradeUserSubscription("free");
          await refreshSubscription();
        } finally {
          setSwitchingPlan(false);
        }
      } else {
        router.push("/dashboard");
      }
      return;
    }
    if (subscription?.plan !== "pro") {
      router.push("/pricing/checkout");
    } else {
      router.push("/dashboard");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-surface)]">
      <Navbar />
      <main id="main-content" className="flex-1 pt-[var(--navbar-height)]">
        {/* Header — Emerald wash + 3D keyboard with PRICING key highlighted */}
        <section className="gf-pg-head gf-hero-scope flex flex-col justify-between pt-12 sm:pt-16">
          <div className="mx-auto w-full max-w-[1240px] px-4 pb-16 sm:px-8 sm:pb-20">
            <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
              <div className="flex flex-col items-start">
                <ScrollReveal immediate delay={0}>
                  <EyebrowChip tone="green">
                    <ScrambleLabel text="Pricing" hoverScramble />
                  </EyebrowChip>
                </ScrollReveal>
                <h1 className="mt-4 flex flex-col items-start gap-1.5 text-[clamp(2rem,4vw,3.1rem)] leading-[1.1] font-normal tracking-[-0.032em]">
                  <ScrollReveal as="span" immediate delay={0.04} className="inline-block">
                    <span
                      className="gf-hero-line-on-in inline-block"
                      style={{ ["--d" as string]: "0.04s" }}
                    >
                      Pro has the full context.
                    </span>
                  </ScrollReveal>
                </h1>
                <ScrollReveal immediate delay={0.12}>
                  <p className="mt-4 max-w-[520px] text-[16.5px] leading-[1.6] text-[rgba(6,35,20,0.68)]">
                    Explore public repositories for free. Upgrade when you need
                    private codebase indexing, deeper graph walks, and priority
                    workers.
                  </p>
                </ScrollReveal>
              </div>

              <ScrollReveal immediate delay={0.1} className="mx-auto w-full max-w-[440px]">
                <IsometricKeyboard activeLabel="PRICING" mode="pages" />
              </ScrollReveal>
            </div>

            {/* Pricing Grid — Developer/Pro card inverted #062314 with #4DEA9C badge & L-brackets */}
            <div className="mt-12 grid gap-5 lg:grid-cols-3">
              {PLANS.map((plan) => {
                const isCurrent =
                  (plan.id === "hobby" && subscription?.plan === "free") ||
                  (plan.id === "developer" && subscription?.plan === "pro");
                const isPendingPro =
                  plan.id === "developer" &&
                  proRequestStatus === "pending" &&
                  subscription?.plan !== "pro";
                const inverted = Boolean(plan.recommended);

                return (
                  <article
                    key={plan.id}
                    className={cn(
                      "relative flex flex-col rounded-none border p-7",
                      inverted
                        ? "border-[#118D4F] bg-[#062314] text-white"
                        : "border-dashed border-[rgba(6,35,20,0.22)] bg-white text-[#062314]"
                    )}
                  >
                    {inverted && (
                      <CornerBrackets color="#4DEA9C" size={13} stroke={1.5} />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <h2
                        className={cn(
                          "text-[18px] font-medium tracking-[-0.015em]",
                          inverted ? "text-white" : "text-[#062314]"
                        )}
                      >
                        {plan.name}
                      </h2>
                      {inverted && (
                        <span className="rounded-[2px] bg-[#4DEA9C] px-2 py-0.5 font-mono text-[11px] font-medium text-[#062314]">
                          Recommended
                        </span>
                      )}
                      {isCurrent && !inverted && (
                        <Badge variant="secondary">Current plan</Badge>
                      )}
                    </div>

                    <div className="mt-5 flex items-baseline gap-2">
                      {plan.originalPrice && (
                        <span
                          className={cn(
                            "text-[16px] line-through tabular-nums",
                            inverted ? "text-white/45" : "text-[rgba(6,35,20,0.4)]"
                          )}
                        >
                          {plan.originalPrice}
                        </span>
                      )}
                      <span
                        className={cn(
                          "text-[42px] leading-none font-normal tracking-[-0.03em] tabular-nums",
                          inverted ? "text-white" : "text-[#062314]"
                        )}
                      >
                        {plan.price}
                      </span>
                      <span
                        className={cn(
                          "font-mono text-[13px]",
                          inverted ? "text-white/55" : "text-[rgba(6,35,20,0.5)]"
                        )}
                      >
                        /{plan.period}
                      </span>
                    </div>

                    {plan.promoLabel ? (
                      <p
                        className={cn(
                          "mt-2 font-mono text-[11.5px]",
                          inverted ? "text-[#4DEA9C]" : "text-[#118D4F]"
                        )}
                      >
                        {plan.promoLabel}
                      </p>
                    ) : (
                      <div className="mt-2 h-[18px]" aria-hidden="true" />
                    )}

                    <p
                      className={cn(
                        "mt-4 text-[14px] leading-[1.6]",
                        inverted ? "text-white/70" : "text-[rgba(6,35,20,0.62)]"
                      )}
                    >
                      {plan.description}
                    </p>

                    <div className="mt-6">
                      <button
                        type="button"
                        disabled={isPendingPro || switchingPlan}
                        onClick={() => handlePlanAction(plan.id)}
                        className={cn(
                          "inline-flex h-11 w-full items-center justify-center rounded-[2px] px-4 text-[14.5px] font-medium transition-colors disabled:opacity-60",
                          inverted
                            ? "bg-white text-[#062314] hover:bg-[#4DEA9C]"
                            : "border border-dashed border-[rgba(6,35,20,0.3)] bg-[#F5F7F6] text-[#062314] hover:border-[#062314] hover:bg-[#062314] hover:text-white"
                        )}
                      >
                        {isPendingPro
                          ? "Request pending review"
                          : isCurrent
                            ? "Go to dashboard"
                            : plan.ctaLabel}
                      </button>
                    </div>

                    <ul
                      className={cn(
                        "mt-7 flex flex-1 flex-col gap-3 border-t border-dashed pt-6",
                        inverted ? "border-white/15" : "border-[rgba(6,35,20,0.14)]"
                      )}
                    >
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className={cn(
                            "flex items-start gap-2.5 text-[14px]",
                            inverted ? "text-white/80" : "text-[rgba(6,35,20,0.7)]"
                          )}
                        >
                          <Check
                            className={cn(
                              "mt-0.5 size-4 shrink-0",
                              inverted ? "text-[#4DEA9C]" : "text-[#118D4F]"
                            )}
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
          <HeroPixelEdge fill="#F5F7F6" />
        </section>

        {/* Feature Comparison Matrix */}
        <section className="border-b border-dashed border-[rgba(6,35,20,0.12)] bg-[#F5F7F6] py-16 sm:py-20">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
            <EyebrowChip>Compare plans</EyebrowChip>
            <TypewriterHeading
              text="Every capability, side by side."
              className="mt-3 text-[clamp(1.5rem,2.4vw,1.9rem)] font-normal tracking-[-0.025em] text-[#062314]"
            />
            <ScrollReveal delay={0.08} className="mt-8 overflow-x-auto border border-dashed border-[rgba(6,35,20,0.2)] bg-white">
              <table className="w-full min-w-[560px] text-left text-[14px]">
                <thead className="border-b border-dashed border-[rgba(6,35,20,0.16)] text-[12.5px] text-[rgba(6,35,20,0.58)]">
                  <tr>
                    <th className="px-5 py-3.5 font-mono font-normal">Capability</th>
                    <th className="px-5 py-3.5 text-center font-mono font-normal">Hobby</th>
                    <th className="relative bg-[#F0FAF4] px-5 py-3.5 text-center font-mono font-medium text-[#062314]">
                      <CornerBrackets topOnly color="#118D4F" size={9} stroke={1.4} />
                      Developer
                    </th>
                    <th className="px-5 py-3.5 text-center font-mono font-normal">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.label}>
                      <td className="px-5 py-3.5 font-medium text-[var(--text-primary)]">
                        {row.label}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <MatrixCell value={row.hobby} />
                      </td>
                      <td className="bg-[var(--accent-subtle)]/40 px-5 py-3.5 text-center">
                        <MatrixCell value={row.dev} />
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <MatrixCell value={row.ent} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollReveal>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 sm:py-20">
          <div className="gd-container-narrow">
            <TypewriterHeading
              text="Frequently asked questions"
              className="text-[clamp(1.5rem,2.4vw,1.875rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
            />
            <ScrollReveal delay={0.06}>
              <Accordion className="mt-6">
              {FAQS.map((faq) => (
                <AccordionItem
                  key={faq.q}
                  value={faq.q}
                  className="border-b border-[var(--border-subtle)]"
                >
                  <AccordionTrigger className="py-4 text-[15px] font-medium text-[var(--text-primary)]">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
              </Accordion>
            </ScrollReveal>
            <p className="mt-8 text-[14px] text-[var(--text-secondary)]">
              Need custom terms or volume limits?{" "}
              <a
                href="mailto:gitdecode.support@gmail.com"
                className="font-medium text-[var(--accent)] underline underline-offset-4"
              >
                Contact sales
              </a>
              .
            </p>
          </div>
        </section>
        <ClosingCta />
      </main>
      <Footer />
    </div>
  );
}
