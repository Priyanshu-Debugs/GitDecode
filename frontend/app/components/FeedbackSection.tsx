"use client";

import { useState, useId } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { submitFeedback } from "@/app/lib/api";
import { validateEmail } from "@/app/lib/emailValidation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function FeedbackSection() {
  const nameId = useId();
  const emailId = useId();
  const messageId = useId();
  const nameErrId = useId();
  const emailErrId = useId();
  const messageErrId = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    message?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errors: typeof fieldErrors = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      errors.name = "Enter your name (at least 2 characters).";
    }
    const evalResult = validateEmail(email.trim());
    if (!evalResult.isValid) {
      errors.email = evalResult.message || "Enter a valid email address.";
    }
    if (message.trim().length < 5) {
      errors.message = "Write at least 5 characters so we can act on your feedback.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSuccessMsg(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const res = await submitFeedback({
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
      });
      setSuccessMsg(res.message || "Thank you—your feedback has been sent.");
      setName("");
      setEmail("");
      setMessage("");
      setFieldErrors({});
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not submit your feedback. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successMsg) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto max-w-[560px] rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center shadow-[var(--shadow-sm)]"
      >
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)]">
          <CheckCircle2 className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
          Feedback received
        </h2>
        <p className="mt-2 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
          {successMsg}
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => setSuccessMsg(null)}
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto flex max-w-[560px] flex-col gap-5 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={nameId} className="text-[13px] font-medium text-[var(--text-primary)]">
          Name
        </label>
        <Input
          id={nameId}
          name="name"
          autoComplete="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
          }}
          placeholder="Alex Rivera"
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? nameErrId : undefined}
        />
        <div className="min-h-[16px]" aria-live="polite">
          {fieldErrors.name && (
            <p id={nameErrId} className="text-[12px] text-[var(--status-danger)]">
              {fieldErrors.name}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={emailId} className="text-[13px] font-medium text-[var(--text-primary)]">
          Email
        </label>
        <Input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
          }}
          placeholder="alex@company.com"
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? emailErrId : undefined}
        />
        <div className="min-h-[16px]" aria-live="polite">
          {fieldErrors.email && (
            <p id={emailErrId} className="text-[12px] text-[var(--status-danger)]">
              {fieldErrors.email}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={messageId} className="text-[13px] font-medium text-[var(--text-primary)]">
          Message
        </label>
        <Textarea
          id={messageId}
          name="message"
          rows={5}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (fieldErrors.message) setFieldErrors((p) => ({ ...p, message: undefined }));
          }}
          placeholder="Share a feature request, bug report, or workflow improvement…"
          aria-invalid={Boolean(fieldErrors.message)}
          aria-describedby={fieldErrors.message ? messageErrId : undefined}
        />
        <div className="min-h-[16px]" aria-live="polite">
          {fieldErrors.message && (
            <p id={messageErrId} className="text-[12px] text-[var(--status-danger)]">
              {fieldErrors.message}
            </p>
          )}
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-danger)]"
        >
          {submitError}
        </div>
      )}

      <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Sending…" : "Send feedback"}
      </Button>
    </form>
  );
}
