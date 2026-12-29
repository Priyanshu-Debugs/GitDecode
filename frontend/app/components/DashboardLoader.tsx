"use client";

import { BrandMark } from "./BrandMark";

export default function DashboardLoader({
  label = "Loading workspace…",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh w-full flex-col items-center justify-center gap-5 bg-[var(--bg-canvas)] px-4"
    >
      <BrandMark size={32} />
      <div className="h-1 w-40 overflow-hidden rounded-full bg-[var(--border-subtle)]">
        <div
          className="h-full w-1/2 rounded-full bg-[var(--accent)]"
          style={{
            animation: "gd-skeleton-pulse 1.2s ease-in-out infinite",
          }}
        />
      </div>
      <p className="text-[13px] font-medium text-[var(--text-tertiary)]">
        {label}
      </p>
    </div>
  );
}
