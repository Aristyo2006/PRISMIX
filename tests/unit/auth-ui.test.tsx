import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ForgotPasswordPage from "@/app/forgot-password/page";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignUp = vi.fn();
const mockResetPasswordForEmail = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
  useSearchParams: () => new URLSearchParams("next=/scenes"),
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

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
      resetPasswordForEmail: mockResetPasswordForEmail,
    },
  }),
}));

describe("PRISMIX Authentication UI Redesign", () => {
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

  it("renders split Sign In layout, toggles password visibility, switches themes, and exposes no backend tech names", async () => {
    let resolveSignIn!: (v: { error: { message: string } | null }) => void;
    mockSignInWithPassword.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignIn = resolve;
        }),
    );

    const { container } = render(
      <ThemeProvider>
        <LoginPage />
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Your studio library, ready for recall/i }),
    ).toBeInTheDocument();
    expect(screen.getByAltText("PRISMIX Cloud Recall")).toHaveAttribute(
      "src",
      "/brand/logo-cloud.svg",
    );
    expect(screen.getByRole("link", { name: /Forgot password\?/i })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    expect(screen.getByRole("link", { name: /Create account/i })).toHaveAttribute(
      "href",
      "/register",
    );

    // Zero internal backend tech names in visible copy
    expect(container.textContent).not.toMatch(/Supabase|PostgreSQL|Row Level Security|\bRLS\b/i);

    // Password visibility toggle
    const passwordInput = screen.getByLabelText("Password") as HTMLInputElement;
    expect(passwordInput.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordInput.type).toBe("password");

    // Theme switching (Light / Auto / Black)
    fireEvent.click(screen.getByRole("button", { name: /Light/i }));
    expect(document.documentElement.dataset.theme).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: /Auto/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: /Black/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Loading state and invalid credentials inline error
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "engineer@prismix.audio" },
    });
    fireEvent.change(passwordInput, { target: { value: "wrongpass" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const busyBtn = await screen.findByRole("button", { name: /Signing in\.\.\./i });
    expect(busyBtn).toBeDisabled();

    resolveSignIn({ error: { message: "Invalid login credentials" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid login credentials");

    // Successful sign-in redirects to next path (/scenes)
    mockSignInWithPassword.mockResolvedValueOnce({ error: null });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/scenes");
    });
  });

  it("renders Create Account page cleanly with password visibility toggles and form validation", async () => {
    const { container } = render(
      <ThemeProvider>
        <RegisterPage />
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Create account" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Build your private PRISMIX library/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Display Name (optional)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in/i })).toHaveAttribute("href", "/login");
    expect(container.textContent).not.toMatch(/Supabase|PostgreSQL|Row Level Security|\bRLS\b/i);

    const passwordInput = screen.getByLabelText("Password (min 8 chars)") as HTMLInputElement;
    const confirmInput = screen.getByLabelText("Confirm Password") as HTMLInputElement;

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    fireEvent.click(screen.getByRole("button", { name: "Show confirm password" }));
    expect(passwordInput.type).toBe("text");
    expect(confirmInput.type).toBe("text");

    // Mismatched password validation error
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "engineer@prismix.audio" },
    });
    fireEvent.change(passwordInput, { target: { value: "StudioPass123" } });
    fireEvent.change(confirmInput, { target: { value: "DifferentPass123" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Passwords do not match.");
  });

  it("renders Forgot Password split view and sends reset recovery link", async () => {
    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null });

    render(
      <ThemeProvider>
        <ForgotPasswordPage />
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Reset password" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to sign in/i })).toHaveAttribute(
      "href",
      "/login",
    );

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "engineer@prismix.audio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    await waitFor(() => {
      expect(mockResetPasswordForEmail).toHaveBeenCalledWith("engineer@prismix.audio", {
        redirectTo: expect.stringContaining("/auth/callback?next=/reset-password"),
      });
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      /If an account exists for that email/i,
    );
  });
});
