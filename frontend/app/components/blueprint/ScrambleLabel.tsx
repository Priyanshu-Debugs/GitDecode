"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const GLYPHS = "01_/#[]*";

/**
 * Crisp inline monospace scramble decoder for eyebrow chips and technical tags.
 * Decodes characters over ~240ms on viewport entry and/or fine-pointer hover,
 * with a muted emerald monospace tail.
 */
export function ScrambleLabel({
  text,
  hoverScramble = false,
  className,
}: {
  text: string;
  hoverScramble?: boolean;
  className?: string;
}) {
  const [settledCount, setSettledCount] = useState(text.length);
  const [tail, setTail] = useState("");
  const elRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef(false);

  const runScramble = useCallback(() => {
    if (activeRef.current) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    activeRef.current = true;
    const startIdx = Math.max(0, text.length - Math.min(text.length, 6));
    let step = startIdx;

    const tick = () => {
      step += 1;
      if (step >= text.length) {
        setSettledCount(text.length);
        setTail("");
        activeRef.current = false;
        return;
      }

      setSettledCount(step);
      const rem = Math.min(3, text.length - step);
      let scrambled = "";
      for (let i = 0; i < rem; i++) {
        const ch = text[step + i];
        scrambled += ch === " " ? " " : GLYPHS[(step * 5 + i * 3) % GLYPHS.length];
      }
      setTail(scrambled);
      timerRef.current = setTimeout(tick, 38);
    };

    timerRef.current = setTimeout(tick, 20);
  }, [text]);

  useEffect(() => {
    const node = elRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            runScramble();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (timerRef.current) clearTimeout(timerRef.current);
      activeRef.current = false;
    };
  }, [runScramble]);

  return (
    <span
      ref={elRef}
      aria-label={text}
      onMouseEnter={hoverScramble ? runScramble : undefined}
      className={cn("inline-block whitespace-nowrap", className)}
    >
      <span aria-hidden="true">{text.slice(0, settledCount)}</span>
      {tail && (
        <span aria-hidden="true" className="gf-scramble-tail">
          {tail}
        </span>
      )}
    </span>
  );
}
