"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import JSZip from "jszip";
import { RefreshCw, AlertCircle } from "lucide-react";
import { useAuth } from "@/app/lib/useAuth";
import { useSubscription } from "@/app/lib/useSubscription";
import { useLocalKeys } from "@/app/lib/useLocalKeys";
import { useToast } from "@/app/components/ToastProvider";
import {
  listRepos,
  syncRepo,
  resyncRepo,
  cancelRepoSync,
  checkRepoAccess,
  getProviderToken,
  getFullGraph,
  getRepoSummary,
  getBlastRadius,
  getRepoDiagrams,
  streamChatMessage,
  getChatHistory,
  listChatSessions,
  submitChatFeedback,
  getRepoFileContent,
  getReport,
  generateReport,
  deleteReport,
  getReportRateLimitStatus,
  exportReportPdf,
  uploadLocalRepo,
  CHAT_SESSIONS_UPDATED_EVENT,
  type RepoItem,
  type DependencyGraph,
  type ChatMessage,
  type RepoDiagrams,
  type GraphNode,
  type CodebaseReport,
  type ReportPlan,
} from "@/app/lib/api";
import { AgentBentoGrid } from "@/components/ui/agent-bento-grid";
import { Button } from "@/components/ui/button";
import DashboardLoader from "@/app/components/DashboardLoader";
import { CornerBrackets } from "@/app/components/blueprint/BlueprintPrimitives";
import { DirectionalPageTransition } from "@/app/components/MotionPrimitives";
import { WorkspaceHome } from "./_components/WorkspaceHome";
import { RepoChatView } from "./_components/RepoChatView";
import { RepoReportView } from "./_components/RepoReportView";
import { RepoGraphView } from "./_components/RepoGraphView";
import { RepoDiagramsView } from "./_components/RepoDiagramsView";
import { RepoInsightsView } from "./_components/RepoInsightsView";
import { githubUrlToRepoPath, repoShortName } from "./_components/helpers";

