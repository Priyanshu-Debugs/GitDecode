"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { MessageSquare, FolderGit2, Settings, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/app/lib/useAuth";
import { useSubscription } from "@/app/lib/useSubscription";
import {
  listRepos,
  listChatSessions,
  getUserActivity,
  type RepoItem,
  type UserActivityItem,
} from "@/app/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { githubUrlToRepoPath } from "../_components/helpers";

interface HeatmapDay {
  key: string;
  dateLabel: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

function formatDateKey(d: Date): string {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${da}`;
}

function buildHeatmap(
  logs: UserActivityItem[],
  chats: any[],
  repos: RepoItem[]
) {
  const counts: Record<string, number> = {};
  logs.forEach((l) => {
    if (l?.created_at) {
      const k = formatDateKey(new Date(l.created_at));
      counts[k] = (counts[k] || 0) + 1;
    }
  });
  chats.forEach((c) => {
    if (c?.latest_at) {
      const k = formatDateKey(new Date(c.latest_at));
      counts[k] = (counts[k] || 0) + 1;
    }
  });
  repos.forEach((r) => {
    if (r?.created_at) {
      const k = formatDateKey(new Date(r.created_at));
      counts[k] = (counts[k] || 0) + 1;
    }
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(today.getDate() - 364);
  // Align start to Sunday
  start.setDate(start.getDate() - start.getDay());

  const weeks: HeatmapDay[][] = [];
  let currentStreak = 0;
  let longestStreak = 0;
  let running = 0;
  let total = 0;

  const cursor = new Date(start);
  const allDays: HeatmapDay[] = [];

  while (cursor <= today || weeks.length === 0) {
    const week: HeatmapDay[] = [];
    for (let d = 0; d < 7; d++) {
      const key = formatDateKey(cursor);
      const isFuture = cursor > today;
      const count = isFuture ? 0 : counts[key] || 0;
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;
      const item: HeatmapDay = {
        key,
        dateLabel: new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }).format(cursor),
        count,
        level,
      };
      if (!isFuture) {
        total += count;
        allDays.push(item);
        if (count > 0) {
          running++;
          if (running > longestStreak) longestStreak = running;
        } else {
          running = 0;
        }
      }
      week.push(item);
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
    if (weeks.length > 54) break;
  }

  for (let i = allDays.length - 1; i >= 0; i--) {
    if (allDays[i].count > 0) currentStreak++;
    else if (i < allDays.length - 1) break;
  }

  return { weeks, total, currentStreak, longestStreak };
}

const LEVEL_COLORS: Record<number, string> = {
  0: "#EEF2F0",
  1: "#C6EED8",
  2: "#6BD69E",
  3: "#118D4F",
  4: "#062314",
};

export default function ProfilePage() {
  const { user, loading: authLoading } = useAuth(true);
  const { isPro } = useSubscription();
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [chats, setChats] = useState<any[]>([]);
  const [activity, setActivity] = useState<UserActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [repoList, actList] = await Promise.all([
          listRepos().catch(() => []),
          getUserActivity().catch(() => []),
        ]);
        const completed = repoList.filter((r) => r.status === "completed");
        const sessionsPerRepo = await Promise.all(
          completed.map((r) =>
            listChatSessions(r.id)
              .then((ss) =>
                ss.map((s) => ({
                  ...s,
                  repoName: r.github_url.split("/").pop() || "Repository",
                }))
              )
              .catch(() => [])
          )
        );
        if (!active) return;
        setRepos(repoList);
        setActivity(Array.isArray(actList) ? actList : []);
        setChats(
          sessionsPerRepo
            .flat()
            .sort(
              (a, b) =>
                new Date(b.latest_at).getTime() - new Date(a.latest_at).getTime()
            )
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const heatmap = useMemo(
    () => buildHeatmap(activity, chats, repos),
    [activity, chats, repos]
  );

  if (authLoading || !user) {
    return (
      <div className="min-h-full bg-[var(--bg-canvas)] px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-[980px] space-y-6">
          <Skeleton className="h-24 w-full rounded-[var(--radius-lg)]" />
          <Skeleton className="h-44 w-full rounded-[var(--radius-lg)]" />
        </div>
      </div>
    );
  }

  const displayName =
    user.user_metadata?.full_name ||
    user.user_metadata?.preferred_username ||
    user.user_metadata?.user_name ||
    user.email?.split("@")[0] ||
    "Developer";
  const handle =
    user.user_metadata?.preferred_username || user.user_metadata?.user_name;
  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;
  const joined = user.created_at
    ? new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
      new Date(user.created_at)
    )
    : null;

  return (
    <div className="min-h-full bg-[var(--bg-canvas)] px-4 py-8 sm:px-8">
      <div className="mx-auto flex max-w-[1000px] flex-col gap-6">
        {/* Profile Header */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                width={56}
                height={56}
                className="size-14 rounded-[4px] border border-[var(--border-default)] object-cover"
              />
            ) : (
              <span className="flex size-14 items-center justify-center rounded-[4px] border border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[18px] font-semibold text-[var(--accent)]">
                {displayName.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                  {displayName}
                </h1>
                {isPro ? (
                  <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[2px] bg-[#062314] px-2 font-mono text-[10.5px] font-medium text-white">
                    <span className="size-1.5 rounded-full bg-[#4DEA9C]" aria-hidden="true" />
                    Pro
                  </span>
                ) : (
                  <Badge variant="outline" className="font-mono text-[10.5px]">
                    Free
                  </Badge>
                )}
              </div>
              <p className="mt-1 font-mono text-[12px] text-[var(--text-tertiary)]">
                {handle ? `@${handle}` : user.email}
                {joined ? ` · Member since ${joined}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" render={<Link href="/dashboard/settings" />}>
              <Settings className="size-3.5" aria-hidden="true" />
              Settings
            </Button>
            {!isPro && (
              <Button size="sm" render={<Link href="/pricing" />}>
                Upgrade to Pro
              </Button>
            )}
          </div>
        </section>

        {/* KPI Ruled Strip */}
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-4">
          {[
            { label: "Repositories", value: repos.length },
            { label: "Conversations", value: chats.length },
            { label: "Current streak", value: `${heatmap.currentStreak}d` },
            { label: "Longest streak", value: `${heatmap.longestStreak}d` },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-[var(--bg-surface)] p-5">
              <div className="text-[12px] font-medium text-[var(--text-tertiary)]">
                {kpi.label}
              </div>
              <div className="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
                {loading ? "—" : kpi.value}
              </div>
            </div>
          ))}
        </div>

