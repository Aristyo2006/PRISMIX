import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { PresetsWorkspace } from "@/components/presets/PresetsWorkspace";

export default async function PresetsPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>;
}) {
  const sp = await searchParams;
  return (
    <AuthenticatedShell>
      <PresetsWorkspace initialOpenId={sp.open} />
    </AuthenticatedShell>
  );
}
