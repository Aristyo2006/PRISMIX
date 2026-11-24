/**
 * Centralized Design Tokens for PRISMIX Cloud Recall.
 *
 * Dark Mode: True Black (#000000) hardware companion theme.
 * Light Mode: Extracted directly from PRISMIX Studio (AudioCore3/assets/web/index.html
 *             and AudioCore3/src/ui/theme/theme_model.cpp):
 *   - Warm Ivory / Stone surfaces derived from --text-primary (#ECEDE7), --knob-pointer (#F3F5EF),
 *     Graphite (#D6D6D0), and warm olive-stone neutrals (#E6E7E1, #DCDDD6).
 *   - Deep Olive-Graphite inks derived from --chassis (#1A1B17), --panel (#24251F),
 *     and --text-muted (#777A71).
 *   - PRISMIX Functional Accents: Cyan (#00D5E8 / #38BDF8 / #5EA8B6), Master Bronze (#C6AE73),
 *     Signal Green (#22C55E), Amber (#F59E0B), and Mute Red (#EF4444).
 */

export type ThemeMode = "dark" | "light";
export type ThemePreference = ThemeMode | "system";

export const THEME_STORAGE_KEY = "prismix_theme";
export const OOBE_STORAGE_KEY = "prismix_oobe_v1";
export const OOBE_COOKIE_NAME = "prismix_oobe_done";

export const DARK_THEME_TOKENS = {
  background: "#000000",
  surface1: "#080808",
  surface2: "#0D0D0D",
  surface3: "#121212",
  borderSubtle: "#1A1A1A",
  borderStrong: "#282828",
  textPrimary: "#F5F5F5",
  textSecondary: "#999999",
  textMuted: "#6B6B6B",
  accentPrimary: "#00D5E8",
  accentPrimaryHover: "#38BDF8",
  accentSecondary: "#5EA8B6",
  accentBronze: "#C6AE73",
} as const;

export const LIGHT_THEME_TOKENS = {
  background: "#E6E7E1",
  surface1: "#ECEDE7",
  surface2: "#F3F5EF",
  surface3: "#DCDDD6",
  borderSubtle: "#CFD1C8",
  borderStrong: "#B8BBB0",
  textPrimary: "#1A1B17",
  textSecondary: "#4A4C43",
  textMuted: "#6E7066",
  accentPrimary: "#0093A3",
  accentPrimaryHover: "#0284C7",
  accentSecondary: "#4A8C99",
  accentBronze: "#9A7D3E",
} as const;
