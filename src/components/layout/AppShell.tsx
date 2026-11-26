"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FolderOpen,
  HardDrive,
  Home,
  Layers,
  LogOut,
  Menu,
  Radio,
  Search,
  Settings,
  Sliders,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { CloudStatusIndicator } from "@/components/layout/CloudStatusIndicator";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { ConfirmDialog } from "@/components/ui/Primitives";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { CinematicIntroCurtain } from "@/components/oobe/LogoIntro";
import { formatBytes } from "@/lib/format";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const MAIN_NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "My Library", href: "/library", icon: FolderOpen },
  { label: "Scenes", href: "/scenes", icon: Layers },
  { label: "Presets", href: "/presets", icon: Sliders },
  { label: "FX Library", href: "/fx", icon: Activity },
  { label: "NAM Library", href: "/nam", icon: Cpu },
  { label: "Devices", href: "/devices", icon: Radio },
  { label: "Shared", href: "/shared", icon: Users },
  { label: "Trash", href: "/trash", icon: Trash2 },
  { label: "Account Settings", href: "/settings", icon: Settings },
];

interface AppShellProps {
  userEmail: string | null;
  displayName?: string | null;
  supabaseConfigured: boolean;
  storageUsedBytes?: number;
  storageQuotaBytes?: number;
  isLoadingShell?: boolean;
  logoSvgMarkup?: string | null;
  children: React.ReactNode;
}

export function AppShell({
  userEmail,
  displayName,
  supabaseConfigured,
  storageUsedBytes = 0,
  storageQuotaBytes = 1073741824,
  isLoadingShell = false,
  logoSvgMarkup = null,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileClosing, setMobileClosing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const openMobileDrawer = () => {
    setMobileClosing(false);
    setMobileOpen(true);
  };

  const closeMobileDrawer = () => {
    if (!mobileOpen || mobileClosing) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      setMobileOpen(false);
      return;
    }
    setMobileClosing(true);
    window.setTimeout(() => {
      setMobileOpen(false);
      setMobileClosing(false);
    }, 190);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/library?q=${encodeURIComponent(q)}` : "/library");
  };

  const handleSignOut = async () => {
    setConfirmSignOutOpen(false);
    setSigningOut(true);

    const minMaskDelay = new Promise((resolve) => window.setTimeout(resolve, 900));
    const supabase = getSupabaseBrowserClient();
    await Promise.all([
      supabase ? supabase.auth.signOut() : Promise.resolve(),
      minMaskDelay,
    ]);

    router.push("/login");
    router.refresh();
  };

  const usedPct = Math.min(
    100,
    Math.round((storageUsedBytes / Math.max(1, storageQuotaBytes)) * 100),
  );

  const renderNavLinks = (isCollapsed: boolean, stagger = false) => (
    <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-2 py-2.5">
      {MAIN_NAV_ITEMS.map((item, idx) => {
        const Icon = item.icon;
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => closeMobileDrawer()}
            title={isCollapsed ? item.label : undefined}
            style={stagger ? { animationDelay: `${45 + idx * 24}ms` } : undefined}
            className={`flex items-center rounded-md py-2 text-[13px] font-medium transition-colors ${
              stagger ? "mobile-nav-item-enter" : ""
            } ${
              isCollapsed ? "justify-center px-2" : "gap-2.5 px-2.5"
            } ${
              active
                ? "neu-inset border-[var(--accent-primary)]/40 text-[var(--accent-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!isCollapsed ? <span className="truncate">{item.label}</span> : null}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh w-full overflow-x-clip bg-[var(--background)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-[var(--border-subtle)] lg:bg-[var(--surface-1)] transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? "lg:w-[72px]" : "lg:w-[244px]"
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-[var(--border-subtle)] ${
            collapsed ? "justify-center px-2" : "justify-between gap-2 px-3"
          }`}
        >
          <Link
            href="/"
            className={`flex shrink-0 items-center ${
              collapsed ? "justify-center" : "min-w-0"
            }`}
          >
            <BrandMark size="md" compact={collapsed} />
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="neu-control shrink-0 rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex justify-center border-b border-[var(--border-subtle)] py-1.5">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="neu-control rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {renderNavLinks(collapsed)}

        {!collapsed ? (
          <div className="border-t border-[var(--border-subtle)] px-3.5 py-3">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <HardDrive className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Storage
              </span>
              <span className="tabular-nums text-[var(--text-primary)]">{usedPct}%</span>
            </div>
            <div className="neu-inset mt-2 h-2 w-full overflow-hidden rounded-full p-0.5">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300"
                style={{ width: `${usedPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] tabular-nums text-[var(--text-muted)]">
              {formatBytes(storageUsedBytes)} of {formatBytes(storageQuotaBytes)}
            </p>
          </div>
        ) : null}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className={`fixed inset-0 bg-black/60 backdrop-blur-md ${
              mobileClosing ? "mobile-backdrop-exit" : "modal-backdrop-enter"
            }`}
            onClick={closeMobileDrawer}
          />
          <aside
            className={`neu-raised relative z-50 flex max-h-dvh w-68 max-w-[85vw] flex-col overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--surface-1)] ${
              mobileClosing ? "mobile-drawer-exit" : "mobile-drawer-enter"
            }`}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3">
              <BrandMark size="md" />
              <button
                type="button"
                onClick={closeMobileDrawer}
                aria-label="Close navigation menu"
                className="neu-control rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false, true)}
            <div className="border-t border-[var(--border-subtle)] px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <HardDrive className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Storage
                </span>
                <span className="tabular-nums text-[var(--text-primary)]">{usedPct}%</span>
              </div>
              <div className="neu-inset mt-2 h-2 w-full overflow-hidden rounded-full p-0.5">
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300"
                  style={{ width: `${usedPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                {formatBytes(storageUsedBytes)} of {formatBytes(storageQuotaBytes)}
              </p>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 sm:gap-3 sm:px-4 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={openMobileDrawer}
              aria-label="Open navigation menu"
              className="neu-control shrink-0 rounded p-1.5 text-[var(--text-secondary)] transition-transform active:scale-95 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative min-w-0 w-full max-w-md">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search library..."
                aria-label="Search library"
                className="neu-inset h-8.5 w-full rounded-md pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none sm:pr-3"
              />
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <CloudStatusIndicator supabaseConfigured={supabaseConfigured} />
            <ThemeToggle compact />

            {isLoadingShell ? null : userEmail ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/settings"
                  className="hidden max-w-[180px] truncate text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:block"
                >
                  {displayName || userEmail}
                </Link>
                <NeumorphicButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmSignOutOpen(true)}
                  disabled={signingOut}
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </NeumorphicButton>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex h-8 items-center rounded-md bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)]"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 md:p-6">
          <div key={pathname} className="page-section-enter">
            {children}
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmSignOutOpen}
        title="Sign out"
        message="Are you sure you want to sign out of your PRISMIX Cloud Recall account?"
        confirmLabel="Sign out"
        onConfirm={() => void handleSignOut()}
        onCancel={() => setConfirmSignOutOpen(false)}
      />

      {signingOut ? (
        <CinematicIntroCurtain logoSvgMarkup={logoSvgMarkup} phase="playing" />
      ) : null}
    </div>
  );
}
