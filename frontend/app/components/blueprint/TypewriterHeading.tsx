"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const SCRAMBLE_GLYPHS = "01/#[]_*<>";

/**
 * Dual `<h2>` scroll reveal:
 *   1. Parent `.gf-reveal` transitions `blur(10px) + translateY(8px)` -> crisp (`0.8s`).
 *   2. Visible text clears on entry and types in at ~28ms/char with optional
 *      monospace scramble tail (`.gf-scramble-tail`).
 *   3. Fires CSS `h2glitch 0.16s step-end` chromatic slice tear on entry (`gf-in`).
 * Reserves final footprint via an invisible sizing layer so CLS = 0.
 */
export function TypewriterHeading({
  text,
  as = "h2",
  delay = 0,
  charMs = 28,
  scrambleTail = true,
  className,
}: {
  text: string;
  as?: "h2" | "h3";
  delay?: number;
  charMs?: number;
  scrambleTail?: boolean;
  className?: string;
}) {
  const [inView, setInView] = useState(false);
  const [typedLen, setTypedLen] = useState<number>(text.length);
  const [tailGlyphs, setTailGlyphs] = useState<string>("");
  const containerRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const startTyping = () => {
      setInView(true);
      if (reduced) {
        setTypedLen(text.length);
        setTailGlyphs("");
        return;
      }

      let idx = 0;
      setTypedLen(0);

      const step = () => {
        idx += 1;
        setTypedLen(idx);

        if (idx < text.length) {
          if (scrambleTail) {
            const remaining = Math.min(2, text.length - idx);
            let tail = "";
            for (let k = 0; k < remaining; k++) {
              const ch = text[idx + k];
              tail +=
                ch === " "
                  ? " "
                  : SCRAMBLE_GLYPHS[(idx * 7 + k * 3) % SCRAMBLE_GLYPHS.length];
            }
            setTailGlyphs(tail);
          }
          timer = setTimeout(step, charMs);
        } else {
          setTailGlyphs("");
        }
      };

      // Slight delay so typing starts right as blur begins clearing
      timer = setTimeout(step, Math.max(40, delay * 1000 + 60));
    };

    if (typeof IntersectionObserver === "undefined") {
      const raf = window.requestAnimationFrame(startTyping);
      return () => {
        window.cancelAnimationFrame(raf);
        if (timer) clearTimeout(timer);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            startTyping();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -6% 0px" }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [text, delay, charMs, scrambleTail]);

  const Tag = as;
  const shown = text.slice(0, typedLen);

  return (
    <Tag
      ref={containerRef}
      aria-label={text}
      className={cn(
        "gf-reveal gf-reveal-pending relative",
        inView && "gf-in",
        className
      )}
      style={delay ? ({ ["--d" as string]: `${delay}s` } as CSSProperties) : undefined}
    >
      {/* Invisible full text reserves exact height & line wrapping (CLS = 0) */}
      <span aria-hidden="true" className="invisible block select-none">
        {text}
      </span>
      {/* Visible typed text with chromatic h2glitch on entry */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 block",
          inView && "gf-h2-on-in gf-in"
        )}
        style={delay ? ({ ["--d" as string]: `${delay}s` } as CSSProperties) : undefined}
      >
        {shown}
        {tailGlyphs && <span className="gf-scramble-tail">{tailGlyphs}</span>}
      </span>
    </Tag>
  );
}
