import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { SupabaseSetupState } from "@/components/ui/SupabaseSetupState";
import { loadOfficialLogoSvg } from "@/lib/brand-svg";
import { getAuthenticatedSession } from "@/lib/supabase/server";

interface AuthenticatedShellProps {
  children: React.ReactNode;
}

export async function AuthenticatedShell({ children }: AuthenticatedShellProps) {
  const { supabase, user, configured } = await getAuthenticatedSession();
  const logoSvgMarkup = loadOfficialLogoSvg();

  if (!configured || !supabase) {
    return (
      <AppShell userEmail={null} supabaseConfigured={false}>
        <div className="py-6">
          <SupabaseSetupState />
        </div>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell userEmail={null} supabaseConfigured={true}>
        <RaisedPanel padding="lg" className="mx-auto max-w-md text-center">
          <h1 className="text-base font-semibold text-[var(--text-primary)]">
            Sign in to PRISMIX Cloud Recall
          </h1>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Access your private scenes, presets, FX library, NAM models, and paired devices.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/login"
              className="inline-flex h-8 items-center rounded-md bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="neu-control inline-flex h-8 items-center rounded-md px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            >
              Create account
            </Link>
            <Link
              href="/welcome?tour=1"
              className="inline-flex h-8 items-center px-3 text-xs text-[var(--accent-primary)] hover:underline"
            >
              Setup tour
            </Link>
          </div>
        </RaisedPanel>
      </AppShell>
    );
  }

  const [{ data: profile }, { data: usage }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, storage_quota_bytes")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("storage_usage")
      .select("total_bytes")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  return (
    <AppShell
      userEmail={user.email ?? null}
      displayName={profile?.display_name ?? null}
      supabaseConfigured={true}
      storageUsedBytes={usage?.total_bytes ?? 0}
      storageQuotaBytes={profile?.storage_quota_bytes ?? 1073741824}
      logoSvgMarkup={logoSvgMarkup}
    >
      {children}
    </AppShell>
  );
}
