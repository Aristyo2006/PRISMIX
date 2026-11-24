"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { StatusBanner } from "@/components/ui/Primitives";
import { SupabaseSetupState } from "@/components/ui/SupabaseSetupState";
import { getPublicSupabaseConfig } from "@/lib/env";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const cfg = getPublicSupabaseConfig();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!cfg) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] p-6">
        <SupabaseSetupState />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication service is currently unavailable.");
      setLoading(false);
      return;
    }

    const origin =
      typeof window !== "undefined" ? window.location.origin : cfg.appUrl;

    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });

    setLoading(false);

    if (resetErr) {
      setError(resetErr.message);
      return;
    }

    setSuccess("If an account exists for that email, a password reset link has been sent.");
  };

  return (
    <AuthSplitLayout variant="forgot">
      <div className="space-y-5">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[34px]">
            Reset password
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-[15px]">
            Enter your email address to receive a recovery link.
          </p>
        </div>

        {error ? <StatusBanner kind="error" message={error} /> : null}
        {success ? <StatusBanner kind="success" message={success} /> : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <NeumorphicInput
            id="email"
            label="Email"
            type="email"
            required
            autoComplete="email"
            placeholder="engineer@studio.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 px-3.5 text-sm sm:text-[15px]"
          />

          <NeumorphicButton
            type="submit"
            variant="primary"
            disabled={loading}
            aria-busy={loading}
            className="h-11 w-full text-sm font-semibold sm:text-[15px]"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            <span>{loading ? "Sending link..." : "Send reset link"}</span>
          </NeumorphicButton>
        </form>

        <p className="border-t border-[var(--border-subtle)] pt-4 text-center text-sm text-[var(--text-secondary)]">
          <Link href="/login" className="font-semibold text-[var(--accent-primary)] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
