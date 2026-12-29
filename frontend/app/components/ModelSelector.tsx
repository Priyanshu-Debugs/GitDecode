"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { ChevronDown, Check, KeyRound, Search } from "lucide-react";
import { ProviderIcon } from "./ProviderIcon";
export { ProviderIcon };
import { useLocalKeys } from "@/app/lib/useLocalKeys";
import {
  listProviders,
  discoverProviderModels,
  type ProviderMeta,
  type ProviderModelItem,
} from "@/app/lib/api";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const FALLBACK_PROVIDERS: Record<string, ProviderMeta> = {
  google: {
    display_name: "Google Gemini",
    key_prefix: "AIza",
    has_server_key: true,
    free_model: "gemini-3.5-flash-lite",
    models: [
      { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite" },
      { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash Lite" },
      { id: "gemini-3.1-pro", name: "Gemini 3.1 Pro" },
    ],
  },
  openai: {
    display_name: "OpenAI",
    key_prefix: "sk-",
    has_server_key: false,
    models: [
      { id: "gpt-4.1", name: "GPT-4.1" },
      { id: "gpt-4o", name: "GPT-4o" },
      { id: "gpt-4o-mini", name: "GPT-4o mini" },
    ],
  },
  anthropic: {
    display_name: "Anthropic",
    key_prefix: "sk-ant-",
    has_server_key: false,
    models: [
      { id: "claude-sonnet-4", name: "Claude Sonnet 4" },
      { id: "claude-haiku-4", name: "Claude Haiku 4" },
    ],
  },
  groq: {
    display_name: "Groq",
    key_prefix: "gsk_",
    has_server_key: false,
    models: [
      { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B" },
      { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B" },
    ],
  },
};

export default function ModelSelector() {
  const { getKey, getPreference, setPreference } = useLocalKeys();
  const [open, setOpen] = useState(false);
  const [providers, setProviders] = useState<Record<string, ProviderMeta>>(FALLBACK_PROVIDERS);
  const [liveModels, setLiveModels] = useState<Record<string, ProviderModelItem[]>>({});
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<{
    provider: string;
    model: string;
    name?: string;
  }>({ provider: "google", model: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite" });

  useEffect(() => {
    let active = true;
    async function loadData() {
      const pref = getPreference();
      let selectedProvider = pref.provider || "google";
      let selectedModel = pref.model || "gemini-3.5-flash-lite";
      if (selectedModel === "gemini-3.5-flash") {
        selectedModel = "gemini-3.5-flash-lite";
      }

      let providerData = FALLBACK_PROVIDERS;
      try {
        providerData = await listProviders();
      } catch {
        // Keep clean static fallback when backend is unreachable
      }

      if (!active) return;
      setProviders(providerData);

      const providerEntry = providerData[selectedProvider];
      if (!providerEntry) {
        selectedProvider = Object.keys(providerData)[0] || "google";
        selectedModel =
          providerData[selectedProvider]?.free_model ||
          providerData[selectedProvider]?.models?.[0]?.id ||
          "gemini-3.5-flash-lite";
      }

      const modelInfo = providerData[selectedProvider]?.models?.find(
        (m) => m.id === selectedModel
      );
      setSelected({
        provider: selectedProvider,
        model: selectedModel,
        name: modelInfo?.name,
      });
    }
    loadData();
    return () => {
      active = false;
    };
  }, [getPreference]);

  // Discover live models only when popover opens and user has a BYOK key
  useEffect(() => {
    if (!open) return;
    Object.keys(providers).forEach(async (providerKey) => {
      const key = getKey(providerKey);
      if (key && !liveModels[providerKey]) {
        try {
          const data = await discoverProviderModels(providerKey, key);
          if (data.models && data.models.length > 0) {
            setLiveModels((prev) => ({ ...prev, [providerKey]: data.models }));
          }
        } catch {
          // ignore silent live discovery failure
        }
      }
    });
  }, [open, providers, getKey, liveModels]);

  const handleSelect = (providerKey: string, model: ProviderModelItem) => {
    setSelected({ provider: providerKey, model: model.id, name: model.name });
    setPreference(providerKey, model.id, model.context_window);
    setOpen(false);
    setSearch("");
  };

  const displayName = useMemo(() => {
    if (selected.name) return selected.name;
    const p = providers[selected.provider];
    if (p) {
      const list = liveModels[selected.provider] || p.models;
      const found = list.find((m) => m.id === selected.model);
      if (found) return found.name;
    }
    return selected.model;
  }, [selected, providers, liveModels]);

  const needle = search.trim().toLowerCase();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] transition-[background-color,border-color] duration-[var(--dur-micro)] ease-[var(--ease-out)] hover:border-[var(--border-default)] hover:bg-[var(--bg-subtle)]"
            aria-label="Select model"
          />
        }
      >
        <ProviderIcon provider={selected.provider} size={14} />
        <span className="max-w-[160px] truncate">{displayName}</span>
        <ChevronDown className="size-3 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true" />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        side="top"
        sideOffset={8}
        className="w-[300px] overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-raised)] p-0 shadow-[var(--shadow-lg)]"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-3 py-2">
          <Search className="size-3.5 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter models…"
            aria-label="Filter models"
            className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
        </div>

        <div className="max-h-[300px] overflow-y-auto p-1.5">
          {Object.entries(providers).map(([providerKey, info]) => {
            const hasKey = Boolean(getKey(providerKey));
            const available = hasKey || info.has_server_key;
            const list = (liveModels[providerKey] || info.models).filter(
              (m) =>
                !needle ||
                m.name.toLowerCase().includes(needle) ||
                m.id.toLowerCase().includes(needle) ||
                info.display_name.toLowerCase().includes(needle)
            );
            if (list.length === 0) return null;

            return (
              <div key={providerKey} className="mb-1.5 last:mb-0">
                <div className="flex items-center justify-between px-2 py-1 text-[11px] font-medium text-[var(--text-tertiary)]">
                  <span>{info.display_name}</span>
                  {hasKey ? (
                    <span className="text-[var(--status-success)]">Key added</span>
                  ) : info.has_server_key ? (
                    <span>Free tier</span>
                  ) : (
                    <span>Key required</span>
                  )}
                </div>

                <div className="flex flex-col gap-0.5">
                  {list.map((model) => {
                    const isSelected =
                      selected.provider === providerKey && selected.model === model.id;
                    const locked = !available;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        disabled={locked}
                        onClick={() => handleSelect(providerKey, model)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-[var(--radius-xs)] px-2.5 py-1.5 text-left text-[13px] transition-colors duration-[var(--dur-micro)]",
                          isSelected
                            ? "bg-[var(--accent-subtle)] font-medium text-[var(--accent)]"
                            : locked
                              ? "cursor-not-allowed text-[var(--text-disabled)]"
                              : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <ProviderIcon
                            provider={providerKey}
                            size={14}
                            className={locked ? "opacity-45 grayscale" : undefined}
                          />
                          <span className="truncate">{model.name}</span>
                        </span>
                        {isSelected && (
                          <Check className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
          <Link
            href="/dashboard/settings"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
          >
            <KeyRound className="size-3.5" aria-hidden="true" />
            Manage API keys in Settings
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
