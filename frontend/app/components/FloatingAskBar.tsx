"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { useAuth } from "@/app/lib/useAuth";
import { cn } from "@/lib/utils";

const SAMPLE_PROMPTS = [
  "How do I index a private repo?",
  "How is AST BFS different from RAG?",
  "Which languages are supported?",
  "Where are my API keys stored?",
];

export function FloatingAskBar() {
  const [visible, setVisible] = useState(false);
  const [overFooter, setOverFooter] = useState(false);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [promptIdx, setPromptIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [prefersReduced, setPrefersReduced] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { user } = useAuth(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const heroThreshold = Math.max(620, window.innerHeight * 0.92);
      setVisible(window.scrollY > heroThreshold);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setOverFooter(entries.some((e) => e.isIntersecting)),
      { threshold: 0.08 }
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (prefersReduced || focused || query.length > 0 || !visible) {
      return;
    }

    const fullText = SAMPLE_PROMPTS[promptIdx];
    let charIdx = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      if (!deleting) {
        charIdx += 1;
        setTyped(fullText.slice(0, charIdx));
        if (charIdx >= fullText.length) {
          timer = setTimeout(() => {
            deleting = true;
            tick();
          }, 1600);
        } else {
          timer = setTimeout(tick, 30);
        }
      } else {
        charIdx -= 2;
        if (charIdx <= 0) {
          setTyped("");
          setPromptIdx((i) => (i + 1) % SAMPLE_PROMPTS.length);
          return;
        }
        setTyped(fullText.slice(0, charIdx));
        timer = setTimeout(tick, 18);
      }
    };

    timer = setTimeout(tick, 120);
    return () => clearTimeout(timer);
  }, [promptIdx, prefersReduced, focused, query, visible]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = (query.trim() || SAMPLE_PROMPTS[promptIdx]).trim();
    const base = user ? "/dashboard" : "/auth/sign-in";
    router.push(`${base}?prompt=${encodeURIComponent(text)}`);
  };

  const isShown = visible && !overFooter;
  const showOverlay = !focused && query.length === 0;
  const displayPrompt = prefersReduced ? SAMPLE_PROMPTS[promptIdx] : typed;

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Ask GitDecode"
      className={cn(
        "fixed bottom-6 left-1/2 z-[75] flex h-[40px] w-[min(332px,calc(100vw-32px))] -translate-x-1/2 items-center gap-2 rounded-[2px] border border-dashed border-[rgba(6,35,20,0.22)] bg-white/55 pr-[4.5px] pl-[12.5px] backdrop-blur-[32px] transition-[opacity,transform,border-color] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
        "focus-within:border-[#118D4F]/70 focus-within:bg-white/82",
        isShown
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0"
      )}
      style={{
        boxShadow:
          "0 8px 28px -10px rgba(6, 35, 20, 0.22), 0 1px 2px rgba(6, 35, 20, 0.06)",
      }}
    >
      <div
        className="relative flex min-w-0 flex-1 items-center overflow-hidden"
        onClick={() => inputRef.current?.focus()}
      >
        <input
          id="floating-ask-input"
          name="askPrompt"
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Ask about a repository or architecture"
          className="h-8 w-full min-w-0 bg-transparent text-[13px] tracking-[-0.01em] text-[#062314] outline-none placeholder:text-transparent"
          placeholder={SAMPLE_PROMPTS[promptIdx]}
        />

        {showOverlay && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-nowrap"
            style={{
              maskImage: "linear-gradient(90deg, #000 0%, #000 84%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(90deg, #000 0%, #000 84%, transparent 100%)",
            }}
          >
            <span
              key={promptIdx}
              className="gf-ask-tear font-mono text-[12px] tracking-[-0.01em] text-[rgba(6,35,20,0.64)]"
            >
              {displayPrompt}
            </span>
            {!prefersReduced && (
              <span className="ml-[1px] inline-block h-[13px] w-[1.5px] shrink-0 bg-[#118D4F]" />
            )}
          </div>
        )}
      </div>

      <button
        type="submit"
        aria-label="Ask GitDecode"
        className="gf-pill inline-flex size-[31px] shrink-0 items-center justify-center rounded-[2px] bg-[#118D4F] text-white hover:bg-[#0F7A44]"
      >
        <ArrowUp className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
      </button>
    </form>
  );
}
