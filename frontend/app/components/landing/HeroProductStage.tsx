"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Search,
  Home,
  Settings,
  MessageSquare,
  Plus,
  Play,
  Pause,
  RotateCcw,
  FileCode2,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronDown,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  Download,
  FileDown,
  RefreshCw,
  Activity,
  Brain,
  X,
} from "lucide-react";
import { BrandMark } from "../BrandMark";
import { ProviderIcon } from "../ProviderIcon";
import { EASE_OUT } from "../MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  DEMO_GRAPH_NODES,
  DEMO_GRAPH_EDGES,
  DEMO_DIAGRAMS,
  DEMO_LANG_BREAKDOWN,
  DEMO_BLAST_MODULES,
} from "./demoData";

const NvlGraphViewer = dynamic(
  () => import("@/components/ui/NvlGraphViewer"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#FAFBFC]">
        <Skeleton className="h-[78%] w-[88%] rounded-[var(--radius-md)]" />
      </div>
    ),
  }
);

const MermaidDiagram = dynamic(
  () => import("@/components/ui/MermaidDiagram").then((m) => m.MermaidDiagram),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[var(--bg-surface)]">
        <Skeleton className="h-[74%] w-[86%] rounded-[var(--radius-md)]" />
      </div>
    ),
  }
);

type RepoTab = "chat" | "report" | "graph" | "diagrams" | "insights";
type DiagramTab = "arch" | "flow" | "data";

const REPO_TABS: { id: RepoTab; label: string; durationMs: number }[] = [
  { id: "chat", label: "Chat", durationMs: 5400 },
  { id: "report", label: "Report", durationMs: 3200 },
  { id: "graph", label: "Graph", durationMs: 4600 },
  { id: "diagrams", label: "Diagrams", durationMs: 3800 },
  { id: "insights", label: "Insights", durationMs: 3800 },
];

const DEMO_PROMPT = "Where are webhook signatures validated before charging an invoice?";

const SIDEBAR_REPOS = [
  { name: "payments-api", active: true },
  { name: "auth-service", active: false },
  { name: "web-portal", active: false },
];

const SIDEBAR_CHATS = [
  { repo: "payments-api", date: "Dec 29" },
  { repo: "auth-service", date: "Dec 27" },
  { repo: "web-portal", date: "Dec 24" },
];

const DIAGRAM_TABS: { id: DiagramTab; label: string }[] = [
  { id: "arch", label: "System architecture" },
  { id: "flow", label: "User flow" },
  { id: "data", label: "Data flow" },
];

