"use client";

import { useState, useEffect } from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck, Check, AlertCircle, Loader2, Trash2 } from "lucide-react";
import { useLocalKeys } from "@/app/lib/useLocalKeys";
import {
  listProviders,
  validateProviderKey,
  type ProviderMeta,
} from "@/app/lib/api";
import { ProviderIcon } from "@/app/components/ProviderIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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

const FALLBACK_PROVIDERS: Record<string, ProviderMeta> = {
  google: {
    display_name: "Google Gemini",
    key_prefix: "AIza",
    has_server_key: true,
    models: [],
  },
  openai: {
    display_name: "OpenAI",
    key_prefix: "sk-",
    has_server_key: false,
    models: [],
  },
  anthropic: {
    display_name: "Anthropic",
    key_prefix: "sk-ant-",
    has_server_key: false,
    models: [],
  },
  groq: {
    display_name: "Groq",
    key_prefix: "gsk_",
    has_server_key: false,
    models: [],
  },
};

export default function SettingsPage() {
  const { getKey, setKey, removeKey } = useLocalKeys();
  const [activeTab, setActiveTab] = useState<"providers" | "privacy">("providers");
  const [providers, setProviders] = useState<Record<string, ProviderMeta>>(FALLBACK_PROVIDERS);
  const [inputKeys, setInputKeys] = useState<Record<string, string>>({});
  const [dirtyProviders, setDirtyProviders] = useState<Set<string>>(new Set());
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [testStatus, setTestStatus] = useState<
    Record<string, { loading: boolean; valid?: boolean; msg?: string }>
  >({});
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      let data = FALLBACK_PROVIDERS;
      try {
        data = await listProviders();
      } catch {
        // fallback when offline
      }
      if (!active) return;
      setProviders(data);
      const initial: Record<string, string> = {};
      Object.keys(data).forEach((p) => {
        const existing = getKey(p);
        if (existing) initial[p] = existing;
      });
      setInputKeys(initial);
    }
    load();
    return () => {
      active = false;
    };
  }, [getKey]);

  // Warn before navigating away with unsaved key edits
  useEffect(() => {
    if (dirtyProviders.size === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyProviders]);

  const handleSave = (provider: string) => {
    const val = (inputKeys[provider] || "").trim();
    if (!val) return;
    setKey(provider, val);
    setDirtyProviders((prev) => {
      const next = new Set(prev);
      next.delete(provider);
      return next;
    });
    setTestStatus((prev) => ({
      ...prev,
      [provider]: { loading: false, valid: true, msg: "Saved to this browser." },
    }));
  };

  const handleConfirmRemove = () => {
    if (!pendingRemove) return;
    const p = pendingRemove;
    removeKey(p);
    setInputKeys((prev) => ({ ...prev, [p]: "" }));
    setDirtyProviders((prev) => {
      const next = new Set(prev);
      next.delete(p);
      return next;
    });
    setTestStatus((prev) => ({ ...prev, [p]: { loading: false } }));
    setPendingRemove(null);
  };

  const handleTest = async (provider: string) => {
    const key = (inputKeys[provider] || getKey(provider) || "").trim();
    if (!key) return;
    setTestStatus((prev) => ({
      ...prev,
      [provider]: { loading: true, msg: "Validating key…" },
    }));
    try {
      const data = await validateProviderKey(provider, key);
      setTestStatus((prev) => ({
        ...prev,
        [provider]: { loading: false, valid: data.valid, msg: data.message },
      }));
    } catch {
      setTestStatus((prev) => ({
        ...prev,
        [provider]: {
          loading: false,
          valid: false,
          msg: "Could not reach backend to validate this key.",
        },
      }));
    }
  };

  return (
    <div className="min-h-full bg-[var(--bg-canvas)] px-4 py-8 sm:px-8">
      <div className="mx-auto grid max-w-[1000px] items-start gap-8 md:grid-cols-[220px_1fr]">
        {/* Section Nav */}
        <aside>
          <h1 className="px-2.5 text-[24px] leading-tight font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Settings
          </h1>
          <p className="mt-1 px-2.5 text-[12.5px] text-[var(--text-tertiary)]">
            Workspace &amp; model keys
          </p>
          <nav aria-label="Settings sections" className="mt-5 flex flex-col gap-0.5">
            {(
              [
                { id: "providers", label: "API keys & providers", icon: KeyRound },
                { id: "privacy", label: "Privacy & storage", icon: ShieldCheck },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    "relative flex items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13.5px] font-medium transition-colors duration-[var(--dur-micro)]",
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]/70 hover:text-[var(--text-primary)]"
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 bottom-1.5 left-0 w-[2px] rounded-full bg-[var(--accent)]"
                    />
                  )}
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                    )}
                    aria-hidden="true"
                  />
                  {label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <div className="flex flex-col gap-6">
          {activeTab === "providers" ? (
            <>
              <div>
                <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  API keys &amp; model providers
                </h2>
                <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                  Bring your own key to unlock additional models across chats and reports.
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[#062314] bg-[#062314] px-4 py-3.5 text-[13px] text-white/85">
                <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-[#4DEA9C]" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong className="font-semibold text-white">Browser-only storage:</strong>{" "}
                  Keys are saved solely in{" "}
                  <code className="rounded-[2px] bg-white/10 px-1 py-0.5 font-mono text-[11.5px] text-[#86F2BD]">
                    localStorage
                  </code>
                  , sent over TLS only during active requests, and never stored in GitDecode databases.
                </p>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]">
                {Object.entries(providers).map(([providerKey, info]) => {
                  const isSaved = Boolean(getKey(providerKey));
                  const isDirty = dirtyProviders.has(providerKey);
                  const status = testStatus[providerKey];
                  const isRevealed = Boolean(revealed[providerKey]);
                  const inputId = `api-key-${providerKey}`;
                  const statusId = `api-status-${providerKey}`;

                  return (
                    <div key={providerKey} className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                            <ProviderIcon provider={providerKey} size={18} />
                          </span>
                          <div>
                            <label
                              htmlFor={inputId}
                              className="flex items-center gap-2 text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]"
                            >
                              {info.display_name}
                              {isDirty && (
                                <span
                                  className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[var(--status-warning)]"
                                  title="Unsaved changes"
                                >
                                  <span className="size-1.5 rounded-full bg-[var(--status-warning)]" aria-hidden="true" />
                                  Unsaved
                                </span>
                              )}
                            </label>
                            <p className="font-mono text-[11px] text-[var(--text-tertiary)]">
                              Prefix: {info.key_prefix}…
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {info.has_server_key && (
                            <Badge variant="secondary">Free tier included</Badge>
                          )}
                          {isSaved && <Badge variant="success">Configured</Badge>}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="relative min-w-0 flex-1">
                          <Input
                            id={inputId}
                            type={isRevealed ? "text" : "password"}
                            autoComplete="off"
                            spellCheck={false}
                            value={inputKeys[providerKey] || ""}
                            onChange={(e) => {
                              setInputKeys((prev) => ({
                                ...prev,
                                [providerKey]: e.target.value,
                              }));
                              setDirtyProviders((prev) =>
                                new Set(prev).add(providerKey)
                              );
                            }}
                            placeholder={`Enter ${info.display_name} key (${info.key_prefix}…)`}
                            aria-describedby={status?.msg ? statusId : undefined}
                            className="pr-9 font-mono text-[13px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRevealed((prev) => ({
                                ...prev,
                                [providerKey]: !prev[providerKey],
                              }))
                            }
                            aria-label={isRevealed ? "Hide API key" : "Show API key"}
                            className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-[var(--radius-xs)] text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          >
                            {isRevealed ? (
                              <EyeOff className="size-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="size-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            size="default"
                            disabled={!(inputKeys[providerKey] || "").trim()}
                            onClick={() => handleSave(providerKey)}
                          >
                            Save
                          </Button>
                          {isSaved && (
                            <>
                              <Button
                                size="default"
                                variant="outline"
                                disabled={status?.loading}
                                onClick={() => handleTest(providerKey)}
                              >
                                {status?.loading && (
                                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                                )}
                                {status?.loading ? "Testing…" : "Test"}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Remove ${info.display_name} API key`}
                                onClick={() => setPendingRemove(providerKey)}
                              >
                                <Trash2
                                  className="size-4 text-[var(--status-danger)]"
                                  aria-hidden="true"
                                />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Reserved height avoids layout shift when status appears */}
                      <div className="mt-2 min-h-[20px]" aria-live="polite">
                        {status?.msg && (
                          <p
                            id={statusId}
                            className={cn(
                              "inline-flex items-center gap-1.5 text-[12.5px] font-medium",
                              status.valid === true
                                ? "text-[var(--status-success)]"
                                : status.valid === false
                                  ? "text-[var(--status-danger)]"
                                  : "text-[var(--text-secondary)]"
                            )}
                          >
                            {status.valid === true && (
                              <Check className="size-3.5" aria-hidden="true" />
                            )}
                            {status.valid === false && (
                              <AlertCircle className="size-3.5" aria-hidden="true" />
                            )}
                            {status.msg}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <section className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)] sm:p-7">
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                Privacy &amp; data storage
              </h2>
              <div className="mt-4 space-y-3 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                <p>
                  GitDecode keeps user-supplied LLM keys strictly in client-side{" "}
                  <code className="font-mono text-[12.5px]">localStorage</code>. They are
                  held in memory only while processing a single request and are never
                  written to server logs or PostgreSQL tables.
                </p>
                <p>
                  Indexed repository AST graphs and conversation records are partitioned
                  per authenticated user account using Supabase Row-Level Security.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>

      <AlertDialog
        open={Boolean(pendingRemove)}
        onOpenChange={(o) => {
          if (!o) setPendingRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove API key?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the saved{" "}
              {pendingRemove ? providers[pendingRemove]?.display_name : ""} key from
              this browser. You can re-add it anytime.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose variant="outline">Cancel</AlertDialogClose>
            <Button variant="destructive-solid" onClick={handleConfirmRemove}>
              Remove key
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