function DashboardContent() {
  const { user, session } = useAuth(true);
  const { isPro } = useSubscription();
  const { getActiveLLMConfig } = useLocalKeys();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [githubRepos, setGithubRepos] = useState<any[]>([]);
  const [githubLoading, setGithubLoading] = useState(false);

  const [urlChecking, setUrlChecking] = useState(false);
  const [urlCheckResult, setUrlCheckResult] = useState<any | null>(null);
  const [urlCheckError, setUrlCheckError] = useState<string | null>(null);
  const [urlPreviewBranch, setUrlPreviewBranch] = useState("main");

  const [syncLoading, setSyncLoading] = useState(false);
  const [localUploading, setLocalUploading] = useState(false);
  const [resyncingRepoId, setResyncingRepoId] = useState<string | null>(null);
  const [cancellingRepoId, setCancellingRepoId] = useState<string | null>(null);

  // Repo detail resolution
  let activeRepoId = searchParams.get("repo_id");
  const isRepoDetailPath = pathname.startsWith("/dashboard/repo/");
  const pathParts = pathname.split("/").filter(Boolean);
  const pathUsername =
    isRepoDetailPath && pathParts.length >= 4 ? decodeURIComponent(pathParts[2]) : null;
  const pathRepoName =
    isRepoDetailPath && pathParts.length >= 4 ? decodeURIComponent(pathParts[3]) : null;

  if (!activeRepoId && pathUsername && pathRepoName && repos.length > 0) {
    const matched = repos.find((r) => {
      if (r.github_url.startsWith("local://")) {
        const name = r.github_url.replace("local://", "");
        return (
          pathUsername.toLowerCase() === "local" &&
          pathRepoName.toLowerCase() === name.toLowerCase()
        );
      }
      const parts = r.github_url.replace(/\.git$/, "").replace(/\/$/, "").split("/");
      return (
        parts[parts.length - 1]?.toLowerCase() === pathRepoName.toLowerCase() &&
        parts[parts.length - 2]?.toLowerCase() === pathUsername.toLowerCase()
      );
    });
    if (matched) activeRepoId = matched.id;
  }

  const activeRepo = repos.find((r) => r.id === activeRepoId) || null;
  const activeTab =
    (searchParams.get("tab") as "chat" | "report" | "graph" | "diagrams" | "insights") ||
    "chat";
  const querySessionId = searchParams.get("session_id");
  const isNewChatRequested = searchParams.get("new") === "1";
  const prefillUrl = searchParams.get("prefill");

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistoryLoading, setChatHistoryLoading] = useState(true);
  const [feedbackState, setFeedbackState] = useState<Record<string, string>>({});
  const isSubmittingRef = useRef(false);
  const chatAbortRef = useRef<AbortController | null>(null);

  // Source drawer state
  const [fileViewerOpen, setFileViewerOpen] = useState(false);
  const [fileViewerLoading, setFileViewerLoading] = useState(false);
  const [activeFileName, setActiveFileName] = useState("");
  const [activeFileContent, setActiveFileContent] = useState<string | null>(null);

  // Report state
  const [report, setReport] = useState<CodebaseReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportGenerating, setReportGenerating] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [reportStages, setReportStages] = useState<string[]>([]);
  const [reportPlan, setReportPlan] = useState<ReportPlan | null>(null);
  const [reportSectionProgress, setReportSectionProgress] = useState<{
    completed: number;
    total: number;
    title?: string;
  } | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportRateLimit, setReportRateLimit] = useState<{
    can_generate: boolean;
    next_available: string | null;
    is_developer?: boolean;
  } | null>(null);
  const reportAbortRef = useRef<AbortController | null>(null);
  const hasUnlimitedReports = isPro || Boolean(reportRateLimit?.is_developer);

  // Graph, Insights & Diagrams state
  const [graphData, setGraphData] = useState<DependencyGraph | null>(null);
  const [graphSearch, setGraphSearch] = useState("");
  const [blastRadiusFiles, setBlastRadiusFiles] = useState<string[]>([]);
  const [activeBlastFilePath, setActiveBlastFilePath] = useState<string | null>(null);
  const [blastRadiusLoading, setBlastRadiusLoading] = useState(false);
  const [summaryData, setSummaryData] = useState<any | null>(null);
  const [diagrams, setDiagrams] = useState<RepoDiagrams | null>(null);
  const [diagramsLoading, setDiagramsLoading] = useState(false);
  const [activeDiagramTab, setActiveDiagramTab] = useState<"arch" | "flow" | "data">("arch");

  const fetchRepos = useCallback(async () => {
    try {
      const data = await listRepos();
      setRepos(data);
      if (typeof window !== "undefined") {
        localStorage.setItem("gitdecode_cached_repos", JSON.stringify(data));
      }
    } catch {
      // keep existing state on transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("gitdecode_cached_repos");
        if (cached) {
          setRepos(JSON.parse(cached));
          setLoading(false);
        }
      } catch {
        // ignore corrupt cache
      }
    }
    fetchRepos();
  }, [fetchRepos]);

  // Poll only when a repo is actively syncing
  const hasActiveSync = repos.some(
    (r) => r.status === "queued" || r.status === "processing"
  );
  useEffect(() => {
    if (!hasActiveSync) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchRepos();
    }, 5000);
    return () => window.clearInterval(id);
  }, [hasActiveSync, fetchRepos]);

  // Fetch GitHub repos for the import tab
  useEffect(() => {
    if (!user) return;
    const username =
      user.user_metadata?.preferred_username || user.user_metadata?.user_name;
    if (!username) return;

    let active = true;
    async function loadGitHub() {
      setGithubLoading(true);
      try {
        const headers: HeadersInit = {};
        const token = session?.provider_token || (await getProviderToken().catch(() => null));
        if (token) headers.Authorization = `Bearer ${token}`;
        const url = token
          ? "https://api.github.com/user/repos?sort=updated&per_page=100"
          : `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`;
        const res = await fetch(url, { headers });
        if (res.ok && active) {
          setGithubRepos(await res.json());
        }
      } catch {
        // ignore
      } finally {
        if (active) setGithubLoading(false);
      }
    }
    loadGitHub();
    return () => {
      active = false;
    };
  }, [user, session]);

  // Load Graph & Summary when viewing a completed repo
  useEffect(() => {
    if (!activeRepoId || activeRepo?.status !== "completed") {
      setGraphData(null);
      setSummaryData(null);
      return;
    }
    setBlastRadiusFiles([]);
    setActiveBlastFilePath(null);
    getRepoSummary(activeRepoId).then(setSummaryData).catch(() => {});
    getFullGraph(activeRepoId).then(setGraphData).catch(() => setGraphData(null));
  }, [activeRepoId, activeRepo?.status]);

  // Load Diagrams
  useEffect(() => {
    if (!activeRepoId || activeTab !== "diagrams" || activeRepo?.status !== "completed") {
      return;
    }
    setDiagramsLoading(true);
    getRepoDiagrams(activeRepoId)
      .then(setDiagrams)
      .catch(() => setDiagrams(null))
      .finally(() => setDiagramsLoading(false));
  }, [activeRepoId, activeTab, activeRepo?.status]);

  // Load cached Report
  useEffect(() => {
    if (!activeRepoId || activeTab !== "report" || activeRepo?.status !== "completed") {
      return;
    }
    setReportLoading(true);
    getReport(activeRepoId)
      .then(setReport)
      .catch(() => setReport(null))
      .finally(() => setReportLoading(false));
    getReportRateLimitStatus(activeRepoId)
      .then(setReportRateLimit)
      .catch(() => setReportRateLimit({ can_generate: true, next_available: null }));
  }, [activeRepoId, activeTab, activeRepo?.status]);

  // Load Chat History
  useEffect(() => {
    if (!activeRepoId || activeRepo?.status !== "completed") {
      setMessages([]);
      setChatSessionId(null);
      setFeedbackState({});
      setChatHistoryLoading(false);
      return;
    }
    if (isNewChatRequested && !querySessionId) {
      setMessages([]);
      setChatSessionId(null);
      setFeedbackState({});
      setChatHistoryLoading(false);
      return;
    }
    if (querySessionId && chatSessionId === querySessionId && messages.length > 0) {
      return;
    }
    setChatHistoryLoading(true);
    listChatSessions(activeRepoId)
      .then((sessions) => {
        const exists =
          querySessionId && sessions.some((s) => s.session_id === querySessionId);
        const sid = exists
          ? querySessionId
          : sessions.length > 0
            ? sessions[0].session_id
            : null;
        if (sid !== querySessionId) {
          const next = new URLSearchParams(searchParams.toString());
          next.delete("new");
          if (sid) next.set("session_id", sid);
          else next.delete("session_id");
          router.replace(`${pathname}?${next.toString()}`, { scroll: false });
          return;
        }
        if (sid) {
          setChatSessionId(sid);
          getChatHistory(sid, activeRepoId)
            .then((h) => {
              setMessages(h.messages);
              const restoredFeedback: Record<string, string> = {};
              h.messages.forEach((m) => {
                if (m.feedback === "thumbs_up") restoredFeedback[m.message_id] = "up";
                else if (m.feedback === "thumbs_down") restoredFeedback[m.message_id] = "down";
              });
              setFeedbackState(restoredFeedback);
            })
            .finally(() => setChatHistoryLoading(false));
        } else {
          setMessages([]);
          setChatSessionId(null);
          setFeedbackState({});
          setChatHistoryLoading(false);
        }
      })
      .catch(() => {
        setMessages([]);
        setChatSessionId(null);
        setFeedbackState({});
        setChatHistoryLoading(false);
      });
  }, [activeRepoId, activeRepo?.status, querySessionId, isNewChatRequested]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCheckUrl = async (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setUrlChecking(true);
    setUrlCheckError(null);
    setUrlCheckResult(null);
    try {
      const res = await checkRepoAccess(trimmed);
      if (res.accessible) {
        setUrlCheckResult(res);
        setUrlPreviewBranch(res.default_branch || "main");
      } else {
        setUrlCheckError(res.error_message || "Repository not found or access denied.");
      }
    } catch (err) {
      setUrlCheckError(
        err instanceof Error ? err.message : "Failed to verify repository access."
      );
    } finally {
      setUrlChecking(false);
    }
  };

  const handleSyncRepo = async (url: string, branch: string) => {
    setSyncLoading(true);
    try {
      const res = await syncRepo(url.trim(), branch.trim() || "main");
      await fetchRepos();
      if (res?.repo_id) {
        router.push(githubUrlToRepoPath(url.trim()));
      }
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not connect repository",
        description: err instanceof Error ? err.message : "Sync request failed.",
      });
    } finally {
      setSyncLoading(false);
    }
  };

  const handleResync = async (repo: RepoItem) => {
    setResyncingRepoId(repo.id);
    setRepos((prev) =>
      prev.map((r) =>
        r.id === repo.id ? { ...r, status: "processing", detailed_status: "queued" } : r
      )
    );
    try {
      await resyncRepo(repo.github_url, repo.branch);
      fetchRepos();
      toast({ variant: "success", title: "Repository resync queued" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Resync failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
      fetchRepos();
    } finally {
      setResyncingRepoId(null);
    }
  };

  const handleCancelSync = async (repoId: string) => {
    setCancellingRepoId(repoId);
    try {
      await cancelRepoSync(repoId);
      fetchRepos();
      toast({ variant: "info", title: "Indexing cancelled" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Cancellation failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setCancellingRepoId(null);
    }
  };

  const handleLocalFolderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setLocalUploading(true);
    try {
      const zip = new JSZip();
      const ignored = [".git", ".venv", "node_modules", ".next", "__pycache__"];
      let totalSize = 0;
      const folderName = files[0].webkitRelativePath
        ? files[0].webkitRelativePath.split("/")[0]
        : "local-folder";

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const path = file.webkitRelativePath || file.name;
        if (ignored.some((d) => path.includes(`/${d}/`) || path.startsWith(`${d}/`))) {
          continue;
        }
        totalSize += file.size;
        if (totalSize > 50 * 1024 * 1024) {
          throw new Error("Local folder exceeds the 50 MB limit.");
        }
        zip.file(path, file);
      }

      const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 5 },
      });
      const res = await uploadLocalRepo(blob, folderName);
      const latest = await listRepos();
      setRepos(latest);
      const created = latest.find((r) => r.id === res?.repo_id);
      if (created) router.push(githubUrlToRepoPath(created.github_url));
    } catch (err) {
      toast({
        variant: "error",
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not upload folder.",
      });
    } finally {
      setLocalUploading(false);
    }
  };

  const handleSendChat = useCallback(
    async (query: string) => {
      if (!activeRepoId || !query.trim() || chatLoading || isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setChatLoading(true);
      const controller = new AbortController();
      chatAbortRef.current = controller;

      const trimmedQuery = query.trim();
      const titleSnippet =
        trimmedQuery.length > 56 ? `${trimmedQuery.slice(0, 56)}…` : trimmedQuery;
      const nowIso = new Date().toISOString();
      const tempUserId = `temp-usr-${Date.now()}`;
      const userMsg: ChatMessage = {
        message_id: tempUserId,
        session_id: chatSessionId || "",
        role: "user",
        content: trimmedQuery,
        created_at: nowIso,
        sources: [],
      };
      const tempAssistantId = `temp-ast-${Date.now()}`;
      const assistantMsg: ChatMessage = {
        message_id: tempAssistantId,
        session_id: chatSessionId || "",
        role: "assistant",
        content: "",
        created_at: nowIso,
        sources: [],
        thinking: [],
        trace: [],
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      let realId = tempAssistantId;
      let activeSid = chatSessionId;

      const notifySidebar = (sid: string) => {
        if (typeof window === "undefined") return;
        window.dispatchEvent(
          new CustomEvent(CHAT_SESSIONS_UPDATED_EVENT, {
            detail: {
              session_id: sid,
              repo_id: activeRepoId,
              latest_at: new Date().toISOString(),
              title: titleSnippet,
            },
          })
        );
      };

      const syncSessionUrl = (sid: string) => {
        if (sid !== querySessionId || isNewChatRequested) {
          const next = new URLSearchParams(searchParams.toString());
          next.delete("new");
          next.set("session_id", sid);
          router.replace(`${pathname}?${next.toString()}`, { scroll: false });
        }
      };

      try {
        await streamChatMessage(
          activeRepoId,
          trimmedQuery,
          chatSessionId || undefined,
          (type, content, extra) => {
            if (type === "user_message_id") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.message_id === tempUserId
                    ? { ...m, message_id: content, session_id: extra?.session_id || m.session_id }
                    : m
                )
              );
              if (extra?.session_id) {
                activeSid = extra.session_id;
                setChatSessionId(extra.session_id);
                notifySidebar(extra.session_id);
                syncSessionUrl(extra.session_id);
              }
            } else if (type === "message_id" && extra?.session_id) {
              activeSid = extra.session_id;
              setChatSessionId(extra.session_id);
              realId = content;
              setMessages((prev) =>
                prev.map((m) =>
                  m.message_id === tempAssistantId
                    ? { ...m, message_id: realId, session_id: extra.session_id }
                    : m
                )
              );
              notifySidebar(extra.session_id);
              syncSessionUrl(extra.session_id);
            } else if (type === "trace" && content && typeof content === "object") {
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.message_id !== tempAssistantId && m.message_id !== realId) return m;
                  const existing = m.trace || [];
                  const idx = existing.findIndex((s) => s.id === content.id);
                  const nextTrace =
                    idx >= 0
                      ? existing.map((s, i) => (i === idx ? content : s))
                      : [...existing, content];
                  return { ...m, trace: nextTrace };
                })
              );
            } else if (type === "thought") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.message_id === tempAssistantId || m.message_id === realId
                    ? { ...m, thinking: [...(m.thinking || []), content] }
                    : m
                )
              );
            } else if (type === "token") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.message_id === tempAssistantId || m.message_id === realId
                    ? { ...m, content: m.content + content }
                    : m
                )
              );
            } else if (type === "sources") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.message_id === tempAssistantId || m.message_id === realId
                    ? { ...m, sources: content }
                    : m
                )
              );
            } else if (type === "done") {
              if (activeSid) notifySidebar(activeSid);
              setChatLoading(false);
              isSubmittingRef.current = false;
              chatAbortRef.current = null;
            }
          },
          getActiveLLMConfig(),
          controller.signal
        );
      } catch (err: unknown) {
        const isAbort = err instanceof Error && err.name === "AbortError";
        setMessages((prev) =>
          prev.map((m) => {
            if (m.message_id !== tempAssistantId && m.message_id !== realId) return m;
            if (isAbort) {
              return {
                ...m,
                content: m.content || "Generation stopped.",
                trace: (m.trace || []).map((s) =>
                  s.status === "active" ? { ...s, status: "complete" as const } : s
                ),
              };
            }
            return {
              ...m,
              content:
                m.content ||
                "Could not complete that request. Verify your API key or try again.",
              trace: (m.trace || []).map((s) =>
                s.status === "active" ? { ...s, status: "complete" as const } : s
              ),
            };
          })
        );
      } finally {
        setChatLoading(false);
        isSubmittingRef.current = false;
        chatAbortRef.current = null;
      }
    },
    [
      activeRepoId,
      chatLoading,
      chatSessionId,
      getActiveLLMConfig,
      isNewChatRequested,
      pathname,
      querySessionId,
      router,
      searchParams,
    ]
  );

  const handleStopChat = useCallback(() => {
    chatAbortRef.current?.abort();
  }, []);

  const handleNewChat = useCallback(() => {
    chatAbortRef.current?.abort();
    setMessages([]);
    setChatSessionId(null);
    setFeedbackState({});
    setChatLoading(false);
    isSubmittingRef.current = false;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", "chat");
    next.delete("session_id");
    next.set("new", "1");
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  }, [pathname, router, searchParams]);

  const handleFeedback = async (msgId: string, type: "up" | "down") => {
    if (!msgId || msgId.startsWith("temp-") || msgId.startsWith("err-")) {
      toast({ variant: "info", title: "Wait for the response to finish before rating." });
      return;
    }
    const prev = feedbackState[msgId];
    const apiType = type === "up" ? "thumbs_up" : "thumbs_down";
    setFeedbackState((s) => ({ ...s, [msgId]: type }));
    try {
      await submitChatFeedback(msgId, apiType);
      toast({
        variant: "success",
        title: type === "up" ? "Marked helpful" : "Feedback saved",
      });
    } catch {
      setFeedbackState((s) => {
        const next = { ...s };
        if (prev) next[msgId] = prev;
        else delete next[msgId];
        return next;
      });
      toast({ variant: "error", title: "Could not save feedback" });
    }
  };

  const handleOpenFile = async (filePath: string) => {
    if (!activeRepoId) return;
    setActiveFileName(filePath);
    setActiveFileContent(null);
    setFileViewerOpen(true);
    setFileViewerLoading(true);
    try {
      const res = await getRepoFileContent(activeRepoId, filePath);
      setActiveFileContent(res.content || "");
    } catch {
      setActiveFileContent(null);
    } finally {
      setFileViewerLoading(false);
    }
  };

  const handleNodeSelect = async (node: GraphNode) => {
    if (!node.file_path || !activeRepoId) return;
    setBlastRadiusLoading(true);
    setActiveBlastFilePath(node.file_path);
    try {
      const res = await getBlastRadius(activeRepoId, node.file_path);
      setBlastRadiusFiles(res.affected_files || []);
    } catch {
      setBlastRadiusFiles([]);
    } finally {
      setBlastRadiusLoading(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!activeRepoId || reportGenerating) return;
    const controller = new AbortController();
    reportAbortRef.current = controller;
    setReportGenerating(true);
    setReportStages([]);
    setReportPlan(null);
    setReportSectionProgress(null);
    setReportError(null);
    setReport(null);

    try {
      await generateReport(
        activeRepoId,
        (type, content) => {
          if (type === "stage") setReportStages((prev) => [...prev, content]);
          else if (type === "plan") setReportPlan(content);
          else if (type === "section_complete") setReportSectionProgress(content);
          else if (type === "report")
            setReport({
              repo_id: activeRepoId!,
              report_markdown: content,
              plan: reportPlan,
              created_at: new Date().toISOString(),
            });
          else if (type === "error") setReportError(content);
          else if (type === "done") {
            setReportGenerating(false);
            reportAbortRef.current = null;
            getReportRateLimitStatus(activeRepoId!)
              .then(setReportRateLimit)
              .catch(() => {});
          }
        },
        controller.signal
      );
    } catch (e: any) {
      setReportError(
        e?.name === "AbortError"
          ? "Report generation stopped."
          : e?.message || "Failed to generate report."
      );
      setReportGenerating(false);
      reportAbortRef.current = null;
    }
  };

  const handleDownloadPdf = async () => {
    if (!report || !activeRepoId || pdfDownloading) return;
    setPdfDownloading(true);
    try {
      const name = activeRepo ? repoShortName(activeRepo.github_url) : "codebase";
      const blob = await exportReportPdf(
        activeRepoId,
        report.report_markdown,
        name,
        report.created_at
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}_architecture_audit.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({
        variant: "error",
        title: "PDF export failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const name = activeRepo ? repoShortName(activeRepo.github_url) : "codebase";
    const blob = new Blob([report.report_markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}_architecture_audit.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDeleteReport = async () => {
    if (!activeRepoId) return;
    try {
      await deleteReport(activeRepoId);
      setReport(null);
      toast({ variant: "success", title: "Report deleted" });
    } catch {
      toast({ variant: "error", title: "Could not delete report" });
    }
  };

  // Show workspace home when no repo selected
  if (!isRepoDetailPath && !activeRepoId) {
    return (
      <DirectionalPageTransition>
        <WorkspaceHome
          repos={repos}
          loading={loading}
          isPro={isPro}
          githubRepos={githubRepos}
          githubLoading={githubLoading}
          prefillUrl={prefillUrl}
          syncLoading={syncLoading}
          localUploading={localUploading}
          resyncingRepoId={resyncingRepoId}
          cancellingRepoId={cancellingRepoId}
          urlChecking={urlChecking}
          urlCheckResult={urlCheckResult}
          urlCheckError={urlCheckError}
          urlPreviewBranch={urlPreviewBranch}
          onBranchChange={setUrlPreviewBranch}
          onCheckUrl={handleCheckUrl}
          onSyncRepo={handleSyncRepo}
          onResyncRepo={handleResync}
          onCancelSync={handleCancelSync}
          onLocalFolderUpload={handleLocalFolderUpload}
        />
      </DirectionalPageTransition>
    );
  }

  // Wait while resolving route repo
  if (!activeRepo && loading) {
    return <DashboardLoader label="Loading repository…" />;
  }

  if (!activeRepo) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--bg-canvas)] p-8 text-center">
        <div className="relative max-w-[420px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-xs)]">
          <CornerBrackets size={10} stroke={1.25} color="#118D4F" />
          <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Repository not found
          </h2>
          <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
            It may not have finished connecting or may belong to another account.
          </p>
          <Button className="mt-5" onClick={() => router.push("/dashboard")}>
            Back to workspace
          </Button>
        </div>
      </div>
    );
  }

  const repoName = repoShortName(activeRepo.github_url);

  if (activeRepo.status === "failed") {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="max-w-[460px] rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-7 text-center">
          <AlertCircle className="mx-auto size-7 text-[var(--status-danger)]" aria-hidden="true" />
          <h2 className="mt-3 text-[18px] font-semibold text-[var(--text-primary)]">
            Indexing failed for {repoName}
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            {activeRepo.error_message ||
              "An unexpected error occurred while parsing this repository."}
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <Button onClick={() => handleResync(activeRepo)}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Retry indexing
            </Button>
            <Button variant="outline" onClick={() => router.push("/dashboard")}>
              Back to workspace
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (activeRepo.status === "queued" || activeRepo.status === "processing") {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="flex w-full max-w-[760px] flex-col gap-4">
          <AgentBentoGrid
            detailedStatus={activeRepo.detailed_status || activeRepo.status}
            repoName={repoName}
          />
          <div className="flex justify-center">
            <Button
              variant="outline"
              size="sm"
              disabled={cancellingRepoId === activeRepo.id}
              onClick={() => handleCancelSync(activeRepo.id)}
            >
              Cancel indexing
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DirectionalPageTransition>
      <div className="h-full w-full">
        {activeTab === "chat" && (
          <RepoChatView
            repoId={activeRepo.id}
            repoName={repoName}
            messages={messages}
            historyLoading={chatHistoryLoading}
            sending={chatLoading}
            onSend={handleSendChat}
            onStop={handleStopChat}
            onNewChat={handleNewChat}
            onFeedback={handleFeedback}
            onOpenFile={handleOpenFile}
            feedbackState={feedbackState}
            fileViewerOpen={fileViewerOpen}
            onFileViewerOpenChange={setFileViewerOpen}
            fileName={activeFileName}
            fileContent={activeFileContent}
            fileLoading={fileViewerLoading}
          />
        )}
        {activeTab === "report" && (
          <RepoReportView
            repoName={repoName}
            report={report}
            loading={reportLoading}
            generating={reportGenerating}
            pdfDownloading={pdfDownloading}
            stages={reportStages}
            plan={reportPlan}
            sectionProgress={reportSectionProgress}
            error={reportError}
            canGenerate={hasUnlimitedReports || Boolean(reportRateLimit?.can_generate ?? true)}
            onGenerate={handleGenerateReport}
            onStop={() => {
              reportAbortRef.current?.abort();
              reportAbortRef.current = null;
              setReportGenerating(false);
            }}
            onDownloadPdf={handleDownloadPdf}
            onDownloadMarkdown={handleDownloadMarkdown}
            onDeleteReport={handleDeleteReport}
          />
        )}
        {activeTab === "graph" && (
          <RepoGraphView
            repoId={activeRepo.id}
            graphData={graphData}
            searchQuery={graphSearch}
            onSearchChange={setGraphSearch}
            blastRadiusFiles={blastRadiusFiles}
            activeBlastFilePath={activeBlastFilePath}
            blastRadiusLoading={blastRadiusLoading}
            onNodeSelect={handleNodeSelect}
            onClearBlast={() => {
              setBlastRadiusFiles([]);
              setActiveBlastFilePath(null);
            }}
          />
        )}
        {activeTab === "diagrams" && (
          <RepoDiagramsView
            diagrams={diagrams}
            loading={diagramsLoading}
            activeTab={activeDiagramTab}
            onTabChange={setActiveDiagramTab}
          />
        )}
        {activeTab === "insights" && (
          <RepoInsightsView
            repoId={activeRepo.id}
            summaryData={summaryData}
            graphData={graphData}
          />
        )}
      </div>
    </DirectionalPageTransition>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoader />}>
      <DashboardContent />
    </Suspense>
  );
}
