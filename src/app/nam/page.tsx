import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { NamWorkspace } from "@/components/nam/NamWorkspace";

export default function NamPage() {
  return (
    <AuthenticatedShell>
      <NamWorkspace />
    </AuthenticatedShell>
  );
}
