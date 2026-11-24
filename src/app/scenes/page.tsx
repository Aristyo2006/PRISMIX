import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { ScenesWorkspace } from "@/components/scenes/ScenesWorkspace";

export default async function ScenesPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>;
}) {
  const sp = await searchParams;
  return (
    <AuthenticatedShell>
      <ScenesWorkspace initialOpenId={sp.open} />
    </AuthenticatedShell>
  );
}
