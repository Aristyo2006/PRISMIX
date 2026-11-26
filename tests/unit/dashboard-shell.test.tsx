import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/AppShell";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue({ error: null });

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({
    auth: {
      signOut: mockSignOut,
    },
  }),
}));

describe("Dashboard AppShell Branding & Cloud Status Indicator", () => {
  beforeEach(() => {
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
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders expanded logo-cloud.svg, collapses cleanly to centered logo-mark.svg, and expands back", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: "ok", supabase_configured: true }),
      }),
    );

    render(
      <ThemeProvider>
        <AppShell
          userEmail="engineer@prismix.audio"
          displayName="Studio A"
          supabaseConfigured={true}
          storageUsedBytes={1048576}
          storageQuotaBytes={1073741824}
        >
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    );

    // Expanded state shows full logo-cloud.svg and storage summary
    const expandedLogo = screen.getByAltText("PRISMIX Cloud Recall");
    expect(expandedLogo).toHaveAttribute("src", "/brand/logo-cloud.svg");
    expect(screen.getByText(/1\.0 MB of 1\.0 GB/i)).toBeInTheDocument();

    // Collapse sidebar -> switches to compact logo-mark.svg and hides storage text
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));

    const collapsedLogo = screen.getByAltText("PRISMIX Cloud Recall");
    expect(collapsedLogo).toHaveAttribute("src", "/brand/logo-mark.svg");
    expect(collapsedLogo.className).toContain("object-contain");
    expect(screen.queryByText(/1\.0 MB of 1\.0 GB/i)).not.toBeInTheDocument();

    // Expand back -> restores logo-cloud.svg
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(screen.getByAltText("PRISMIX Cloud Recall")).toHaveAttribute(
      "src",
      "/brand/logo-cloud.svg",
    );
  });

  it("replaces Cloud Ready badge with minimal real-time connection status dot (connected, error, offline)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "ok", supabase_configured: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <ThemeProvider>
        <AppShell userEmail="engineer@prismix.audio" supabaseConfigured={true}>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    );

    // No permanently visible "Cloud Ready" badge text
    expect(screen.queryByText("Cloud Ready")).not.toBeInTheDocument();

    // Transitions to connected after /api/v1/health succeeds
    const connectedBtn = await screen.findByRole("button", {
      name: "Connected to PRISMIX Cloud",
    });
    expect(connectedBtn).toHaveAttribute("data-connection-state", "connected");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Connected to PRISMIX Cloud");

    // Offline event updates indicator to offline
    act(() => {
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        value: false,
      });
      window.dispatchEvent(new Event("offline"));
    });

    const offlineBtn = screen.getByRole("button", {
      name: /Offline/i,
    });
    expect(offlineBtn).toHaveAttribute("data-connection-state", "offline");

    // Online event + failed health check updates indicator to error
    fetchMock.mockResolvedValueOnce({ ok: false });
    act(() => {
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        value: true,
      });
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => {
      const errorBtn = screen.getByRole("button", {
        name: /Cloud connection error/i,
      });
      expect(errorBtn).toHaveAttribute("data-connection-state", "error");
    });
  });

  it("shows sign-out confirmation dialog and masks sign-out redirect with the OOBE logo intro", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: "ok", supabase_configured: true }),
      }),
    );

    render(
      <ThemeProvider>
        <AppShell userEmail="engineer@prismix.audio" supabaseConfigured={true}>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    );

    // Click Sign out -> opens confirmation dialog, does NOT sign out yet
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    const dialog = screen.getByRole("dialog", { name: "Sign out" });
    expect(dialog).toBeInTheDocument();
    expect(mockSignOut).not.toHaveBeenCalled();

    // Cancel closes dialog without signing out
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Sign out" })).not.toBeInTheDocument();
    expect(mockSignOut).not.toHaveBeenCalled();

    // Confirm Sign out -> shows full-screen black logo curtain, calls signOut, redirects to /login
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    const confirmButtons = screen.getAllByRole("button", { name: "Sign out" });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    expect(
      screen.getByRole("region", { name: "PRISMIX Cloud Recall Introduction" }),
    ).toBeInTheDocument();
    expect(mockSignOut).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(950);
    });

    expect(mockPush).toHaveBeenCalledWith("/login");
    vi.useRealTimers();
  });
});
