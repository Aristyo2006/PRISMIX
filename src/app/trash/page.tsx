import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { LibraryBrowser } from "@/components/library/LibraryBrowser";

export default function TrashPage() {
  return (
    <AuthenticatedShell>
      <LibraryBrowser mode="trash" />
    </AuthenticatedShell>
  );
}
