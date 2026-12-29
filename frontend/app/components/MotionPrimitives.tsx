"use client";

import { ViewTransition } from "react";
import { motion } from "motion/react";

export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as const;

/**
 * Shared sliding tab indicator using Motion layoutId.
 * Survives rapid clicks and interruption without jumping.
 */
export function SlidingTabIndicator({
  layoutId = "active-tab-indicator",
  variant = "underline",
  className = "",
}: {
  layoutId?: string;
  variant?: "underline" | "pill";
  className?: string;
}) {
  if (variant === "pill") {
    return (
      <motion.span
        layoutId={layoutId}
        aria-hidden="true"
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className={`absolute inset-0 -z-0 rounded-[var(--radius-xs)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] ${className}`}
      />
    );
  }

  return (
    <motion.span
      layoutId={layoutId}
      aria-hidden="true"
      transition={{ duration: 0.2, ease: EASE_OUT }}
      className={`absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[var(--accent)] ${className}`}
    />
  );
}

/**
 * Directional page transition wrapper using React / Next.js ViewTransition.
 * Use ONLY in page components (never wrapping layout children).
 */
export function DirectionalPageTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ViewTransition
      enter={{
        "nav-forward": "nav-forward",
        "nav-back": "nav-back",
        default: "vt-fade",
      }}
      exit={{
        "nav-forward": "nav-forward",
        "nav-back": "nav-back",
        default: "none",
      }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