        {/* Contribution Heatmap */}
        <section className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              Activity overview
            </h2>
            <span className="font-mono text-[11.5px] text-[var(--text-tertiary)] tabular-nums">
              {heatmap.total} actions in the last year
            </span>
          </div>

          <div className="mt-4 overflow-x-auto pb-1">
            <div className="inline-flex gap-[3px]" role="img" aria-label={`Activity heatmap showing ${heatmap.total} actions`}>
              {heatmap.weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[3px]">
                  {week.map((day) => (
                    <span
                      key={day.key}
                      title={`${day.dateLabel}: ${day.count} ${day.count === 1 ? "action" : "actions"}`}
                      className="block size-[11px] rounded-[2px]"
                      style={{ backgroundColor: LEVEL_COLORS[day.level] }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-end gap-1.5 font-mono text-[10.5px] text-[var(--text-tertiary)]">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span
                key={lvl}
                className="inline-block size-2.5 rounded-[2px]"
                style={{ backgroundColor: LEVEL_COLORS[lvl] }}
              />
            ))}
            <span>More</span>
          </div>
        </section>

        {/* Recent Activity List */}
        <section className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            Recent activity
          </h2>

          {loading ? (
            <div className="mt-4 space-y-2.5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : repos.length === 0 && chats.length === 0 ? (
            <p className="mt-4 text-[13.5px] text-[var(--text-secondary)]">
              Connect a repository or start a conversation to see activity here.
            </p>
          ) : (
            <ul className="mt-3 -mx-2 divide-y divide-[var(--border-subtle)]">
              {chats.slice(0, 5).map((chat) => (
                <li
                  key={chat.session_id}
                  className="flex items-center justify-between gap-3 rounded-[2px] px-2 py-3 text-[13.5px] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--accent-subtle)]/30"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MessageSquare className="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    <span className="truncate text-[var(--text-primary)]">
                      Conversation in{" "}
                      <span className="font-medium" translate="no">
                        {chat.repoName}
                      </span>
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11.5px] text-[var(--text-tertiary)] tabular-nums">
                    {new Intl.DateTimeFormat("en-US", {
                      month: "short",
                      day: "numeric",
                    }).format(new Date(chat.latest_at))}
                  </span>
                </li>
              ))}
              {repos.slice(0, 4).map((repo) => (
                <li
                  key={repo.id}
                  className="flex items-center justify-between gap-3 rounded-[2px] px-2 py-3 text-[13.5px] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--accent-subtle)]/30"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FolderGit2 className="size-4 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true" />
                    <span className="truncate text-[var(--text-primary)]">
                      Indexed{" "}
                      <span className="font-mono text-[12.5px]" translate="no">
                        {repo.github_url.replace("https://github.com/", "").replace("local://", "local/")}
                      </span>
                    </span>
                  </div>
                  <Link
                    href={repo.status === "completed" ? githubUrlToRepoPath(repo.github_url) : "/dashboard"}
                    className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
                  >
                    Open
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
