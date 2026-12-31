"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  FolderGit2,
  MessageSquare,
  FileText,
  Network,
  GitBranch,
  BarChart3,
  Plus,
  Trash2,
  Settings,
  Menu,
  Search,
  LogOut,
  User as UserIcon,
  CreditCard,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/app/lib/useAuth";
import {
  listRepos,
  listChatSessions,
  deleteChatSession,
  CHAT_SESSIONS_UPDATED_EVENT,
  type ChatSessionUpdatedDetail,
  type RepoItem,
} from "@/app/lib/api";
import { useSubscription } from "@/app/lib/useSubscription";
import { getSupabase } from "@/app/lib/supabase";
import { BrandMark } from "@/app/components/BrandMark";
import DashboardLoader from "@/app/components/DashboardLoader";
import { CommandPalette } from "@/app/components/CommandPalette";
import { SlidingTabIndicator } from "@/app/components/MotionPrimitives";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

function githubUrlToRepoPath(githubUrl: string): string {
  try {
    if (githubUrl.startsWith("local://")) {
      const name = githubUrl.replace("local://", "");
      return `/dashboard/repo/local/${encodeURIComponent(name)}`;
    }
    const clean = githubUrl.replace(/\.git$/, "").replace(/\/$/, "");
    const parts = clean.split("/");
    const repoName = parts[parts.length - 1];
    const owner = parts[parts.length - 2];
    if (owner && repoName) {
      return `/dashboard/repo/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;
    }
  } catch {
    // ignore
  }
  return "/dashboard";
}

function repoShortName(githubUrl: string): string {
  if (githubUrl.startsWith("local://")) {
    return githubUrl.replace("local://", "");
  }
  return githubUrl.replace(/\.git$/, "").replace(/\/$/, "").split("/").pop() || "repository";
}

const REPO_TABS = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "report", label: "Report", icon: FileText },
  { id: "graph", label: "Graph", icon: Network },
  { id: "diagrams", label: "Diagrams", icon: GitBranch },
  { id: "insights", label: "Insights", icon: BarChart3 },
];

function SidebarContent({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth(true);
  const { isPro } = useSubscription();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [pendingDeleteChatId, setPendingDeleteChatId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [recentChats, setRecentChats] = useState<any[]>([]);
  const [chatsLoading, setChatsLoading] = useState(false);

  const activeRepoId = searchParams.get("repo_id");
  const currentTab = searchParams.get("tab") || "chat";
  const isRepoDetailPath = pathname.startsWith("/dashboard/repo/");
  const pathParts = pathname.split("/").filter(Boolean);
  const pathUsername =
    isRepoDetailPath && pathParts.length >= 4 ? decodeURIComponent(pathParts[2]) : null;
  const pathRepoName =
    isRepoDetailPath && pathParts.length >= 4 ? decodeURIComponent(pathParts[3]) : null;

  const activeRepo = repos.find((r) => r.id === activeRepoId);
  const pathActiveRepo =
    isRepoDetailPath && pathUsername && pathRepoName
      ? repos.find((r) => {
        if (r.github_url.startsWith("local://")) {
          return pathUsername === "local" && pathRepoName === r.github_url.replace("local://", "");
        }
        const parts = r.github_url.replace(/\.git$/, "").replace(/\/$/, "").split("/");
        return parts[parts.length - 1] === pathRepoName && parts[parts.length - 2] === pathUsername;
      })
      : null;

  const resolvedRepo = isRepoDetailPath ? pathActiveRepo : activeRepo;
  const showRepoTabs = resolvedRepo?.status === "completed";
  const activeRepoDisplayName =
    isRepoDetailPath && pathRepoName
      ? pathRepoName
      : activeRepo
        ? repoShortName(activeRepo.github_url)
        : null;
  const activeRepoPath =
    isRepoDetailPath && pathUsername && pathRepoName
      ? `/dashboard/repo/${encodeURIComponent(pathUsername)}/${encodeURIComponent(pathRepoName)}`
      : null;

  const completedRepos = repos.filter((r) => r.status === "completed");
  const completedIdsKey = completedRepos.map((r) => r.id).sort().join(",");

  const fetchRepos = useCallback(async () => {
    try {
      const data = await listRepos();
      setRepos(data);
      if (typeof window !== "undefined") {
        localStorage.setItem("gitdecode_cached_repos", JSON.stringify(data));
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  // Hydrate cached repos safely after mount (prevents SSR hydration mismatch)
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("gitdecode_cached_repos");
        if (cached) setRepos(JSON.parse(cached));
      } catch {
        // ignore corrupt cache
      }
    }
    fetchRepos();
  }, [fetchRepos]);

  // Poll ONLY when a repo is actively queued or processing and tab is visible
  const hasActiveSync = repos.some(
    (r) => r.status === "queued" || r.status === "processing"
  );
  useEffect(() => {
    if (!hasActiveSync) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchRepos();
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [hasActiveSync, fetchRepos]);

  // Load recent chats ONLY when completed repo set changes (no 5s refetch storm!)
  useEffect(() => {
    if (!completedIdsKey) {
      setRecentChats([]);
      return;
    }
    let active = true;
    async function loadSessions() {
      setChatsLoading(true);
      try {
        const results = await Promise.all(
          completedRepos.map(async (repo) => {
            try {
              const sessions = await listChatSessions(repo.id);
              return sessions.map((s) => ({
                ...s,
                repoId: repo.id,
                repoName: repoShortName(repo.github_url),
                repoUrl: repo.github_url,
              }));
            } catch {
              return [];
            }
          })
        );
        const merged = results
          .flat()
          .sort(
            (a, b) =>
              new Date(b.latest_at).getTime() - new Date(a.latest_at).getTime()
          )
          .slice(0, 12);
        if (active) setRecentChats(merged);
      } finally {
        if (active) setChatsLoading(false);
      }
    }
    loadSessions();
    return () => {
      active = false;
    };
  }, [completedIdsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Immediately insert or bump newly created/updated chat sessions into the sidebar (no refresh needed)
  useEffect(() => {
    const handleSessionUpdated = (event: Event) => {
      const detail = (event as CustomEvent<ChatSessionUpdatedDetail>).detail;
      if (!detail?.session_id || !detail?.repo_id) return;
      const repo = repos.find((r) => r.id === detail.repo_id);
      const repoName = repo ? repoShortName(repo.github_url) : "Repository";
      const repoUrl = repo?.github_url;

      setRecentChats((prev) => {
        const existing = prev.find((c) => c.session_id === detail.session_id);
        const updated = {
          session_id: detail.session_id,
          repoId: detail.repo_id,
          repoName: existing?.repoName || repoName,
          repoUrl: existing?.repoUrl || repoUrl,
          latest_at: detail.latest_at || new Date().toISOString(),
          title: existing?.title || detail.title || null,
        };
        return [updated, ...prev.filter((c) => c.session_id !== detail.session_id)].slice(0, 12);
      });
    };

    window.addEventListener(CHAT_SESSIONS_UPDATED_EVENT, handleSessionUpdated);
    return () => window.removeEventListener(CHAT_SESSIONS_UPDATED_EVENT, handleSessionUpdated);
  }, [repos]);

  const handleConfirmDeleteChat = async () => {
    if (!pendingDeleteChatId) return;
    const id = pendingDeleteChatId;
    try {
      setDeletingId(id);
      await deleteChatSession(id);
      setRecentChats((prev) => prev.filter((c) => c.session_id !== id));
      if (searchParams.get("session_id") === id) {
        if (activeRepoPath) router.push(activeRepoPath);
        else router.push("/dashboard");
      }
    } finally {
      setDeletingId(null);
      setPendingDeleteChatId(null);
    }
  };

  const handleTabChange = (tab: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    if (activeRepoPath) {
      router.push(`${activeRepoPath}?${params.toString()}`);
    } else {
      router.push(`/dashboard?${params.toString()}`);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = getSupabase();
      await supabase.auth.signOut();
    } finally {
      router.push("/");
    }
  };

  if (loading) return <DashboardLoader />;
  if (!user) return null;

  const displayName =
    user.user_metadata?.preferred_username ||
    user.user_metadata?.user_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Developer";
  const initials = displayName.slice(0, 2).toUpperCase();
  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;

  const renderSidebarBody = ({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void } = {}) => (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-[var(--topbar-height)] shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
        {!compact && (
          <Link href="/" onClick={onNavigate} className="overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
            <BrandMark size={21} />
          </Link>
        )}
        {!onNavigate && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            title={compact ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-[var(--radius-xs)] text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]",
              compact && "mx-auto"
            )}
          >
            {compact ? (
              <ChevronRight className="size-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="size-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Quick Search / Cmd+K */}
      {!compact ? (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setPaletteOpen(true);
            }}
            className="flex h-8 w-full items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-tertiary)] shadow-[var(--shadow-xs)] transition-colors duration-[var(--dur-micro)] hover:border-[var(--border-strong)] hover:text-[var(--text-secondary)]"
          >
            <Search className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Search workspace…</span>
            <kbd className="ml-auto rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text-tertiary)]">
              ⌘K
            </kbd>
          </button>
        </div>
      ) : (
        <div className="flex justify-center pt-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
            title="Search (⌘K)"
            className="inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Search className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Nav Scroll Region */}
      <nav aria-label="Workspace sidebar" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
        <div className="flex flex-col gap-0.5">
          {[
            {
              href: "/dashboard",
              label: "Overview",
              icon: Home,
              active: pathname === "/dashboard" && !activeRepoId,
              title: "Overview",
            },
            {
              href: "/dashboard/settings",
              label: "Settings",
              icon: Settings,
              active: pathname === "/dashboard/settings",
              title: "Settings & API keys",
            },
          ].map(({ href, label, icon: Icon, active, title }) => (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              title={title}
              className={cn(
                "relative flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-[var(--dur-micro)]",
                active
                  ? "bg-[var(--accent-subtle)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]/70 hover:text-[var(--text-primary)]",
                compact && "justify-center px-0"
              )}
            >
              {active && !compact && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 bottom-1 left-0 w-[2px] rounded-full bg-[var(--accent)]"
                />
              )}
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                )}
                aria-hidden="true"
              />
              {!compact && <span>{label}</span>}
            </Link>
          ))}
        </div>

        {/* Repositories */}
        {!compact && (
          <div>
            <div className="mb-1.5 flex items-center justify-between px-2.5">
              <span className="text-[11px] font-semibold tracking-[0.01em] text-[var(--text-tertiary)]">
                Repositories
              </span>
              <span className="rounded-[2px] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text-secondary)] tabular-nums">
                {repos.length}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              {repos.length === 0 ? (
                <p className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-default)] px-2.5 py-2.5 text-[12px] text-[var(--text-tertiary)]">
                  No repositories yet.
                </p>
              ) : (
                repos.slice(0, 8).map((repo) => {
                  const href = githubUrlToRepoPath(repo.github_url);
                  const active =
                    resolvedRepo?.id === repo.id || pathname === href;
                  const dotColor =
                    repo.status === "completed"
                      ? "bg-[var(--accent)]"
                      : repo.status === "failed"
                        ? "bg-[var(--status-danger)]"
                        : "bg-[var(--status-warning)] gd-pulse-dot";
                  return (
                    <Link
                      key={repo.id}
                      href={repo.status === "completed" ? href : "/dashboard"}
                      prefetch={repo.status === "completed"}
                      onClick={onNavigate}
                      className={cn(
                        "relative flex items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-[13px] transition-colors duration-[var(--dur-micro)]",
                        active
                          ? "border-[var(--border-default)] bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                          : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]/70 hover:text-[var(--text-primary)]"
                      )}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 bottom-1 left-0 w-[2px] rounded-full bg-[var(--accent)]"
                        />
                      )}
                      <span className={cn("size-1.5 shrink-0 rounded-full", dotColor)} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate" translate="no">
                        {repoShortName(repo.github_url)}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Recent Conversations */}
        {!compact && (
          <div className="flex-1">
            <div className="mb-1.5 flex items-center justify-between px-2.5">
              <span className="text-[11px] font-semibold tracking-[0.01em] text-[var(--text-tertiary)]">
                Recent chats
              </span>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                aria-label="Start new conversation"
                title="New conversation"
                className="inline-flex size-5 items-center justify-center rounded-[2px] text-[var(--text-tertiary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Plus className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-0.5">
              {chatsLoading && recentChats.length === 0 ? (
                <div className="flex flex-col gap-1.5 px-2.5 py-1">
                  <div className="gd-skeleton h-7 w-full" />
                  <div className="gd-skeleton h-7 w-[85%]" />
                </div>
              ) : recentChats.length === 0 ? (
                <p className="px-2.5 py-2 text-[12px] text-[var(--text-tertiary)]">
                  No conversations yet.
                </p>
              ) : (
                recentChats.map((chat) => {
                  const basePath = chat.repoUrl
                    ? githubUrlToRepoPath(chat.repoUrl)
                    : `/dashboard?repo_id=${chat.repoId}`;
                  const href = basePath.includes("?")
                    ? `${basePath}&session_id=${chat.session_id}&tab=chat`
                    : `${basePath}?session_id=${chat.session_id}&tab=chat`;
                  const formatted = new Intl.DateTimeFormat(undefined, {
                    month: "short",
                    day: "numeric",
                  }).format(new Date(chat.latest_at));
                  const isActiveChat = searchParams.get("session_id") === chat.session_id;
                  const label = chat.title || chat.repoName;

                  return (
                    <div
                      key={`${chat.repoId}-${chat.session_id}`}
                      className={cn(
                        "group relative flex items-center rounded-[var(--radius-sm)] border transition-colors duration-[var(--dur-micro)]",
                        isActiveChat
                          ? "border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]"
                          : "border-transparent hover:bg-[var(--bg-hover)]/70 focus-within:bg-[var(--bg-hover)]/70"
                      )}
                    >
                      {isActiveChat && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 bottom-1 left-0 w-[2px] rounded-full bg-[var(--accent)]"
                        />
                      )}
                      <Link
                        href={href}
                        onClick={onNavigate}
                        title={chat.title ? `${chat.title} — ${chat.repoName}` : chat.repoName}
                        className={cn(
                          "flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 pr-8 text-[12.5px]",
                          isActiveChat
                            ? "font-medium text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        )}
                      >
                        <MessageSquare
                          className={cn(
                            "size-3.5 shrink-0",
                            isActiveChat ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate leading-snug">{label}</div>
                          {chat.title && (
                            <div
                              className="truncate font-mono text-[10px] leading-tight text-[var(--text-tertiary)]"
                              translate="no"
                            >
                              {chat.repoName}
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-[var(--text-tertiary)] tabular-nums">
                          {formatted}
                        </span>
                      </Link>
                      <button
                        type="button"
                        disabled={deletingId === chat.session_id}
                        aria-label={`Delete conversation ${label}`}
                        onClick={() => setPendingDeleteChatId(chat.session_id)}
                        className="absolute right-1.5 inline-flex size-6 items-center justify-center rounded-[2px] text-[var(--text-tertiary)] opacity-0 transition-opacity hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        {deletingId === chat.session_id ? (
                          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="size-3" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--bg-canvas)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition-[width] duration-[var(--dur-ui)] ease-[var(--ease-out)] md:block",
          collapsed ? "w-[var(--sidebar-collapsed)]" : "w-[var(--sidebar-width)]"
        )}
      >
        {renderSidebarBody({ compact: collapsed })}
      </aside>

      {/* Mobile Drawer */}
      <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        <SheetContent side="left" className="w-[272px] p-0" showCloseButton={false}>
          <SheetHeader className="sr-only">
            <SheetTitle>Workspace navigation</SheetTitle>
          </SheetHeader>
          {renderSidebarBody({ onNavigate: () => setMobileDrawerOpen(false) })}
        </SheetContent>
      </Sheet>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-surface)]">
        {/* Topbar */}
        <header className="flex h-[var(--topbar-height)] shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open workspace sidebar"
              className="inline-flex size-8 items-center justify-center rounded-[var(--radius-xs)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] md:hidden"
            >
              <Menu className="size-4.5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <Link
                href="/dashboard"
                className={cn(
                  "rounded-[var(--radius-xs)] px-1.5 py-1 transition-colors duration-[var(--dur-micro)] hover:bg-[var(--bg-subtle)]",
                  !activeRepoDisplayName
                    ? "font-semibold text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)]"
                )}
              >
                Workspace
              </Link>
              {activeRepoDisplayName && (
                <>
                  <span className="text-[var(--border-strong)]" aria-hidden="true">
                    /
                  </span>
                  <span className="truncate font-semibold text-[var(--text-primary)]" translate="no">
                    {activeRepoDisplayName}
                  </span>
                  {resolvedRepo?.branch && (
                    <span className="hidden items-center gap-1 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10.5px] leading-none text-[var(--text-tertiary)] sm:inline-flex">
                      <GitBranch className="size-2.5" aria-hidden="true" />
                      {resolvedRepo.branch}
                    </span>
                  )}
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {showRepoTabs && (
              <div
                role="tablist"
                aria-label="Repository views"
                className="hidden h-[var(--topbar-height)] items-center gap-0.5 lg:flex"
              >
                {REPO_TABS.map((tab) => {
                  const active = currentTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => handleTabChange(tab.id)}
                      className={cn(
                        "relative flex h-full items-center gap-1.5 px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-[var(--dur-micro)]",
                        active
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-3.5 shrink-0",
                          active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                        )}
                        aria-hidden="true"
                      />
                      {tab.label}
                      {active && <SlidingTabIndicator layoutId="workspace-topbar-tab" />}
                    </button>
                  );
                })}
              </div>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label="Account options"
                    className="inline-flex h-8 max-w-[200px] items-center gap-2 rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 text-left transition-colors duration-[var(--dur-micro)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-canvas)]/70 sm:pr-2"
                  />
                }
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    width={24}
                    height={24}
                    className="size-6 shrink-0 rounded-[2px] object-cover"
                  />
                ) : (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-[2px] bg-[var(--accent-subtle)] text-[10px] font-semibold text-[var(--accent)]">
                    {initials}
                  </span>
                )}
                <span className="hidden truncate text-[12.5px] font-medium text-[var(--text-primary)] sm:inline">
                  {displayName}
                </span>
                <ChevronDown className="hidden size-3.5 shrink-0 text-[var(--text-tertiary)] sm:inline" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="flex items-start justify-between gap-2 px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                      {displayName}
                    </div>
                    {user.email && (
                      <div className="truncate text-[11.5px] text-[var(--text-tertiary)]">
                        {user.email}
                      </div>
                    )}
                  </div>
                  {isPro ? (
                    <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[2px] bg-[#062314] px-1.5 font-mono text-[10px] font-medium text-white">
                      <span className="size-1.5 rounded-full bg-[#4DEA9C]" aria-hidden="true" />
                      Pro
                    </span>
                  ) : (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      Free
                    </Badge>
                  )}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/dashboard/profile" />}>
                  <UserIcon className="size-4" aria-hidden="true" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
                  <Settings className="size-4" aria-hidden="true" />
                  Settings & API keys
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/pricing" />}>
                  <CreditCard className="size-4" aria-hidden="true" />
                  Plans & billing
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>
                  <LogOut className="size-4" aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Mobile Repo Tabs strip */}
        {showRepoTabs && (
          <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 lg:hidden">
            {REPO_TABS.map((tab) => {
              const active = currentTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={cn(
                    "relative inline-flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-medium whitespace-nowrap",
                    active ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-3.5 shrink-0",
                      active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                    )}
                    aria-hidden="true"
                  />
                  {tab.label}
                  {active && (
                    <span className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Active Workspace Pane */}
        <main id="main-content" className="min-h-0 flex-1 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Command Palette (instant 0ms open/close) */}
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        repos={repos}
        activeRepoPath={activeRepoPath}
      />

      {/* New Chat Dialog */}
      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Start a new conversation</DialogTitle>
            <DialogDescription>
              Choose a synced repository to open a fresh thread.
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[280px] flex-col gap-1.5 overflow-y-auto py-1">
            {completedRepos.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[var(--text-tertiary)]">
                Connect and sync a repository first.
              </p>
            ) : (
              completedRepos.map((repo) => (
                <button
                  key={repo.id}
                  type="button"
                  onClick={() => {
                    setNewChatOpen(false);
                    router.push(`${githubUrlToRepoPath(repo.github_url)}?tab=chat&new=1`);
                  }}
                  className="flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-subtle)]"
                >
                  <FolderGit2 className="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <span className="truncate">{repoShortName(repo.github_url)}</span>
                  <span className="ml-auto font-mono text-[11px] font-normal text-[var(--text-tertiary)]">
                    {repo.branch}
                  </span>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Conversation */}
      <AlertDialog
        open={Boolean(pendingDeleteChatId)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteChatId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes all messages in this thread from your
              workspace. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose variant="outline">Cancel</AlertDialogClose>
            <Button
              variant="destructive-solid"
              onClick={handleConfirmDeleteChat}
              disabled={Boolean(deletingId)}
            >
              {deletingId ? "Deleting…" : "Delete conversation"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardLoader />}>
      <SidebarContent>{children}</SidebarContent>
    </Suspense>
  );
}
