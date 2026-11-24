import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { SharedWorkspace } from "@/components/shared/SharedWorkspace";

export default function SharedPage() {
  return (
    <AuthenticatedShell>
      <SharedWorkspace />
    </AuthenticatedShell>
  );
}
