"use client";

import { useState, useEffect, useId } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Tag, Check, Loader2 } from "lucide-react";
import { BrandMark } from "@/app/components/BrandMark";
import { useAuth } from "@/app/lib/useAuth";
import { submitProRequest } from "@/app/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth(true);
  const ids = {
    firstName: useId(),
    lastName: useId(),
    mobile: useId(),
    email: useId(),
    address: useId(),
    coupon: useId(),
  };

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponValid, setCouponValid] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.email) {
      setEmail(user.email);
    }
  }, [user]);

  const handleCouponChange = (val: string) => {
    setCouponCode(val);
    setCouponValid(val.trim().toUpperCase() === "GOPROFREE");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!couponValid) {
      setError("Enter a valid promotional code (for example, GOPROFREE) to complete your request.");
      return;
    }

    if (!firstName.trim() || !lastName.trim() || !mobile.trim() || !email.trim() || !address.trim()) {
      setError("Fill in all required billing details before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      await submitProRequest({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        address: address.trim(),
        coupon_code: couponCode.trim().toUpperCase(),
      });
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit your upgrade request. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="gd-container flex h-[var(--navbar-height)] items-center justify-between">
          <Link href="/">
            <BrandMark size={24} />
          </Link>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to pricing
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex-1 py-12 sm:py-16">
        <div className="gd-container">
          {authLoading ? (
            <div className="mx-auto grid max-w-[960px] gap-8 lg:grid-cols-[1.35fr_1fr]">
              <div className="gd-skeleton h-[460px] rounded-[var(--radius-lg)]" />
              <div className="gd-skeleton h-[300px] rounded-[var(--radius-lg)]" />
            </div>
          ) : submitted ? (
            <div className="mx-auto max-w-[520px] rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center shadow-[var(--shadow-sm)]">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)]">
                <CheckCircle2 className="size-6" aria-hidden="true" />
              </span>
              <h1 className="mt-5 text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Upgrade request submitted
              </h1>
              <p className="mt-2 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                Our team is reviewing your Developer Pro request. Your account
                will unlock automatically once approved.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Button render={<Link href="/dashboard" />}>
                  Go to dashboard
                </Button>
                <Button variant="outline" render={<Link href="/pricing" />}>
                  View plans
                </Button>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[960px]">
              <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                Upgrade to Developer
              </h1>
              <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
                Complete the details below to submit your Pro activation request.
              </p>

              <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
                {/* Form */}
                <form
                  onSubmit={handleSubmit}
                  className="flex flex-col gap-5 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)] sm:p-7"
                  noValidate
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={ids.firstName} className="text-[13px] font-medium text-[var(--text-primary)]">
                        First name
                      </label>
                      <Input
                        id={ids.firstName}
                        name="firstName"
                        autoComplete="given-name"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Priyanshu"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={ids.lastName} className="text-[13px] font-medium text-[var(--text-primary)]">
                        Last name
                      </label>
                      <Input
                        id={ids.lastName}
                        name="lastName"
                        autoComplete="family-name"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Patel"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={ids.email} className="text-[13px] font-medium text-[var(--text-primary)]">
                        Work email
                      </label>
                      <Input
                        id={ids.email}
                        name="email"
                        type="email"
                        autoComplete="email"
                        spellCheck={false}
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={ids.mobile} className="text-[13px] font-medium text-[var(--text-primary)]">
                        Phone number
                      </label>
                      <Input
                        id={ids.mobile}
                        name="mobile"
                        type="tel"
                        autoComplete="tel"
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="+91 98765 43210"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={ids.address} className="text-[13px] font-medium text-[var(--text-primary)]">
                      Billing address
                    </label>
                    <Textarea
                      id={ids.address}
                      name="address"
                      autoComplete="street-address"
                      rows={3}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street address, city, postal code…"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={ids.coupon} className="text-[13px] font-medium text-[var(--text-primary)]">
                      Promotional code
                    </label>
                    <div className="relative">
                      <Tag
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-tertiary)]"
                        aria-hidden="true"
                      />
                      <Input
                        id={ids.coupon}
                        name="coupon"
                        autoComplete="off"
                        spellCheck={false}
                        value={couponCode}
                        onChange={(e) => handleCouponChange(e.target.value)}
                        placeholder="GOPROFREE"
                        className="pl-9 font-mono uppercase"
                      />
                    </div>
                    <p
                      className="min-h-[18px] text-[12px]"
                      aria-live="polite"
                    >
                      {couponValid ? (
                        <span className="font-medium text-[var(--status-success)]">
                          Code GOPROFREE applied — 100% beta discount.
                        </span>
                      ) : couponCode.trim() ? (
                        <span className="text-[var(--text-tertiary)]">
                          Use code <code className="font-mono">GOPROFREE</code> for beta activation.
                        </span>
                      ) : null}
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-danger)]"
                    >
                      {error}
                    </div>
                  )}

                  <Button type="submit" size="lg" disabled={submitting} className="w-full">
                    {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                    {submitting ? "Submitting request…" : "Submit upgrade request"}
                  </Button>
                </form>

                {/* Order Summary */}
                <aside className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)] lg:sticky lg:top-[88px]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      Order summary
                    </h2>
                    <Badge variant="default">Developer Pro</Badge>
                  </div>

                  <ul className="mt-5 flex flex-col gap-2.5 border-b border-[var(--border-subtle)] pb-5 text-[13px] text-[var(--text-secondary)]">
                    {[
                      "Public and private repository sync",
                      "Depth-3 deep-scan BFS traversal",
                      "Priority ingestion & context caching",
                      "Unlimited diagram compilations",
                    ].map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <Check className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <dl className="mt-5 flex flex-col gap-2.5 text-[14px]">
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>List price</dt>
                      <dd className="line-through tabular-nums">₹1,999</dd>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Introductory offer</dt>
                      <dd className="tabular-nums">₹999/month</dd>
                    </div>
                    {couponValid && (
                      <div className="flex justify-between font-medium text-[var(--status-success)]">
                        <dt>GOPROFREE discount</dt>
                        <dd className="tabular-nums">−₹999</dd>
                      </div>
                    )}
                    <div className="mt-1 flex justify-between border-t border-[var(--border-subtle)] pt-3 text-[16px] font-semibold text-[var(--text-primary)]">
                      <dt>Total due today</dt>
                      <dd className="tabular-nums">{couponValid ? "₹0" : "₹999"}</dd>
                    </div>
                  </dl>
                </aside>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
