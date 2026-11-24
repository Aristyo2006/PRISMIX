"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { StatusBanner } from "@/components/ui/Primitives";
import { SupabaseSetupState } from "@/components/ui/SupabaseSetupState";
import { getPublicSupabaseConfig } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface AuthFormProps {
  mode: "login" | "register";
  onModeChange?: (next: "login" | "register") => void;
  redirectAfterAuth?: string;
  emailVerificationRedirect?: string;
  onRegisteredSession?: () => void;
  onNeedsVerification?: (email: string) => void;
  initialError?: string | null;
  initialInfo?: string | null;
  compactHeader?: boolean;
}

export function AuthForm({
  mode,
  onModeChange,
  redirectAfterAuth = "/library",
  emailVerificationRedirect = "/auth/callback?next=/library",
  onRegisteredSession,
  onNeedsVerification,
  initialError = null,
  initialInfo = null,
  compactHeader = false,
}: AuthFormProps) {
  const router = useRouter();
  const cfg = getPublicSupabaseConfig();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [success, setSuccess] = useState<string | null>(initialInfo);

  if (!cfg) {
    return <SupabaseSetupState />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication service is currently unavailable.");
      return;
    }

    if (mode === "login") {
      setLoading(true);
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setLoading(false);

      if (signInErr) {
        setError(signInErr.message);
        return;
      }

      if (onRegisteredSession) {
        onRegisteredSession();
        return;
      }

      const safeNext =
        redirectAfterAuth.startsWith("/") && !redirectAfterAuth.startsWith("//")
          ? redirectAfterAuth
          : "/library";
      router.push(safeNext);
      router.refresh();
      return;
    }

    // Registration validation
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the PRISMIX Cloud Recall terms and privacy notice.");
      return;
    }

    setLoading(true);
    const origin = typeof window !== "undefined" ? window.location.origin : cfg.appUrl;
    const redirectTarget = emailVerificationRedirect.startsWith("http")
      ? emailVerificationRedirect
      : `${origin}${emailVerificationRedirect}`;

    const { data, error: signUpErr } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: redirectTarget,
        data: {
          display_name: displayName.trim() || email.split("@")[0],
        },
      },
    });
    setLoading(false);

    if (signUpErr) {
      setError(signUpErr.message);
      return;
    }

    if (data.session) {
      if (onRegisteredSession) {
        onRegisteredSession();
      } else {
        router.push(redirectAfterAuth);
        router.refresh();
      }
      return;
    }

    const msg =
      "Account created. Check your inbox and open the verification link to activate your account.";
    setSuccess(msg);
    if (onNeedsVerification) {
      onNeedsVerification(email.trim());
    }
  };

  const inputClass = compactHeader
    ? "h-9 px-3 text-xs sm:text-sm"
    : "h-11 px-3.5 text-sm sm:text-[15px]";
  const passwordInputClass = compactHeader
    ? "h-9 pr-10 pl-3 text-xs sm:text-sm"
    : "h-11 pr-11 pl-3.5 text-sm sm:text-[15px]";
  const labelClass = compactHeader
    ? "block text-xs font-medium text-[var(--text-primary)]"
    : "block text-[13px] font-medium text-[var(--text-primary)]";

  return (
    <div className={compactHeader ? "space-y-3.5" : "space-y-5"}>
      {!compactHeader ? (
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[34px]">
            {mode === "login" ? "Sign in" : "Create account"}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-[15px]">
            {mode === "login"
              ? "Sign in with your PRISMIX Cloud Recall credentials."
              : "Set up your private PRISMIX Cloud Recall library and device access."}
          </p>
        </div>
      ) : null}

      {onModeChange ? (
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="neu-inset relative grid grid-cols-2 rounded-lg p-1"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-[var(--surface-1)] shadow-[var(--neu-control)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              mode === "login" ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => {
              setError(null);
              setSuccess(null);
              onModeChange("register");
            }}
            className={`relative z-10 h-9 rounded-md text-xs font-semibold transition-colors duration-200 ${
              mode === "register"
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setError(null);
              setSuccess(null);
              onModeChange("login");
            }}
            className={`relative z-10 h-9 rounded-md text-xs font-semibold transition-colors duration-200 ${
              mode === "login"
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Sign In
          </button>
        </div>
      ) : null}

      {error ? <StatusBanner kind="error" message={error} /> : null}
      {success ? <StatusBanner kind="success" message={success} /> : null}

      <form
        key={mode}
        onSubmit={handleSubmit}
        className={`oobe-auth-morph ${compactHeader ? "space-y-2.5" : "space-y-4"}`}
      >
        {mode === "register" ? (
          <NeumorphicInput
            id="auth-display-name"
            label="Display Name (optional)"
            type="text"
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Studio or Engineer Name"
            className={inputClass}
          />
        ) : null}

        <NeumorphicInput
          id="auth-email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="engineer@studio.com"
          className={inputClass}
        />

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="auth-password" className={labelClass}>
              {mode === "register" ? "Password (min 8 chars)" : "Password"}
            </label>
            {mode === "login" ? (
              <Link
                href="/forgot-password"
                className={`${compactHeader ? "text-xs" : "text-[13px]"} font-medium text-[var(--accent-primary)] hover:underline`}
              >
                Forgot password?
              </Link>
            ) : null}
          </div>
          <div className="relative">
            <NeumorphicInput
              id="auth-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={mode === "register" ? 8 : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={passwordInputClass}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mode === "register" ? (
          <>
            <div className="space-y-1">
              <label htmlFor="auth-confirm-password" className={labelClass}>
                Confirm Password
              </label>
              <div className="relative">
                <NeumorphicInput
                  id="auth-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={passwordInputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                  }
                  aria-pressed={showConfirmPassword}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <label
              className={`flex items-start gap-2 pt-0.5 ${
                compactHeader ? "text-xs leading-snug" : "text-[13px] leading-relaxed"
              } text-[var(--text-secondary)]`}
            >
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
              />
              <span>
                I understand my scenes, presets, and audio assets are stored privately under my
                account and require my explicit approval to share or pair devices.
              </span>
            </label>
          </>
        ) : null}

        <NeumorphicButton
          type="submit"
          variant="primary"
          disabled={loading}
          aria-busy={loading}
          className={`w-full font-semibold ${
            compactHeader ? "h-9.5 text-sm" : "h-11 text-sm sm:text-[15px]"
          }`}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          <span>
            {loading
              ? mode === "login"
                ? "Signing in..."
                : "Creating account..."
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </span>
        </NeumorphicButton>
      </form>

      <div
        className={`border-t border-[var(--border-subtle)] text-center text-[var(--text-secondary)] ${
          compactHeader ? "pt-3 text-xs" : "pt-4 text-sm"
        }`}
      >
        {mode === "login" ? (
          <>
            New to PRISMIX Cloud Recall?{" "}
            {onModeChange ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccess(null);
                  onModeChange("register");
                }}
                className="font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Create account
              </button>
            ) : (
              <Link
                href="/register"
                className="font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Create account
              </Link>
            )}
          </>
        ) : (
          <>
            Already have an account?{" "}
            {onModeChange ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccess(null);
                  onModeChange("login");
                }}
                className="font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Sign in instead
              </button>
            ) : (
              <Link
                href="/login"
                className="font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Sign in
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}
