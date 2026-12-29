"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, LogOut, Settings, User as UserIcon, LayoutDashboard, ChevronDown } from "lucide-react";
import { useAuth } from "@/app/lib/useAuth";
import { useSubscription } from "@/app/lib/useSubscription";
import { getSupabase } from "@/app/lib/supabase";
import { BrandMark } from "./BrandMark";
import { CornerBrackets } from "./blueprint/BlueprintPrimitives";
import { RotatingWireframe } from "./blueprint/RotatingWireframe";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const PRODUCT_ITEMS = [
  {
    id: "graph",
    title: "Knowledge graph",
    desc: "Deterministic AST nodes and call edges stored in PostgreSQL JSONB.",
    href: "/#features",
    variant: "cloud" as const,
  },
  {
    id: "chat",
    title: "Cited code Q&A",
    desc: "2-hop BFS traversal with exact file path and line citations.",
    href: "/#preview",
    variant: "sphere" as const,
  },
  {
    id: "blast",
    title: "Blast radius scan",
    desc: "Trace every direct and transitive dependent before editing.",
    href: "/#feat",
    variant: "wave" as const,
  },
  {
    id: "reports",
    title: "Architecture audits",
    desc: "Auto-compiled multi-section reports and Mermaid diagrams.",
    href: "/how-it-works",
    variant: "cube" as const,
  },
];

