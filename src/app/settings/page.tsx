import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { AccountSettingsClient } from "@/components/settings/AccountSettingsClient";
import { getAuthenticatedSession } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const { supabase, user } = await getAuthenticatedSession();

  let displayName = "";
  let usedBytes = 0;
  let quotaBytes = 1073741824;

  if (supabase && user) {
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
    displayName = profile?.display_name ?? "";
    quotaBytes = profile?.storage_quota_bytes ?? 1073741824;
    usedBytes = usage?.total_bytes ?? 0;
  }

  return (
    <AuthenticatedShell>
      {user ? (
        <AccountSettingsClient
          email={user.email ?? ""}
          initialDisplayName={displayName}
          storageUsedBytes={usedBytes}
          storageQuotaBytes={quotaBytes}
        />
      ) : null}
    </AuthenticatedShell>
  );
}
