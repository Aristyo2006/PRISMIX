import React from "react";
import { OOBEWizard } from "@/components/oobe/OOBEWizard";
import { loadOfficialLogoSvg } from "@/lib/brand-svg";
import { getAuthenticatedSession } from "@/lib/supabase/server";

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string; tour?: string }>;
}) {
  const sp = await searchParams;
  const { user } = await getAuthenticatedSession();
  const logoSvgMarkup = loadOfficialLogoSvg();

  return (
    <OOBEWizard
      isAuthenticated={Boolean(user)}
      userEmail={user?.email ?? null}
      verifiedParam={sp.verified === "1"}
      initialStepOverride={sp.tour === "1" ? 0 : undefined}
      logoSvgMarkup={logoSvgMarkup}
    />
  );
}
