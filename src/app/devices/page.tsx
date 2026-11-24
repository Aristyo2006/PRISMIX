import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { DevicesWorkspace } from "@/components/devices/DevicesWorkspace";

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const sp = await searchParams;
  return (
    <AuthenticatedShell>
      <DevicesWorkspace initialCode={sp.code ?? ""} />
    </AuthenticatedShell>
  );
}
