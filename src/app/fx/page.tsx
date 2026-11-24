import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { FxWorkspace } from "@/components/fx/FxWorkspace";

export default function FxPage() {
  return (
    <AuthenticatedShell>
      <FxWorkspace />
    </AuthenticatedShell>
  );
}
