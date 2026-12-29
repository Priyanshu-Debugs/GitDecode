"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  Edit2,
  LogOut,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  adminLogin,
  adminListProRequests,
  adminGetProRequestStats,
  adminApproveProRequest,
  adminRejectProRequest,
  adminDeleteProRequest,
  adminGetAnalytics,
  adminListUsers,
  adminGetUserDetail,
  adminListSubscriptions,
  adminUpdateSubscription,
  adminRevokeSubscription,
} from "@/app/lib/api";
import { BrandMark } from "@/app/components/BrandMark";
import AdminCharts from "@/app/components/AdminCharts";
import { useToast } from "@/app/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { cn } from "@/lib/utils";

type TabType = "overview" | "users" | "subscriptions" | "pro-requests";

function formatDate(input: string | Date | null) {
  if (!input) return "No expiry";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default function AdminPage() {
  const { toast } = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [requests, setRequests] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [users, setUsers] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [reqFilter, setReqFilter] = useState("all");

  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<any>(null);

  // Dialog states (replacing native prompt/confirm)
  const [approveReq, setApproveReq] = useState<any | null>(null);
  const [rejectReq, setRejectReq] = useState<any | null>(null);
  const [deleteReqId, setDeleteReqId] = useState<string | null>(null);
  const [editingSub, setEditingSub] = useState<any | null>(null);
  const [revokeUserId, setRevokeUserId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [durationDays, setDurationDays] = useState(365);

  useEffect(() => {
    if (localStorage.getItem("gitdecode_admin_token")) {
      setIsAuthenticated(true);
    }
  }, []);

  const fetchAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [reqs, st, analytics, us, subs] = await Promise.all([
        adminListProRequests(),
        adminGetProRequestStats(),
        adminGetAnalytics().catch(() => null),
        adminListUsers().catch(() => []),
        adminListSubscriptions().catch(() => []),
      ]);
      setRequests(reqs);
      setStats(st);
      if (analytics) setAnalyticsData(analytics);
      setUsers(us);
      setSubscriptions(subs);
    } catch (err: any) {
      if (
        err?.message?.includes("401") ||
        err?.message?.includes("expired") ||
        err?.message?.includes("token")
      ) {
        localStorage.removeItem("gitdecode_admin_token");
        setIsAuthenticated(false);
      } else {
        toast({
          variant: "error",
          title: "Failed to load admin data",
          description: err?.message,
        });
      }
    } finally {
      setLoadingData(false);
    }
  }, [toast]);

  useEffect(() => {
    if (isAuthenticated) fetchAll();
  }, [isAuthenticated, fetchAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await adminLogin(password);
      localStorage.setItem("gitdecode_admin_token", res.token);
      setIsAuthenticated(true);
      setPassword("");
    } catch (err: any) {
      setLoginError(err?.message || "Invalid admin password.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("gitdecode_admin_token");
    setIsAuthenticated(false);
  };

  const handleApprove = async () => {
    if (!approveReq) return;
    setActionLoading(approveReq.id);
    try {
      await adminApproveProRequest(approveReq.id, notes, durationDays);
      toast({ variant: "success", title: "Pro request approved" });
      setApproveReq(null);
      setNotes("");
      await fetchAll();
    } catch (err: any) {
      toast({ variant: "error", title: "Approval failed", description: err?.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!rejectReq) return;
    setActionLoading(rejectReq.id);
    try {
      await adminRejectProRequest(rejectReq.id, notes);
      toast({ variant: "info", title: "Pro request rejected" });
      setRejectReq(null);
      setNotes("");
      await fetchAll();
    } catch (err: any) {
      toast({ variant: "error", title: "Rejection failed", description: err?.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteReq = async () => {
    if (!deleteReqId) return;
    setActionLoading(deleteReqId);
    try {
      await adminDeleteProRequest(deleteReqId);
      toast({ variant: "success", title: "Request deleted" });
      setDeleteReqId(null);
      await fetchAll();
    } catch (err: any) {
      toast({ variant: "error", title: "Delete failed", description: err?.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveSub = async () => {
    if (!editingSub) return;
    setActionLoading(editingSub.user_id);
    try {
      await adminUpdateSubscription(editingSub.user_id, {
        plan: "pro",
        duration_days: durationDays,
      });
      toast({ variant: "success", title: "Subscription updated" });
      setEditingSub(null);
      await fetchAll();
    } catch (err: any) {
      toast({ variant: "error", title: "Update failed", description: err?.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleRevokeSub = async () => {
    if (!revokeUserId) return;
    setActionLoading(revokeUserId);
    try {
      await adminRevokeSubscription(revokeUserId);
      toast({ variant: "success", title: "Subscription revoked" });
      setRevokeUserId(null);
      await fetchAll();
    } catch (err: any) {
      toast({ variant: "error", title: "Revoke failed", description: err?.message });
    } finally {
      setActionLoading(null);
    }
  };

  const toggleUser = async (userId: string) => {
    if (expandedUser === userId) {
      setExpandedUser(null);
      setUserDetail(null);
      return;
    }
    setExpandedUser(userId);
    try {
      setUserDetail(await adminGetUserDetail(userId));
    } catch {
      setUserDetail(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-[380px] rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-7 shadow-[var(--shadow-sm)]"
        >
          <BrandMark size={26} />
          <h1 className="mt-5 text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Admin console
          </h1>
          <p className="mt-1 text-[13.5px] text-[var(--text-secondary)]">
            Enter your administrator password to manage users and subscriptions.
          </p>

          <div className="mt-6 flex flex-col gap-1.5">
            <label htmlFor="admin-password" className="text-[13px] font-medium text-[var(--text-primary)]">
              Password
            </label>
            <div className="relative">
              <Input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-[var(--radius-xs)] text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)]"
              >
                {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {loginError && (
            <p role="alert" className="mt-3 text-[12.5px] text-[var(--status-danger)]">
              {loginError}
            </p>
          )}

          <Button type="submit" size="lg" disabled={loginLoading} className="mt-5 w-full">
            {loginLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {loginLoading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const filteredRequests = requests.filter((r) => {
    if (reqFilter !== "all" && r.status !== reqFilter) return false;
    if (!q) return true;
    return (
      `${r.first_name} ${r.last_name}`.toLowerCase().includes(q) ||
      r.email?.toLowerCase().includes(q)
    );
  });
  const filteredUsers = users.filter(
    (u) =>
      !q ||
      u.email?.toLowerCase().includes(q) ||
      u.id?.toLowerCase().includes(q)
  );
  const filteredSubs = subscriptions.filter(
    (s) =>
      !q ||
      s.email?.toLowerCase().includes(q) ||
      s.plan?.toLowerCase().includes(q)
  );

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)]">
      {/* Topbar */}
      <header className="sticky top-0 z-[var(--z-topbar)] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="gd-container flex h-[var(--topbar-height)] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/">
              <BrandMark size={22} />
            </Link>
            <Badge variant="secondary">Admin</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={loadingData}>
              <RefreshCw
                className={cn("size-3.5", loadingData && "animate-spin")}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="size-3.5" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="gd-container py-8">
        {/* Tabs + Search */}
        <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {(
              [
                { id: "overview", label: "Overview" },
                { id: "pro-requests", label: `Pro requests (${stats.pending})` },
                { id: "users", label: `Users (${users.length})` },
                { id: "subscriptions", label: `Subscriptions (${subscriptions.length})` },
              ] as { id: TabType; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "rounded-[var(--radius-xs)] px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors tabular-nums",
                  activeTab === t.id
                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab !== "overview" && (
            <div className="relative w-full sm:w-[260px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--text-tertiary)]" aria-hidden="true" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search records…"
                aria-label="Search records"
                className="h-9 bg-[var(--bg-surface)] pl-8"
              />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="mt-6">
          {activeTab === "overview" && (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-4">
                {[
                  { label: "Total users", value: users.length },
                  { label: "Total repos", value: analyticsData?.kpis?.total_repos ?? 0 },
                  { label: "Pending Pro", value: stats.pending },
                  { label: "Approved Pro", value: stats.approved },
                ].map((k) => (
                  <div key={k.label} className="bg-[var(--bg-surface)] p-5">
                    <div className="text-[12px] font-medium text-[var(--text-tertiary)]">
                      {k.label}
                    </div>
                    <div className="mt-1 text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] tabular-nums">
                      {k.value}
                    </div>
                  </div>
                ))}
              </div>
              {analyticsData && (
                <AdminCharts
                  timeline={analyticsData.timeline || []}
                  topPages={analyticsData.top_pages || []}
                  kpis={
                    analyticsData.kpis || {
                      total_repos: 0,
                      total_chats: 0,
                      total_reports: 0,
                      pro_total: stats.total,
                      pro_pending: stats.pending,
                      pro_approved: stats.approved,
                      pro_rejected: stats.rejected,
                      conversion_rate: 0,
                    }
                  }
                />
              )}
            </div>
          )}

          {activeTab === "pro-requests" && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-1.5">
                {["all", "pending", "approved", "rejected"].map((f) => (
                  <Button
                    key={f}
                    size="xs"
                    variant={reqFilter === f ? "default" : "outline"}
                    onClick={() => setReqFilter(f)}
                    className="capitalize"
                  >
                    {f}
                  </Button>
                ))}
              </div>
              <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <table className="w-full min-w-[680px] text-left text-[13.5px]">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-tertiary)]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Applicant</th>
                      <th className="px-4 py-2.5 font-medium">Email</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Submitted</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {req.first_name} {req.last_name}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{req.email}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              req.status === "approved"
                                ? "success"
                                : req.status === "rejected"
                                  ? "destructive"
                                  : "warning"
                            }
                            className="capitalize"
                          >
                            {req.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-tertiary)] tabular-nums">
                          {formatDate(req.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {req.status === "pending" && (
                              <>
                                <Button
                                  size="xs"
                                  onClick={() => {
                                    setApproveReq(req);
                                    setNotes(req.admin_notes || "");
                                    setDurationDays(365);
                                  }}
                                >
                                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                                  Approve
                                </Button>
                                <Button
                                  size="xs"
                                  variant="outline"
                                  onClick={() => {
                                    setRejectReq(req);
                                    setNotes("");
                                  }}
                                >
                                  <XCircle className="size-3.5" aria-hidden="true" />
                                  Reject
                                </Button>
                              </>
                            )}
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label="Delete request"
                              onClick={() => setDeleteReqId(req.id)}
                            >
                              <Trash2 className="size-3.5 text-[var(--status-danger)]" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "users" && (
            <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <table className="w-full min-w-[600px] text-left text-[13.5px]">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-tertiary)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Email</th>
                    <th className="px-4 py-2.5 font-medium">Plan</th>
                    <th className="px-4 py-2.5 font-medium">Joined</th>
                    <th className="px-4 py-2.5 text-right font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredUsers.map((u) => {
                    const expanded = expandedUser === u.id;
                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {u.email || u.id}
                          {expanded && userDetail && (
                            <p className="mt-1 font-mono text-[11px] font-normal text-[var(--text-tertiary)]">
                              ID: {u.id} · Repos: {userDetail.repos?.length ?? 0}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.plan === "pro" ? "default" : "secondary"}>
                            {u.plan || "free"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-tertiary)] tabular-nums">
                          {formatDate(u.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button size="xs" variant="ghost" onClick={() => toggleUser(u.id)}>
                            {expanded ? (
                              <ChevronUp className="size-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="size-3.5" aria-hidden="true" />
                            )}
                            {expanded ? "Hide" : "Inspect"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "subscriptions" && (
            <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <table className="w-full min-w-[600px] text-left text-[13.5px]">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-tertiary)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">User</th>
                    <th className="px-4 py-2.5 font-medium">Plan</th>
                    <th className="px-4 py-2.5 font-medium">Expires</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredSubs.map((sub) => (
                    <tr key={sub.user_id}>
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {sub.email || sub.user_id}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={sub.plan === "pro" ? "default" : "secondary"}>
                          {sub.plan}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-[12.5px] text-[var(--text-tertiary)] tabular-nums">
                        {formatDate(sub.expires_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setEditingSub(sub);
                              setDurationDays(365);
                            }}
                          >
                            <Edit2 className="size-3" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            size="xs"
                            variant="destructive"
                            onClick={() => setRevokeUserId(sub.user_id)}
                          >
                            Revoke
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Approve Dialog */}
      <Dialog open={Boolean(approveReq)} onOpenChange={(o) => !o && setApproveReq(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Pro request</DialogTitle>
            <DialogDescription>
              Grant Developer Pro access to {approveReq?.email}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <label className="text-[13px] font-medium text-[var(--text-primary)]">
              Duration (days)
              <Input
                type="number"
                min={1}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value) || 365)}
                className="mt-1 tabular-nums"
              />
            </label>
            <label className="text-[13px] font-medium text-[var(--text-primary)]">
              Admin notes (optional)
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1"
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveReq(null)}>
              Cancel
            </Button>
            <Button onClick={handleApprove} disabled={Boolean(actionLoading)}>
              Approve access
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={Boolean(rejectReq)} onOpenChange={(o) => !o && setRejectReq(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Pro request</DialogTitle>
            <DialogDescription>Add optional notes for {rejectReq?.email}.</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason for rejection…" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectReq(null)}>Cancel</Button>
            <Button variant="destructive-solid" onClick={handleReject} disabled={Boolean(actionLoading)}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Subscription Dialog */}
      <Dialog open={Boolean(editingSub)} onOpenChange={(o) => !o && setEditingSub(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit subscription</DialogTitle>
            <DialogDescription>Update Pro duration for {editingSub?.email || editingSub?.user_id}.</DialogDescription>
          </DialogHeader>
          <label className="text-[13px] font-medium text-[var(--text-primary)]">
            Duration (days)
            <Input
              type="number"
              min={1}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value) || 365)}
              className="mt-1 tabular-nums"
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSub(null)}>Cancel</Button>
            <Button onClick={handleSaveSub} disabled={Boolean(actionLoading)}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Request */}
      <AlertDialog open={Boolean(deleteReqId)} onOpenChange={(o) => !o && setDeleteReqId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete request record?</AlertDialogTitle>
            <AlertDialogDescription>This permanently deletes the record and cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose variant="outline">Cancel</AlertDialogClose>
            <Button variant="destructive-solid" onClick={handleDeleteReq}>Delete</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm Revoke Subscription */}
      <AlertDialog open={Boolean(revokeUserId)} onOpenChange={(o) => !o && setRevokeUserId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke Pro subscription?</AlertDialogTitle>
            <AlertDialogDescription>The user will revert to the Hobby (Free) plan immediately.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose variant="outline">Cancel</AlertDialogClose>
            <Button variant="destructive-solid" onClick={handleRevokeSub}>Revoke</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
