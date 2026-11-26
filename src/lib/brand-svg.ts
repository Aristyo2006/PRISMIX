import fs from "node:fs";
import path from "node:path";

let cachedLogoSvg: string | null | undefined;

export function loadOfficialLogoSvg(): string | null {
  if (cachedLogoSvg !== undefined) return cachedLogoSvg;
  try {
    const svgPath = path.join(process.cwd(), "public", "brand", "logo-cloud.svg");
    const raw = fs.readFileSync(svgPath, "utf8");
    cachedLogoSvg = raw.replace(/^<\?xml[^>]*\?>\s*/i, "").trim();
  } catch {
    cachedLogoSvg = null;
  }
  return cachedLogoSvg;
}
