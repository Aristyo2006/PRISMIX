"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { StatusBanner } from "@/components/ui/Primitives";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication service is currently unavailable.");
      return;
    }

    setLoading(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    setSuccess("Password updated. Redirecting to workspace...");
    setTimeout(() => {
      router.push("/");
      router.refresh();
    }, 1000);
  };

  return (
    <AuthSplitLayout variant="reset">
      <div className="space-y-5">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[34px]">
            Choose new password
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-[15px]">
            Enter a new password for your PRISMIX Cloud Recall account.
          </p>
        </div>

        {error ? <StatusBanner kind="error" message={error} /> : null}
        {success ? <StatusBanner kind="success" message={success} /> : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-[13px] font-medium text-[var(--text-primary)]"
            >
              New Password
            </label>
            <div className="relative">
              <NeumorphicInput
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 pr-11 pl-3.5 text-sm sm:text-[15px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide new password" : "Show new password"}
                aria-pressed={showPassword}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirm_password"
              className="block text-[13px] font-medium text-[var(--text-primary)]"
            >
              Confirm New Password
            </label>
            <div className="relative">
              <NeumorphicInput
                id="confirm_password"
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-11 pr-11 pl-3.5 text-sm sm:text-[15px]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                }
                aria-pressed={showConfirmPassword}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <NeumorphicButton
            type="submit"
            variant="primary"
            disabled={loading}
            aria-busy={loading}
            className="h-11 w-full text-sm font-semibold sm:text-[15px]"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            <span>{loading ? "Updating password..." : "Update password"}</span>
          </NeumorphicButton>
        </form>
      </div>
    </AuthSplitLayout>
  );
}
