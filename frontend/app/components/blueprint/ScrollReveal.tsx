"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type TagName = "div" | "section" | "article" | "header" | "li" | "span";

/**
 * Blueprint scroll reveal wrapper.
 * Transitions opacity + blur(10px) + translateY(8px) -> crisp once on viewport entry.
 * Uses `once: true` so scrolling back up never re-hides content, and honors
 * `prefers-reduced-motion` purely via CSS fallback (never traps content hidden).
 */
export function ScrollReveal({
  children,
  delay = 0,
  as = "div",
  fadeOnly = false,
  immediate = false,
  threshold = 0.12,
  className,
  style,
  onReveal,
}: {
  children: ReactNode;
  delay?: number;
  as?: TagName;
  fadeOnly?: boolean;
  immediate?: boolean;
  threshold?: number;
  className?: string;
  style?: CSSProperties;
  onReveal?: () => void;
}) {
  const [inView, setInView] = useState(false);
  const elRef = useRef<HTMLElement | null>(null);
  const onRevealRef = useRef(onReveal);

  useEffect(() => {
    onRevealRef.current = onReveal;
  }, [onReveal]);

  useEffect(() => {
    if (immediate) {
      const raf = window.requestAnimationFrame(() => {
        setInView(true);
        onRevealRef.current?.();
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const node = elRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      const raf = window.requestAnimationFrame(() => {
        setInView(true);
        onRevealRef.current?.();
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            onRevealRef.current?.();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin: "0px 0px -6% 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [immediate, threshold]);

  const Tag = as;
  const mergedStyle: CSSProperties = {
    ...style,
    ...(delay ? ({ ["--d" as string]: `${delay}s` } as CSSProperties) : {}),
  };

  return (
    <Tag
      ref={elRef as never}
      className={cn(
        "gf-reveal gf-reveal-pending",
        fadeOnly && "gf-reveal-fade",
        inView && "gf-in",
        className
      )}
      style={mergedStyle}
    >
      {children}
    </Tag>
  );
}
