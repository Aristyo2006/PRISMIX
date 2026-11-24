import React from "react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { LibraryBrowser } from "@/components/library/LibraryBrowser";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  return (
    <AuthenticatedShell>
      <LibraryBrowser mode="library" initialQuery={sp.q ?? ""} />
    </AuthenticatedShell>
  );
}
