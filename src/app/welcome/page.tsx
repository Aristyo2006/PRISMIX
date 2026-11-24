import fs from "node:fs";
import path from "node:path";
import React from "react";
import { OOBEWizard } from "@/components/oobe/OOBEWizard";
import { getAuthenticatedSession } from "@/lib/supabase/server";

function loadOfficialLogoSvg(): string | null {
  try {
    const svgPath = path.join(process.cwd(), "public", "brand", "logo-cloud.svg");
    const raw = fs.readFileSync(svgPath, "utf8");
    return raw.replace(/^<\?xml[^>]*\?>\s*/i, "").trim();
  } catch {
    return null;
  }
}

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