const NAV_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/languages", label: "Languages" },
  { href: "/security", label: "Security" },
  { href: "/pricing", label: "Pricing" },
  { href: "/developers", label: "Team" },
  { href: "/feedback", label: "Feedback" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [hiddenOverPreview, setHiddenOverPreview] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [activeMegaId, setActiveMegaId] = useState(PRODUCT_ITEMS[0].id);
  const megaRef = useRef<HTMLDivElement>(null);

  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth(false);
  const { isPro } = useSubscription();

  useEffect(() => {
    let rafId = 0;
    const syncScroll = () => {
      rafId = 0;
      setScrolled(window.scrollY > 18);

      if (pathname === "/") {
        const preview = document.getElementById("preview");
        if (preview) {
          const rect = preview.getBoundingClientRect();
          setHiddenOverPreview(rect.top <= 72 && rect.bottom >= 160);
          return;
        }
      }
      setHiddenOverPreview(false);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncScroll);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMegaOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const displayName =
    user?.user_metadata?.preferred_username ||
    user?.user_metadata?.user_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Developer";

  const initials = displayName.slice(0, 2).toUpperCase();
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;
  const activeMega = PRODUCT_ITEMS.find((p) => p.id === activeMegaId) || PRODUCT_ITEMS[0];

  const handleSignOut = async () => {
    try {
      const supabase = getSupabase();
      await supabase.auth.signOut();
      router.push("/");
    } catch {
      router.push("/");
    }
  };

  return (
    <header
      aria-hidden={hiddenOverPreview || undefined}
      className={cn(
        "fixed top-0 right-0 left-0 z-[var(--z-topbar)] h-[var(--navbar-height)] w-full transition-[transform,opacity,background-color,backdrop-filter,border-color] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
        hiddenOverPreview
          ? "pointer-events-none -translate-y-full opacity-0"
          : "translate-y-0 opacity-100",
        scrolled
          ? "border-b border-dashed border-[rgba(6,35,20,0.16)] bg-white/72 backdrop-blur-[24px]"
          : pathname === "/"
            ? "border-b border-transparent bg-transparent"
            : "border-b border-dashed border-[rgba(6,35,20,0.12)] bg-white/88 backdrop-blur-md"
      )}
    >
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-8">
        {/* Left: Brand */}
        <Link
          href="/"
          className="rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#118D4F]"
        >
          <BrandMark size={26} />
        </Link>

        {/* Center: Individual dashed-border nav boxes + Mega-menu */}
        <nav aria-label="Main navigation" className="relative hidden items-center gap-1.5 md:flex">
          <div
            ref={megaRef}
            onMouseEnter={() => setMegaOpen(true)}
            onMouseLeave={() => setMegaOpen(false)}
          >
            <button
              type="button"
              aria-expanded={megaOpen}
              data-active={megaOpen ? "true" : "false"}
              onClick={() => setMegaOpen((o) => !o)}
              className="gf-nav-box inline-flex h-8 items-center gap-1 rounded-none bg-white/60 px-3 text-[14.5px] font-normal tracking-[-0.01em] whitespace-nowrap text-[#062314]/88"
            >
              Product
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-150",
                  megaOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {/* Sharp Dashed Mega-Menu Panel */}
            {megaOpen && !hiddenOverPreview && (
              <div className="absolute top-full left-1/2 z-50 -translate-x-1/2 pt-2">
                <div className="grid w-[min(700px,90vw)] grid-cols-[1.2fr_1fr] gap-2 border border-dashed border-[rgba(6,35,20,0.22)] bg-white p-1.5">
                  <div className="flex flex-col gap-0.5">
                    {PRODUCT_ITEMS.map((item) => {
                      const active = item.id === activeMegaId;
                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          onMouseEnter={() => setActiveMegaId(item.id)}
                          onClick={() => setMegaOpen(false)}
                          className={cn(
                            "relative block px-4 py-3 transition-colors duration-[180ms]",
                            active ? "bg-[rgba(17,141,79,0.10)]" : "hover:bg-[rgba(6,35,20,0.03)]"
                          )}
                        >
                          {active && (
                            <CornerBrackets color="#118D4F" size={12} stroke={1.5} />
                          )}
                          <span
                            className={cn(
                              "inline-block rounded-[2px] text-[18px] leading-[1.25] font-normal tracking-[-0.02em] transition-colors duration-[180ms]",
                              active
                                ? "mx-[-6px] bg-[#118D4F] px-[6px] text-white"
                                : "text-[#062314]"
                            )}
                          >
                            {item.title}
                          </span>
                          <p className="mt-1 text-[12.5px] leading-[1.45] text-[rgba(6,35,20,0.62)]">
                            {item.desc}
                          </p>
                        </Link>
                      );
                    })}
                  </div>

                  <div className="flex flex-col items-center justify-center border border-dashed border-[rgba(6,35,20,0.14)] bg-[#F7FAF8] p-6">
                    <RotatingWireframe variant={activeMega.variant} size={188} speed={0.55} />
                    <span className="mt-3 font-mono text-[11px] text-[#118D4F]">
                      [ {activeMega.title.toLowerCase()} ]
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                data-active={active ? "true" : "false"}
                className={cn(
                  "gf-nav-box inline-flex h-8 items-center rounded-none bg-white/60 px-3 text-[14.5px] tracking-[-0.01em] whitespace-nowrap text-[#062314]/88",
                  active ? "font-medium" : "font-normal"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Actions */}
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-dashed border-[rgba(6,35,20,0.24)] bg-white/75 px-3 text-[13.5px] font-medium text-[#062314] transition-colors hover:bg-white"
              >
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                Dashboard
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      className="inline-flex h-8 items-center gap-2 rounded-[2px] border border-dashed border-[rgba(6,35,20,0.24)] bg-white/80 py-1 pr-2.5 pl-1 text-[13px] font-medium text-[#062314] transition-colors hover:bg-white"
                      aria-label="Account menu"
                    />
                  }
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      width={22}
                      height={22}
                      className="size-5.5 rounded-[2px] object-cover"
                    />
                  ) : (
                    <span className="flex size-5.5 items-center justify-center rounded-[2px] bg-[#E8F6EE] text-[10.5px] font-semibold text-[#118D4F]">
                      {initials}
                    </span>
                  )}
                  <span className="max-w-[110px] truncate">{displayName}</span>
                  <ChevronDown className="size-3.5 text-[rgba(6,35,20,0.5)]" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 rounded-[2px]">
                  <div className="flex items-center justify-between px-2.5 py-2">
                    <span className="truncate text-[13px] font-medium text-[#062314]">
                      {displayName}
                    </span>
                    <Badge variant={isPro ? "default" : "secondary"}>
                      {isPro ? "Pro" : "Free"}
                    </Badge>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem render={<Link href="/dashboard/profile" />}>
                    <UserIcon className="size-4" aria-hidden="true" />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
                    <Settings className="size-4" aria-hidden="true" />
                    Settings &amp; API keys
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut}>
                    <LogOut className="size-4" aria-hidden="true" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                className="inline-flex h-8 items-center rounded-[2px] bg-[rgba(6,35,20,0.06)] px-3.5 text-[14px] font-medium tracking-[-0.01em] text-[#062314] transition-colors hover:bg-[rgba(6,35,20,0.12)]"
              >
                Log in
              </Link>
              <Link
                href="/auth/sign-in"
                className="inline-flex h-8 items-center rounded-[2px] bg-[#062314] px-3.5 text-[14px] font-medium tracking-[-0.01em] text-white transition-colors hover:bg-[#118D4F]"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href={user ? "/dashboard" : "/auth/sign-in"}
            className="inline-flex h-8 items-center rounded-[2px] bg-[#062314] px-3 text-[13px] font-medium text-white"
          >
            {user ? "Dashboard" : "Get started"}
          </Link>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  className="inline-flex size-8 items-center justify-center rounded-[2px] border border-dashed border-[rgba(6,35,20,0.24)] bg-white/80 text-[#062314]"
                />
              }
            >
              <Menu className="size-4.5" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="right" className="rounded-none border-l border-dashed border-[rgba(6,35,20,0.20)]">
              <SheetHeader>
                <SheetTitle>
                  <BrandMark size={24} />
                </SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="flex flex-1 flex-col gap-1.5 p-4">
                {NAV_LINKS.map((link) => {
                  const active = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex h-10 items-center border border-dashed px-3 text-[14.5px]",
                        active
                          ? "border-[#118D4F] bg-[rgba(17,141,79,0.08)] font-medium text-[#062314]"
                          : "border-[rgba(6,35,20,0.16)] text-[rgba(6,35,20,0.75)] hover:bg-[rgba(6,35,20,0.04)]"
                      )}
                    >
                      {link.label}
                    </Link>
                  );
                })}
                <div className="mt-4 flex flex-col gap-2 border-t border-dashed border-[rgba(6,35,20,0.16)] pt-4">
                  <Link
                    href={user ? "/dashboard" : "/auth/sign-in"}
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-[2px] bg-[#062314] text-[14px] font-medium text-white"
                  >
                    {user ? "Open Dashboard" : "Get started free"}
                  </Link>
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void handleSignOut();
                      }}
                      className="flex h-10 items-center justify-center rounded-[2px] border border-dashed border-[rgba(6,35,20,0.24)] text-[14px] font-medium text-[#062314]"
                    >
                      Sign out
                    </button>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
