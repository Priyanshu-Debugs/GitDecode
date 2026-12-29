"use client";

import { useState, useEffect, useCallback } from "react";
import { getUserSubscription } from "@/app/lib/api";
import { getSupabase } from "@/app/lib/supabase";

export interface SubscriptionInfo {
  plan: "free" | "pro";
  is_pro: boolean;
  limits: {
    daily_msg_limit: number;
    monthly_msg_limit: number;
    repo_limit: number;
    monthly_report_limit: number;
  };
  started_at: string | null;
  expires_at: string | null;
}

const DEFAULT_FREE_LIMITS = {
  daily_msg_limit: 3,
  monthly_msg_limit: 15,
  repo_limit: 2,
  monthly_report_limit: 2,
};

const SUBSC_CACHE_KEY = "gitdecode_cached_subscription";

export function useSubscription() {
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(() => {
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem(SUBSC_CACHE_KEY);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {
          // invalid cache JSON
        }
      }
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => !subscription);

  const fallbackToFree = useCallback(() => {
    setSubscription((prev) =>
      prev ?? {
        plan: "free",
        is_pro: false,
        limits: DEFAULT_FREE_LIMITS,
        started_at: null,
        expires_at: null,
      }
    );
  }, []);

  const refreshSubscription = useCallback(async () => {
    try {
      const supabase = getSupabase();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        if (typeof window !== "undefined") {
          localStorage.removeItem(SUBSC_CACHE_KEY);
        }
        setSubscription({
          plan: "free",
          is_pro: false,
          limits: DEFAULT_FREE_LIMITS,
          started_at: null,
          expires_at: null,
        });
        return;
      }

      const info = await getUserSubscription();
      setSubscription(info);
      if (typeof window !== "undefined") {
        localStorage.setItem(SUBSC_CACHE_KEY, JSON.stringify(info));
      }
    } catch (err) {
      console.warn(
        "Subscription lookup unavailable, falling back to default free plan:",
        err instanceof Error ? err.message : err
      );
      fallbackToFree();
    } finally {
      setLoading(false);
    }
  }, [fallbackToFree]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!active) return;
      await refreshSubscription();
    };
    void load();
    return () => {
      active = false;
    };
  }, [refreshSubscription]);

  return {
    subscription,
    loading,
    isPro: subscription?.is_pro ?? false,
    refreshSubscription,
  };
}
