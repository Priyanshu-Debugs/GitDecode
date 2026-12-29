"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabase } from "@/app/lib/supabase";
import { BrandMark } from "@/app/components/BrandMark";

export default function AuthCallbackClientPage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const handleCallback = async () => {
      try {
        const supabase = getSupabase();
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (!active) return;

        if (error) {
          router.replace(`/auth/sign-in?error=${encodeURIComponent(error.message)}`);
          return;
        }

        if (session) {
          router.replace("/dashboard");
        } else {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user && active) {
            router.replace("/dashboard");
          } else {
            const timeout = window.setTimeout(async () => {
              if (!active) return;
              const {
                data: { session: retrySession },
              } = await supabase.auth.getSession();
              if (retrySession) {
                router.replace("/dashboard");
              } else {
                router.replace(
                  "/auth/sign-in?error=Session%20could%20not%20be%20established"
                );
              }
            }, 1500);
            return () => window.clearTimeout(timeout);
          }
        }
      } catch {
        if (active) {
          router.replace(
            `/auth/sign-in?error=${encodeURIComponent("Authentication failed")}`
          );
        }
      }
    };

    handleCallback();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[var(--bg-canvas)] px-4 text-center">
      <BrandMark size={30} />
      <div className="inline-flex items-center gap-2 text-[13.5px] text-[var(--text-secondary)]">
        <Loader2 className="size-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
        Completing sign-in…
      </div>
    </div>
  );
}
