"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  FolderGit2,
  Home,
  MessageSquare,
  FileText,
  Network,
  GitBranch,
  BarChart3,
  Settings,
  User,
  Plus,
  Search,
  CreditCard,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { RepoItem } from "@/app/lib/api";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repos: RepoItem[];
  activeRepoPath?: string | null;
  onOpenAddRepo?: () => void;
}

function repoToPath(githubUrl: string): string {
  try {
    if (githubUrl.startsWith("local://")) {
      return `/dashboard/repo/local/${encodeURIComponent(githubUrl.replace("local://", ""))}`;
    }
    const parts = githubUrl.replace(/\.git$/, "").replace(/\/$/, "").split("/");
    const repo = parts[parts.length - 1];
    const owner = parts[parts.length - 2];
    if (owner && repo) {
      return `/dashboard/repo/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    }
  } catch {
    // ignore
  }
  return "/dashboard";
}

function repoDisplayName(githubUrl: string): string {
  if (githubUrl.startsWith("local://")) {
    return `local/${githubUrl.replace("local://", "")}`;
  }
  const parts = githubUrl.replace(/\.git$/, "").replace(/\/$/, "").split("/");
  if (parts.length >= 2) {
    return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
  }
  return githubUrl;
}

/**
 * Keyboard-initiated Command Palette (Cmd+K / Ctrl+K).
 * Deliberately renders with ZERO open/close animation per emil-design-eng frequency gate.
 */
export function CommandPalette({
  open,
  onOpenChange,
  repos,
  activeRepoPath,
  onOpenAddRepo,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const runAction = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  const completedRepos = repos.filter((r) => r.status === "completed");

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[var(--z-overlay)] bg-[#062314]/30" />
        <DialogPrimitive.Popup
          aria-label="Command palette"
          className="fixed top-[16%] left-1/2 z-[var(--z-modal)] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-raised)] shadow-[var(--shadow-lg)] overscroll-contain"
        >
          <Command className="flex flex-col" shouldFilter>
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4">
              <Search className="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search repositories, views, or actions…"
                className="h-12 w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />
              <kbd className="hidden shrink-0 rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--text-tertiary)] sm:inline-block">
                ESC
              </kbd>
            </div>

            <Command.List className="max-h-[340px] overflow-y-auto p-2">
              <Command.Empty className="py-10 text-center text-[13px] text-[var(--text-tertiary)]">
                No matching repositories or commands.
              </Command.Empty>

              <Command.Group
                heading="Quick actions"
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--text-tertiary)]"
              >
                <Command.Item
                  value="Workspace overview home"
                  onSelect={() => runAction(() => router.push("/dashboard"))}
                  className="relative flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--text-primary)]"
                >
                  <Home className="size-4 text-[var(--text-tertiary)]" aria-hidden="true" />
                  Go to workspace overview
                </Command.Item>
                {onOpenAddRepo && (
                  <Command.Item
                    value="Add connect new repository import github upload zip"
                    onSelect={() => runAction(onOpenAddRepo)}
                    className="relative flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--text-primary)]"
                  >
                    <Plus className="size-4 text-[var(--text-tertiary)]" aria-hidden="true" />
                    Add repository
                  </Command.Item>
                )}
              </Command.Group>

              {activeRepoPath && (
                <Command.Group
                  heading="Current repository"
                  className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--text-tertiary)]"
                >
                  {[
                    { tab: "chat", label: "Open Chat", icon: MessageSquare },
                    { tab: "report", label: "Open Architecture Report", icon: FileText },
                    { tab: "graph", label: "Open Knowledge Graph", icon: Network },
                    { tab: "diagrams", label: "Open Diagrams", icon: GitBranch },
                    { tab: "insights", label: "Open Insights & Blast Radius", icon: BarChart3 },
                  ].map(({ tab, label, icon: Icon }) => (
                    <Command.Item
                      key={tab}
                      value={label}
                      onSelect={() =>
                        runAction(() => router.push(`${activeRepoPath}?tab=${tab}`))
                      }
                      className="relative flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--text-primary)]"
                    >
                      <Icon className="size-4 text-[var(--text-tertiary)]" aria-hidden="true" />
                      {label}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}

              {completedRepos.length > 0 && (
                <Command.Group
                  heading="Repositories"
                  className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--text-tertiary)]"
                >
                  {completedRepos.map((repo) => {
                    const name = repoDisplayName(repo.github_url);
                    const path = repoToPath(repo.github_url);
                    return (
                      <Command.Item
                        key={repo.id}
                        value={name}
                        onSelect={() => runAction(() => router.push(path))}
                        className="relative flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--text-primary)]"
                      >
                        <FolderGit2 className="size-4 text-[var(--accent)]" aria-hidden="true" />
                        <span className="truncate" translate="no">{name}</span>
                        <span className="ml-auto rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10.5px] leading-none text-[var(--text-tertiary)]">
                          {repo.branch}
                        </span>
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              )}

              <Command.Group
                heading="Account"
                className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--text-tertiary)]"
              >
                <Command.Item
                  value="Settings API keys providers BYOK"
                  onSelect={() => runAction(() => router.push("/dashboard/settings"))}
                  className="relative flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--text-primary)]"
                >
                  <Settings className="size-4 text-[var(--text-tertiary)]" aria-hidden="true" />
                  Settings &amp; API keys
                </Command.Item>
                <Command.Item
                  value="Profile activity streak"
                  onSelect={() => runAction(() => router.push("/dashboard/profile"))}
                  className="relative flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--text-primary)]"
                >
                  <User className="size-4 text-[var(--text-tertiary)]" aria-hidden="true" />
                  Profile
                </Command.Item>
                <Command.Item
                  value="Pricing plans upgrade pro billing"
                  onSelect={() => runAction(() => router.push("/pricing"))}
                  className="relative flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-subtle)] aria-selected:text-[var(--text-primary)]"
                >
                  <CreditCard className="size-4 text-[var(--text-tertiary)]" aria-hidden="true" />
                  Plans &amp; billing
                </Command.Item>
              </Command.Group>
            </Command.List>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 font-mono text-[10.5px] text-[var(--text-tertiary)]">
              <span className="flex items-center gap-3">
                <span>↑↓ navigate</span>
                <span>↵ open</span>
              </span>
              <span>esc close</span>
            </div>
          </Command>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