export function HeroProductStage() {
  const prefersReduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [activeTab, setActiveTab] = useState<RepoTab>("chat");
  const [progress, setProgress] = useState(0);

  // Chat tab state
  const [typedPrompt, setTypedPrompt] = useState("");
  const [chatSent, setChatSent] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [answerShown, setAnswerShown] = useState(false);
  const [codeDrawerOpen, setCodeDrawerOpen] = useState(false);

  // Graph tab state (real NvlGraphViewer)
  const [graphSearch, setGraphSearch] = useState("");

  // Diagrams tab state (real MermaidDiagram)
  const [diagramTab, setDiagramTab] = useState<DiagramTab>("arch");

  // Insights tab state
  const [blastFile, setBlastFile] = useState("src/auth/verify.ts");
  const [blastScanned, setBlastScanned] = useState(false);

  // Virtual cursor
  const [cursor, setCursor] = useState({ x: 380, y: 260, visible: false, clicking: false });

  const effectivePlaying = isPlaying && !prefersReduced;
  const effectiveChatSent = chatSent || Boolean(prefersReduced);
  const effectiveAnswerShown = answerShown || Boolean(prefersReduced);
  const effectiveTypedPrompt = prefersReduced ? DEMO_PROMPT : typedPrompt;

  const moveCursorTo = useCallback((targetKey: string, fx = 0.65, fy = 0.55) => {
    const stage = stageRef.current;
    if (!stage) return;
    const el = stage.querySelector<HTMLElement>(`[data-demo-target="${targetKey}"]`);
    if (!el) return;
    const sr = stage.getBoundingClientRect();
    const tr = el.getBoundingClientRect();
    setCursor((c) => ({
      ...c,
      visible: true,
      x: tr.left - sr.left + tr.width * fx,
      y: tr.top - sr.top + tr.height * fy,
    }));
  }, []);

  const pauseForManualControl = useCallback(() => {
    setIsPlaying(false);
    setCursor((c) => ({ ...c, visible: false, clicking: false }));
  }, []);

  const jumpToChapter = useCallback(
    (tab: RepoTab, manual = false) => {
      if (manual) pauseForManualControl();
      setActiveTab(tab);
      setProgress(0);
      setCodeDrawerOpen(false);
      if (manual) {
        if (tab === "chat") {
          setTypedPrompt(DEMO_PROMPT);
          setChatSent(true);
          setAnswerShown(true);
          setTraceOpen(false);
        }
        if (tab === "insights") setBlastScanned(true);
      }
    },
    [pauseForManualControl]
  );

  const handleRestart = () => {
    setActiveTab("chat");
    setProgress(0);
    setTypedPrompt("");
    setChatSent(false);
    setTraceOpen(false);
    setAnswerShown(false);
    setCodeDrawerOpen(false);
    setGraphSearch("");
    setDiagramTab("arch");
    setBlastScanned(false);
    setIsPlaying(true);
  };

  // Auto-playing guided tour matching the exact real dashboard tab order:
  // Chat -> Report -> Graph -> Diagrams -> Insights
  useEffect(() => {
    if (!effectivePlaying) return;

    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(() => resolve(), ms);
        timers.push(id);
      });

    const chapterInfo = REPO_TABS.find((t) => t.id === activeTab) || REPO_TABS[0];
    const startTs = performance.now();
    const rafTick = () => {
      if (cancelled) return;
      const pct = Math.min(100, ((performance.now() - startTs) / chapterInfo.durationMs) * 100);
      setProgress(pct);
      if (pct < 100) rafId = window.requestAnimationFrame(rafTick);
    };
    let rafId = window.requestAnimationFrame(rafTick);

    const runChapter = async () => {
      const clickAt = async (target: string, fx = 0.7, fy = 0.55) => {
        moveCursorTo(target, fx, fy);
        await wait(520);
        if (cancelled) return;
        setCursor((c) => ({ ...c, clicking: true }));
        await wait(140);
        if (cancelled) return;
        setCursor((c) => ({ ...c, clicking: false }));
      };

      if (activeTab === "chat") {
        setTypedPrompt("");
        setChatSent(false);
        setTraceOpen(false);
        setAnswerShown(false);
        setCodeDrawerOpen(false);

        await wait(320);
        if (cancelled) return;
        moveCursorTo("composer-input", 0.3, 0.48);
        await wait(360);

        for (let i = 4; i <= DEMO_PROMPT.length; i += 4) {
          if (cancelled) return;
          setTypedPrompt(DEMO_PROMPT.slice(0, i));
          await wait(28);
        }
        setTypedPrompt(DEMO_PROMPT);
        await wait(180);
        if (cancelled) return;

        await clickAt("send-btn", 0.5, 0.5);
        if (cancelled) return;
        setChatSent(true);
        setTraceOpen(true);

        await wait(780);
        if (cancelled) return;
        setTraceOpen(false);
        setAnswerShown(true);

        await wait(900);
        if (cancelled) return;
        await clickAt("citation-pill", 0.55, 0.55);
        if (cancelled) return;
        setCodeDrawerOpen(true);

        await wait(1200);
        if (cancelled) return;
        await clickAt("tab-report", 0.65, 0.55);
        if (cancelled) return;
        setCodeDrawerOpen(false);
        setActiveTab("report");
        setProgress(0);
      } else if (activeTab === "report") {
        await wait(1150);
        if (cancelled) return;
        moveCursorTo("report-pdf-btn", 0.55, 0.55);
        await wait(1150);
        if (cancelled) return;
        await clickAt("tab-graph", 0.65, 0.55);
        if (cancelled) return;
        setActiveTab("graph");
        setProgress(0);
      } else if (activeTab === "graph") {
        setGraphSearch("");
        await wait(1800);
        if (cancelled) return;
        moveCursorTo("graph-search", 0.45, 0.5);
        await wait(950);
        if (cancelled) return;
        setGraphSearch("stripe");
        await wait(1100);
        if (cancelled) return;
        await clickAt("tab-diagrams", 0.65, 0.55);
        if (cancelled) return;
        setGraphSearch("");
        setActiveTab("diagrams");
        setProgress(0);
      } else if (activeTab === "diagrams") {
        setDiagramTab("arch");
        await wait(1300);
        if (cancelled) return;
        await clickAt("diagram-tab-data", 0.6, 0.5);
        if (cancelled) return;
        setDiagramTab("data");
        await wait(1500);
        if (cancelled) return;
        await clickAt("tab-insights", 0.65, 0.55);
        if (cancelled) return;
        setActiveTab("insights");
        setProgress(0);
      } else if (activeTab === "insights") {
        setBlastScanned(false);
        await wait(850);
        if (cancelled) return;
        await clickAt("blast-scan-btn", 0.55, 0.55);
        if (cancelled) return;
        setBlastScanned(true);
        await wait(1800);
        if (cancelled) return;
        await clickAt("tab-chat", 0.65, 0.55);
        if (cancelled) return;
        setActiveTab("chat");
        setProgress(0);
      }
    };

    void runChapter();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      window.cancelAnimationFrame(rafId);
    };
  }, [effectivePlaying, activeTab, moveCursorTo]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.58, delay: 0.16, ease: EASE_OUT }}
      className="mx-auto w-full max-w-[1160px]"
    >
      {/* REAL DASHBOARD SHELL REPLICA (exact layout.tsx geometry & tokens) */}
      <div
        ref={stageRef}
        className="relative overflow-hidden rounded-[2px] border border-[rgba(6,35,20,0.18)] bg-[var(--bg-surface)]"
        aria-label="Interactive GitDecode dashboard replica"
      >
        <div className="grid h-[560px] grid-cols-1 md:grid-cols-[236px_1fr] lg:h-[580px]">
          {/* EXACT LEFT SIDEBAR (mirrors dashboard/layout.tsx) */}
          <aside className="hidden h-full flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:flex">
            <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
              <BrandMark size={20} />
              <span className="inline-flex size-6 items-center justify-center rounded-[var(--radius-xs)] text-[var(--text-tertiary)]">
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </span>
            </div>

            <div className="px-3 pt-3">
              <div className="flex h-8 w-full items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-tertiary)] shadow-[var(--shadow-xs)]">
                <Search className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Search…</span>
                <kbd className="ml-auto rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 py-0.5 font-mono text-[10px]">
                  ⌘K
                </kbd>
              </div>
            </div>

            <nav aria-label="Preview sidebar" className="flex flex-1 flex-col gap-5 overflow-hidden px-3 py-4">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)]">
                  <Home className="size-4 shrink-0" aria-hidden="true" />
                  <span>Overview</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)]">
                  <Settings className="size-4 shrink-0" aria-hidden="true" />
                  <span>Settings</span>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between px-2.5 text-[11px] font-semibold text-[var(--text-tertiary)]">
                  <span>Repositories</span>
                  <span className="tabular-nums">3</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  {SIDEBAR_REPOS.map((repo) => (
                    <div
                      key={repo.name}
                      className={cn(
                        "flex items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[13px]",
                        repo.active
                          ? "bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                          : "text-[var(--text-secondary)]"
                      )}
                      translate="no"
                    >
                      <span className="size-1.5 shrink-0 rounded-full bg-[var(--status-success)]" aria-hidden="true" />
                      <span className="truncate">{repo.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex-1">
                <div className="mb-1.5 flex items-center justify-between px-2.5">
                  <span className="text-[11px] font-semibold text-[var(--text-tertiary)]">
                    Recent chats
                  </span>
                  <Plus className="size-3.5 text-[var(--text-tertiary)]" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-0.5">
                  {SIDEBAR_CHATS.map((chat) => (
                    <div
                      key={chat.repo}
                      className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[12.5px] text-[var(--text-secondary)]"
                    >
                      <MessageSquare className="size-3.5 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate" translate="no">
                        {chat.repo}
                      </span>
                      <span className="shrink-0 text-[10.5px] text-[var(--text-tertiary)] tabular-nums">
                        {chat.date}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </nav>

            <div className="border-t border-[var(--border-subtle)] p-2.5">
              <div className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5">
                <span className="flex size-6.5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-[11px] font-semibold text-[var(--accent)]">
                  PR
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--text-primary)]">
                  User
                </span>
                <Badge variant="default">Pro</Badge>
              </div>
            </div>
          </aside>

          {/* EXACT MAIN COLUMN (mirrors dashboard/layout.tsx) */}
          <div className="relative flex min-w-0 flex-col overflow-hidden bg-[var(--bg-surface)]">
            {/* Exact Topbar: Breadcrumb left, 5 Tabs + Account Avatar RIGHT */}
            <header className="relative flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 sm:px-5">
              <nav aria-label="Preview breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <span className="hidden rounded-[var(--radius-xs)] px-1 py-0.5 text-[var(--text-secondary)] sm:inline">
                  Workspace
                </span>
                <span className="hidden text-[var(--border-strong)] sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-[var(--text-primary)]" translate="no">
                  payments-api
                </span>
              </nav>

              <div className="flex h-full items-center gap-2">
                <div
                  role="tablist"
                  aria-label="Dashboard views"
                  className="flex h-full items-center gap-0.5 overflow-x-auto"
                >
                  {REPO_TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        data-demo-target={`tab-${tab.id}`}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => jumpToChapter(tab.id, true)}
                        className={cn(
                          "relative flex h-full shrink-0 items-center px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-[var(--dur-micro)] sm:px-3",
                          active
                            ? "text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        )}
                      >
                        {tab.label}
                        {active && (
                          <motion.span
                            layoutId="hero-real-topbar-tab"
                            transition={{ duration: 0.2, ease: EASE_OUT }}
                            className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[var(--accent)]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <span
                  aria-hidden="true"
                  className="hidden size-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--accent)] sm:inline-flex"
                >
                  PR
                </span>
              </div>

              {/* Subtle playback progress hairline */}
              {effectivePlaying && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left bg-[var(--accent)]/35"
                  style={{ transform: `scaleX(${progress / 100})` }}
                />
              )}
            </header>

            {/* VIEWPORT BODY */}
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                {/* ── TAB 1: EXACT RepoChatView ── */}
                {activeTab === "chat" && (
                  <motion.div
                    key="chat"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="relative flex h-full flex-col bg-[var(--bg-surface)]"
                  >
                    <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-7">
                      <div className="mx-auto flex w-full max-w-[700px] flex-col gap-5">
                        {!effectiveChatSent && (
                          <div className="flex flex-col items-center py-10 text-center">
                            <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                              Ask anything about{" "}
                              <span className="font-mono text-[18.5px]" translate="no">
                                payments-api
                              </span>
                            </h3>
                            <p className="mt-1.5 max-w-[420px] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                              Responses traverse the indexed AST dependency graph and cite exact source files.
                            </p>
                            <div className="mt-6 grid w-full max-w-[540px] gap-2 sm:grid-cols-2">
                              {[
                                "Summarize the high-level architecture of this repository",
                                "Where is authentication and authorization handled?",
                              ].map((prompt) => (
                                <div
                                  key={prompt}
                                  className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-[12.5px] font-medium text-[var(--text-primary)]"
                                >
                                  {prompt}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {effectiveChatSent && (
                          <>
                            <div className="flex justify-end">
                              <div className="max-w-[82%] rounded-[var(--radius-md)] bg-[var(--bg-subtle)] px-4 py-2.5 text-[13.5px] leading-[1.6] text-[var(--text-primary)]">
                                {DEMO_PROMPT}
                              </div>
                            </div>

                            <article className="flex flex-col gap-3">
                              <div className="inline-flex w-fit items-center gap-1.5 text-[12px] text-[var(--text-tertiary)]">
                                <Brain className="size-3.5" aria-hidden="true" />
                                <span>
                                  {effectiveAnswerShown
                                    ? "Reasoning trace (3 steps)"
                                    : "Traversing AST dependency graph…"}
                                </span>
                                <ChevronDown className={cn("size-3.5 transition-transform", traceOpen && "rotate-180")} aria-hidden="true" />
                              </div>

                              {traceOpen && (
                                <div className="flex flex-col gap-1 border-l border-[var(--border-subtle)] pl-3 text-[12px] text-[var(--text-tertiary)]">
                                  <span>1. Resolved verifyWebhookSignature in src/webhooks/stripe.ts</span>
                                  <span>2. Traversed 2 AST hops → checkout/charge.ts, routes/billing.ts</span>
                                </div>
                              )}

                              {effectiveAnswerShown && (
                                <>
                                  <p className="text-[13.5px] leading-[1.65] text-[var(--text-primary)]">
                                    Webhook HMAC verification executes synchronously inside{" "}
                                    <code className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[0.84em]">
                                      verifyWebhookSignature()
                                    </code>{" "}
                                    before the event is handed off to invoice settlement.
                                  </p>

                                  <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[#F8F9FA]">
                                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                                      <span>typescript · src/webhooks/stripe.ts</span>
                                      <span className="inline-flex items-center gap-1">
                                        <Copy className="size-3" aria-hidden="true" />
                                        Copy
                                      </span>
                                    </div>
                                    <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-[1.6] text-[var(--text-primary)]">
                                      <code>{`export function verifyWebhookSignature(raw: Buffer, sig: string) {
  const event = stripe.webhooks.constructEvent(raw, sig, SECRET);
  return event.type === "invoice.finalized" ? settleInvoice(event.data) : null;
}`}</code>
                                    </pre>
                                  </div>

                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    <button
                                      type="button"
                                      data-demo-target="citation-pill"
                                      onClick={() => {
                                        pauseForManualControl();
                                        setCodeDrawerOpen(true);
                                      }}
                                      className={cn(
                                        "inline-flex items-center gap-1 rounded-[var(--radius-xs)] border px-2 py-1 font-mono text-[11px] transition-colors",
                                        codeDrawerOpen
                                          ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                                          : "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-subtle)] hover:text-[var(--accent)]"
                                      )}
                                    >
                                      <FileCode2 className="size-3 shrink-0" aria-hidden="true" />
                                      src/webhooks/stripe.ts
                                      <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                                    </button>
                                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-xs)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
                                      <FileCode2 className="size-3 shrink-0" aria-hidden="true" />
                                      src/checkout/charge.ts
                                      <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1 pt-0.5 text-[var(--text-tertiary)]">
                                    <span className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-xs)] px-2 text-[12px]">
                                      <Copy className="size-3.5" aria-hidden="true" />
                                      Copy
                                    </span>
                                    <span className="inline-flex size-7 items-center justify-center"><ThumbsUp className="size-3.5" aria-hidden="true" /></span>
                                    <span className="inline-flex size-7 items-center justify-center"><ThumbsDown className="size-3.5" aria-hidden="true" /></span>
                                    <span className="inline-flex size-7 items-center justify-center"><Trash2 className="size-3.5" aria-hidden="true" /></span>
                                  </div>
                                </>
                              )}
                            </article>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Exact ChatInput Footer */}
                    <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-7">
                      <div
                        data-demo-target="composer-input"
                        className="mx-auto max-w-[700px] rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-sm)]"
                      >
                        <div className="min-h-[30px] px-2 py-1 text-[13.5px] text-[var(--text-primary)]">
                          {effectiveChatSent || !effectiveTypedPrompt ? (
                            <span className="text-[var(--text-tertiary)]">
                              Ask anything about this codebase…
                            </span>
                          ) : (
                            <span>
                              {effectiveTypedPrompt}
                              <span className="ml-px inline-block h-4 w-[1.5px] align-middle bg-[var(--accent)]" />
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 px-1">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] font-medium text-[var(--text-primary)]">
                              <ProviderIcon provider="google" size={14} />
                              <span>Gemini 3.5 Flash Lite</span>
                              <ChevronDown className="size-3 text-[var(--text-tertiary)]" aria-hidden="true" />
                            </span>
                            <Badge variant="default">Pro</Badge>
                          </div>
                          <button
                            type="button"
                            data-demo-target="send-btn"
                            aria-label="Send message"
                            onClick={() => {
                              pauseForManualControl();
                              setTypedPrompt(DEMO_PROMPT);
                              setChatSent(true);
                              setAnswerShown(true);
                            }}
                            className="inline-flex size-8 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[var(--shadow-xs)]"
                          >
                            <ArrowUp className="size-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Exact Slide-Out Source File Sheet */}
                    <AnimatePresence>
                      {codeDrawerOpen && (
                        <motion.div
                          initial={{ x: "100%" }}
                          animate={{ x: 0 }}
                          exit={{ x: "100%" }}
                          transition={{ duration: 0.24, ease: EASE_OUT }}
                          className="absolute inset-y-0 right-0 z-20 hidden w-[320px] flex-col border-l border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] sm:flex"
                        >
                          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                            <span className="truncate font-mono text-[12px] font-semibold text-[var(--text-primary)]">
                              src/webhooks/stripe.ts
                            </span>
                            <button
                              type="button"
                              aria-label="Close file viewer"
                              onClick={() => {
                                pauseForManualControl();
                                setCodeDrawerOpen(false);
                              }}
                              className="rounded p-1 text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                            >
                              <X className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                          <pre className="flex-1 overflow-auto bg-[#F8F9FA] p-4 font-mono text-[11.5px] leading-[1.7] text-[var(--text-primary)]">
                            <code>{`15  import Stripe from "stripe";
16  import { settleInvoice } from "./charge";
17
18  export function verifyWebhookSignature(
19    raw: Buffer,
20    sig: string
21  ) {
22    const event = stripe.webhooks.constructEvent(
23      raw, sig, process.env.WEBHOOK_SECRET!
24    );
25    return event.type === "invoice.finalized"
26      ? settleInvoice(event.data)
27      : null;
28  }`}</code>
                          </pre>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {/* ── TAB 2: EXACT RepoReportView ── */}
                {activeTab === "report" && (
                  <motion.div
                    key="report"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="h-full overflow-y-auto bg-[var(--bg-canvas)] px-4 py-6 sm:px-8"
                  >
                    <div className="mx-auto max-w-[760px]">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                            Architecture audit
                          </h2>
                          <p className="mt-0.5 text-[12px] text-[var(--text-tertiary)] tabular-nums">
                            Generated Dec 29, 2026
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span data-demo-target="report-pdf-btn">
                            <Button variant="outline" size="sm" type="button">
                              <Download className="size-3.5" aria-hidden="true" />
                              Export PDF
                            </Button>
                          </span>
                          <Button variant="outline" size="sm" type="button">
                            <FileDown className="size-3.5" aria-hidden="true" />
                            Markdown
                          </Button>
                          <Button variant="outline" size="sm" type="button">
                            <RefreshCw className="size-3.5" aria-hidden="true" />
                            Regenerate
                          </Button>
                          <Button variant="ghost" size="icon-sm" type="button" aria-label="Delete report">
                            <Trash2 className="size-4 text-[var(--status-danger)]" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>

                      <article className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-7 shadow-[var(--shadow-sm)] sm:px-9">
                        <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                          payments-api Architecture Summary
                        </h3>
                        <h4 className="mt-4 border-b border-[var(--border-subtle)] pb-1 text-[15.5px] font-semibold text-[var(--text-primary)]">
                          1. System Overview &amp; Boundaries
                        </h4>
                        <p className="mt-2.5 text-[13.5px] leading-[1.68] text-[var(--text-secondary)]">
                          The repository implements a billing ingestion pipeline backed by
                          synchronous Stripe HMAC signature verification, asynchronous
                          Inngest workers for idempotent retries, and transactional ledger
                          commits written to PostgreSQL.
                        </p>
                        <h4 className="mt-5 border-b border-[var(--border-subtle)] pb-1 text-[15.5px] font-semibold text-[var(--text-primary)]">
                          2. Critical Modules &amp; Fan-In Risk
                        </h4>
                        <div className="mt-3 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-subtle)]">
                          <table className="w-full text-left text-[12.5px]">
                            <thead className="bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-tertiary)]">
                              <tr>
                                <th className="px-3.5 py-2 font-medium">Module</th>
                                <th className="px-3.5 py-2 font-medium">Role</th>
                                <th className="px-3.5 py-2 text-right font-medium">Dependents</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-subtle)]">
                              <tr>
                                <td className="px-3.5 py-2 font-mono text-[12px] text-[var(--text-primary)]">src/auth/verify.ts</td>
                                <td className="px-3.5 py-2 text-[var(--text-secondary)]">JWT &amp; scope validation</td>
                                <td className="px-3.5 py-2 text-right font-medium text-[var(--status-warning)] tabular-nums">16</td>
                              </tr>
                              <tr>
                                <td className="px-3.5 py-2 font-mono text-[12px] text-[var(--text-primary)]">src/checkout/charge.ts</td>
                                <td className="px-3.5 py-2 text-[var(--text-secondary)]">Invoice settlement engine</td>
                                <td className="px-3.5 py-2 text-right font-medium text-[var(--text-primary)] tabular-nums">9</td>
                              </tr>
                              <tr>
                                <td className="px-3.5 py-2 font-mono text-[12px] text-[var(--text-primary)]">src/webhooks/stripe.ts</td>
                                <td className="px-3.5 py-2 text-[var(--text-secondary)]">Webhook HMAC verifier</td>
                                <td className="px-3.5 py-2 text-right font-medium text-[var(--text-primary)] tabular-nums">6</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </article>
                    </div>
                  </motion.div>
                )}

                {/* ── TAB 3: EXACT RepoGraphView + REAL NvlGraphViewer ── */}
                {activeTab === "graph" && (
                  <motion.div
                    key="graph"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    onPointerDown={() => pauseForManualControl()}
                    className="flex h-full flex-col bg-[var(--bg-canvas)] p-3 sm:p-4"
                  >
                    <div className="mb-2.5 flex items-center justify-between gap-3">
                      <div className="relative w-full max-w-[280px]">
                        <Search
                          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--text-tertiary)]"
                          aria-hidden="true"
                        />
                        <input
                          data-demo-target="graph-search"
                          type="search"
                          value={graphSearch}
                          onChange={(e) => {
                            pauseForManualControl();
                            setGraphSearch(e.target.value);
                          }}
                          placeholder="Locate file or symbol…"
                          aria-label="Search preview graph"
                          className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-3 pl-8 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                        />
                      </div>
                    </div>

                    <div className="nvl-light-scope h-[418px] min-h-0 flex-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[#FAFBFC] shadow-[var(--shadow-xs)]">
                      <NvlGraphViewer
                        nodes={DEMO_GRAPH_NODES}
                        edges={DEMO_GRAPH_EDGES}
                        graphType="overview"
                        repoId="demo-payments-api"
                        searchQuery={graphSearch}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11.5px] text-[var(--text-tertiary)] tabular-nums">
                      <span>Click any node to inspect details and relationships.</span>
                      <span>
                        {DEMO_GRAPH_NODES.length} nodes · {DEMO_GRAPH_EDGES.length} edges
                      </span>
                    </div>
                  </motion.div>
                )}

                {/* ── TAB 4: EXACT RepoDiagramsView + REAL MermaidDiagram ── */}
                {activeTab === "diagrams" && (
                  <motion.div
                    key="diagrams"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="flex h-full flex-col bg-[var(--bg-canvas)] p-4 sm:p-5"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                          Architecture diagrams
                        </h2>
                        <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                          Generated automatically from the parsed dependency graph.
                        </p>
                      </div>

                      <div
                        role="tablist"
                        aria-label="Diagram types"
                        className="inline-flex gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-xs)]"
                      >
                        {DIAGRAM_TABS.map((tab) => {
                          const active = tab.id === diagramTab;
                          return (
                            <button
                              key={tab.id}
                              data-demo-target={`diagram-tab-${tab.id}`}
                              role="tab"
                              type="button"
                              aria-selected={active}
                              onClick={() => {
                                pauseForManualControl();
                                setDiagramTab(tab.id);
                              }}
                              className={cn(
                                "relative rounded-[var(--radius-xs)] px-3 py-1 text-[12px] font-medium whitespace-nowrap transition-colors",
                                active
                                  ? "text-[var(--text-primary)]"
                                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              )}
                            >
                              {active && (
                                <motion.span
                                  layoutId="hero-diagram-tab"
                                  transition={{ duration: 0.2, ease: EASE_OUT }}
                                  className="absolute inset-0 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)]"
                                />
                              )}
                              <span className="relative z-10">{tab.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="min-h-0 flex-1 overflow-hidden rounded-[var(--radius-lg)]"
                      onPointerDown={() => pauseForManualControl()}
                    >
                      <MermaidDiagram chart={DEMO_DIAGRAMS[diagramTab]} isDedicatedView />
                    </div>
                  </motion.div>
                )}

                {/* ── TAB 5: EXACT RepoInsightsView ── */}
                {activeTab === "insights" && (
                  <motion.div
                    key="insights"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="h-full overflow-y-auto bg-[var(--bg-canvas)] px-4 py-6 sm:px-7"
                  >
                    <div className="mx-auto flex max-w-[820px] flex-col gap-5">
                      <div>
                        <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                          Repository insights
                        </h2>
                        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                          Structural metrics, language distribution, and 3-hop impact analysis.
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-5">
                        {[
                          { label: "Files", value: "148" },
                          { label: "Classes", value: "24" },
                          { label: "Functions", value: "319" },
                          { label: "Routes", value: "18" },
                          { label: "Edges", value: "612" },
                        ].map((kpi) => (
                          <div key={kpi.label} className="bg-[var(--bg-surface)] p-4">
                            <div className="text-[11.5px] font-medium text-[var(--text-tertiary)]">
                              {kpi.label}
                            </div>
                            <div className="mt-0.5 text-[24px] leading-tight font-semibold tracking-[-0.025em] text-[var(--text-primary)] tabular-nums">
                              {kpi.value}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
                        <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
                          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                            Language distribution
                          </h3>
                          <div className="mt-4 flex flex-col gap-3">
                            {DEMO_LANG_BREAKDOWN.map((lang) => (
                              <div key={lang.name}>
                                <div className="flex items-center justify-between text-[12.5px]">
                                  <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                                    <span
                                      className="size-2.5 rounded-full"
                                      style={{ backgroundColor: lang.color }}
                                      aria-hidden="true"
                                    />
                                    {lang.name}
                                  </span>
                                  <span className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                                    {lang.pct}% ({lang.count})
                                  </span>
                                </div>
                                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${lang.pct}%`, backgroundColor: lang.color }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>

                        <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
                          <div className="flex items-center gap-2">
                            <Activity className="size-4 text-[var(--accent)]" aria-hidden="true" />
                            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                              3-hop blast radius analyzer
                            </h3>
                          </div>
                          <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                            Choose a module to inspect every downstream dependent affected by a change.
                          </p>

                          <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
                            <select
                              value={blastFile}
                              onChange={(e) => {
                                pauseForManualControl();
                                setBlastFile(e.target.value);
                              }}
                              aria-label="Select file for demo blast radius"
                              className="h-9 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 font-mono text-[12px] text-[var(--text-primary)]"
                            >
                              <option value="src/auth/verify.ts">src/auth/verify.ts</option>
                              <option value="src/webhooks/stripe.ts">src/webhooks/stripe.ts</option>
                              <option value="src/checkout/charge.ts">src/checkout/charge.ts</option>
                            </select>
                            <Button
                              data-demo-target="blast-scan-btn"
                              type="button"
                              onClick={() => {
                                pauseForManualControl();
                                setBlastScanned(true);
                              }}
                            >
                              Analyze impact
                            </Button>
                          </div>

                          {blastScanned && (
                            <div className="mt-4">
                              <div className="mb-2 flex items-center justify-between">
                                <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                                  Impacted modules
                                </span>
                                <Badge variant="warning" className="tabular-nums">
                                  {DEMO_BLAST_MODULES.length} affected
                                </Badge>
                              </div>
                              <ul className="max-h-[140px] divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                                {DEMO_BLAST_MODULES.map((file) => (
                                  <li
                                    key={file}
                                    className="truncate px-3 py-1.5 font-mono text-[11.5px] text-[var(--text-primary)]"
                                  >
                                    {file}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </section>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Guided Cursor */}
        {effectivePlaying && cursor.visible && (
          <motion.div
            aria-hidden="true"
            animate={{
              x: cursor.x,
              y: cursor.y,
              scale: cursor.clicking ? 0.88 : 1,
            }}
            transition={{
              x: { type: "spring", stiffness: 250, damping: 28, mass: 0.6 },
              y: { type: "spring", stiffness: 250, damping: 28, mass: 0.6 },
              scale: { duration: 0.1 },
            }}
            className="pointer-events-none absolute top-0 left-0 z-30 hidden md:block"
          >
            {cursor.clicking && (
              <motion.span
                initial={{ opacity: 0.7, scale: 0.45 }}
                animate={{ opacity: 0, scale: 1.75 }}
                transition={{ duration: 0.34, ease: EASE_OUT }}
                className="absolute -top-2.5 -left-2.5 size-6 rounded-full border-2 border-[var(--accent)] bg-[var(--accent)]/15"
              />
            )}
            <svg width="20" height="22" viewBox="0 0 20 22" fill="none" className="drop-shadow-[0_2px_4px_rgba(15,23,32,0.28)]">
              <path
                d="M2.5 2L17.5 10.6L10.3 12.2L7.3 19.2L2.5 2Z"
                fill="#0F1720"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        )}
      </div>

      {/* Subtle Tour Controls Bar underneath */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {REPO_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => jumpToChapter(tab.id, true)}
                className={cn(
                  "rounded-[2px] border border-dashed px-3 py-1 font-mono text-[12px] transition-colors duration-[var(--dur-micro)]",
                  active
                    ? "border-[#118D4F] bg-[#118D4F] text-white"
                    : "border-[rgba(6,35,20,0.20)] bg-white text-[rgba(6,35,20,0.72)] hover:border-[#062314] hover:text-[#062314]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (effectivePlaying) pauseForManualControl();
              else setIsPlaying(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-dashed border-[rgba(6,35,20,0.24)] bg-white px-3 font-mono text-[12px] text-[#062314] transition-colors duration-[var(--dur-micro)] hover:bg-[rgba(6,35,20,0.04)]"
          >
            {effectivePlaying ? (
              <>
                <Pause className="size-3" aria-hidden="true" />
                Pause tour
              </>
            ) : (
              <>
                <Play className="size-3" aria-hidden="true" />
                Play tour
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            aria-label="Restart walkthrough"
            className="inline-flex size-8 items-center justify-center rounded-[2px] border border-dashed border-[rgba(6,35,20,0.24)] bg-white text-[#062314] transition-colors duration-[var(--dur-micro)] hover:bg-[rgba(6,35,20,0.04)]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
