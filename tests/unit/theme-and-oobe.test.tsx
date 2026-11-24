import fs from "node:fs";
import path from "node:path";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OOBEWizard } from "@/components/oobe/OOBEWizard";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  DARK_THEME_TOKENS,
  LIGHT_THEME_TOKENS,
  OOBE_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from "@/lib/theme/tokens";

const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

vi.mock("@/lib/env", () => ({
  getPublicSupabaseConfig: () => ({
    url: "https://example.supabase.co",
    anonKey: "anon",
    appUrl: "http://localhost:3000",
  }),
  isSupabaseConfigured: () => true,
  isServiceRoleConfigured: () => false,
}));

function loadLogoMarkup(): string {
  const raw = fs.readFileSync(
    path.resolve(process.cwd(), "public/brand/logo-cloud.svg"),
    "utf8",
  );
  return raw.replace(/^<\?xml[^>]*\?>\s*/i, "").trim();
}

describe("Neumorphic Dual Theme & First-Run OOBE", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.dataset.theme = "dark";
    vi.clearAllMocks();

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("defines True Black dark tokens and PRISMIX Studio light tokens", () => {
    expect(DARK_THEME_TOKENS.background).toBe("#000000");
    expect(DARK_THEME_TOKENS.surface1).toBe("#080808");
    expect(LIGHT_THEME_TOKENS.surface1).toBe("#ECEDE7");
    expect(LIGHT_THEME_TOKENS.textPrimary).toBe("#1A1B17");
  });

  it("includes intact user-provided brand logo SVG and OOBE background assets", () => {
    const logoCloud = fs.readFileSync(
      path.resolve(process.cwd(), "public/brand/logo-cloud.svg"),
      "utf8",
    );
    expect(logoCloud).toContain('viewBox="0 0 2048 2048"');
    expect(logoCloud).toContain("CLOUD");
    expect(logoCloud).toContain("RECALL");

    const logoMark = fs.readFileSync(
      path.resolve(process.cwd(), "public/brand/logo-mark.svg"),
      "utf8",
    );
    expect(logoMark).toContain('viewBox="0 0 2048 2048"');

    const bgExists = fs.existsSync(
      path.resolve(process.cwd(), "public/brand/oobe-background.jpg"),
    );
    expect(bgExists).toBe(true);
  });

  it("switches between True Black Dark Mode and PRISMIX Light Mode persistently", () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    expect(document.documentElement.dataset.theme).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: /Light/i }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    fireEvent.click(screen.getByRole("button", { name: /Black/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("plays cinematic black intro with official inline logo and auto-transitions into Screen 1", () => {
    vi.useFakeTimers();
    const logoMarkup = loadLogoMarkup();

    render(
      <ThemeProvider>
        <OOBEWizard
          isAuthenticated={false}
          userEmail={null}
          logoSvgMarkup={logoMarkup}
        />
      </ThemeProvider>,
    );

    // True black curtain is active first with the official SVG rendered intact
    const introRegion = screen.getByRole("region", {
      name: "PRISMIX Cloud Recall Introduction",
    });
    expect(introRegion.className).toContain("bg-[#000000]");
    expect(screen.getByRole("img", { name: "PRISMIX Cloud Recall" })).toBeInTheDocument();

    // Advances to exiting phase at 1850ms, then completes transition into Screen 1 at +430ms
    act(() => {
      vi.advanceTimersByTime(1900);
    });
    expect(
      screen.getByRole("region", { name: "PRISMIX Cloud Recall Introduction" }).className,
    ).toContain("oobe-curtain-exit");

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(
      screen.getByRole("heading", { name: "PRISMIX Cloud Recall" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "PRISMIX Cloud Recall" })).toBeInTheDocument();
    expect(screen.queryByText(/Welcome to PRISMIX/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/PRISMIX Studio Ecosystem/i)).not.toBeInTheDocument();
  });

  it("skips cinematic intro immediately when prefers-reduced-motion is enabled", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    render(
      <ThemeProvider>
        <OOBEWizard
          isAuthenticated={false}
          userEmail={null}
          logoSvgMarkup={loadLogoMarkup()}
        />
      </ThemeProvider>,
    );

    expect(
      screen.queryByRole("region", { name: "PRISMIX Cloud Recall Introduction" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "PRISMIX Cloud Recall" }),
    ).toBeInTheDocument();
  });

  it("walks through OOBE stages 1-5, switches auth modes, allows Skip setup, and gates Step 6", () => {
    const logoMarkup = loadLogoMarkup();
    render(
      <ThemeProvider>
        <OOBEWizard
          isAuthenticated={false}
          userEmail={null}
          logoSvgMarkup={logoMarkup}
        />
      </ThemeProvider>,
    );

    // Dismiss intro curtain immediately via backdrop click
    fireEvent.click(
      screen.getByRole("region", { name: "PRISMIX Cloud Recall Introduction" }),
    );

    // Step 1: Welcome with official inline SVG logo + audio visual
    expect(screen.getByRole("heading", { name: "PRISMIX Cloud Recall" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "PRISMIX Cloud Recall" })).toBeInTheDocument();

    // Advance Step 1 -> Step 2 (Your Audio Library)
    fireEvent.click(screen.getByRole("button", { name: /Get started/i }));
    expect(screen.getByRole("heading", { name: "Your Audio Library" })).toBeInTheDocument();
    expect(screen.getByLabelText("PRISMIX Library Asset Rack")).toBeInTheDocument();

    // Advance Step 2 -> Step 3 (Access & Sync)
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(
      screen.getByRole("heading", { name: "Access Your Content Anywhere" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Offline-First Audio Guarantee/i)).toBeInTheDocument();
    expect(screen.getByText(/AudioCore Real-Time DSP/i)).toBeInTheDocument();

    // Advance Step 3 -> Step 4 (Your Devices — honest preview, no fake connections)
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(screen.getByRole("heading", { name: "Your Devices" })).toBeInTheDocument();
    expect(screen.getByText(/No Device Connected/i)).toBeInTheDocument();

    // Advance Step 4 -> Step 5 (Account Creation & Sign In tabs)
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(screen.getByRole("heading", { name: "Create Your Account" })).toBeInTheDocument();

    // Switch to Sign In tab and back to Create Account
    fireEvent.click(screen.getByRole("tab", { name: "Sign In" }));
    expect(
      screen.getByRole("heading", { name: "Sign In to Your Account" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Create Account" }));
    expect(screen.getByRole("heading", { name: "Create Your Account" })).toBeInTheDocument();

    // Step 6 progress button must remain disabled while unauthenticated
    const step6Btn = screen.getByRole("button", { name: /Step 6: Ready/i });
    expect(step6Btn).toBeDisabled();

    // Progress persisted so closing browser resumes at Step 5 (index 4)
    const saved = JSON.parse(window.localStorage.getItem(OOBE_STORAGE_KEY) || "{}");
    expect(saved.currentStep).toBe(4);
    expect(saved.completed).toBe(false);

    // Skip setup completes onboarding and navigates to /login
    fireEvent.click(screen.getByRole("button", { name: /Skip setup/i }));
    const afterSkip = JSON.parse(window.localStorage.getItem(OOBE_STORAGE_KEY) || "{}");
    expect(afterSkip.completed).toBe(true);
    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("shows Step 6 Completion only when backend session is verified and transitions to My Library", () => {
    vi.useFakeTimers();

    render(
      <ThemeProvider>
        <OOBEWizard
          isAuthenticated={true}
          userEmail="engineer@prismix.audio"
          verifiedParam={true}
          logoSvgMarkup={loadLogoMarkup()}
        />
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { name: "Your Account Is Ready" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Account setup verified" })).toBeInTheDocument();
    expect(screen.getByText(/Welcome, engineer@prismix\.audio/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open My Library/i }));

    const saved = JSON.parse(window.localStorage.getItem(OOBE_STORAGE_KEY) || "{}");
    expect(saved.completed).toBe(true);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(mockPush).toHaveBeenCalledWith("/library");
  });
});
