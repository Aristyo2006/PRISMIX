"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass, KeyRound, Palette, Save, Trash2, User } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { ConfirmDialog, StatusBanner, formatBytes } from "@/components/ui/Primitives";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface AccountSettingsClientProps {
  email: string;
  initialDisplayName: string;
  storageUsedBytes: number;
  storageQuotaBytes: number;
}

export function AccountSettingsClient({
  email,
  initialDisplayName,
  storageUsedBytes,
  storageQuotaBytes,
}: AccountSettingsClientProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [confirmEmailInput, setConfirmEmailInput] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: displayName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile.");
      setStatusMsg("Profile updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    setError(null);
    setStatusMsg(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    if (resetErr) {
      setError(resetErr.message);
      return;
    }
    setStatusMsg("Password reset email sent.");
  };

  const handleDeleteAccount = async () => {
    setError(null);
    setDeleting(true);
    try {
      const res = await fetch("/api/v1/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm_email: confirmEmailInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Account deletion failed.");
      router.push("/login?message=" + encodeURIComponent("Your account has been deleted."));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Account deletion failed.");
      setDeleteConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-3">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Account Settings</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Manage your profile, theme appearance, onboarding tour, password security, and storage quota.
        </p>
      </div>

      {error ? <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} /> : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      <RaisedPanel padding="md">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Palette className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          Appearance &amp; Theme
        </h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-primary)]">
              Interface Theme
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Choose True Black Dark Mode, PRISMIX Studio Light Mode, or follow your OS preference.
            </p>
          </div>
          <ThemeToggle />
        </div>

        <InsetPanel padding="sm" className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Compass className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>First-run onboarding walkthrough</span>
          </div>
          <Link
            href="/welcome?tour=1"
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            Replay Setup Tour
          </Link>
        </InsetPanel>
      </RaisedPanel>

      <RaisedPanel padding="md">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <User className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          Profile
        </h2>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
          <NeumorphicInput label="Email Address" type="email" disabled value={email} />

          <NeumorphicInput
            id="display_name"
            label="Display Name"
            type="text"
            required
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[var(--text-secondary)]">
              Quota used:{" "}
              <strong className="font-mono text-[var(--text-primary)]">
                {formatBytes(storageUsedBytes)}
              </strong>{" "}
              / {formatBytes(storageQuotaBytes)}
            </span>

            <NeumorphicButton type="submit" variant="primary" disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Profile"}
            </NeumorphicButton>
          </div>
        </form>
      </RaisedPanel>

      <RaisedPanel padding="md">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <KeyRound className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          Security &amp; Session
        </h2>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          Your account credentials are encrypted and your session stays active securely across
          visits.
        </p>
        <div className="mt-3">
          <NeumorphicButton variant="secondary" onClick={() => void handleSendPasswordReset()}>
            Send Password Reset Email
          </NeumorphicButton>
        </div>
      </RaisedPanel>

      <RaisedPanel padding="md" className="border-[var(--status-red)]/40">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--status-red)]">
          <Trash2 className="h-3.5 w-3.5" />
          Delete Account
        </h2>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          Permanently deletes your account, all private folders, scenes, presets, FX/NAM storage
          assets, and revokes all paired devices. This action cannot be undone.
        </p>
        <div className="mt-3 space-y-2.5">
          <NeumorphicInput
            type="email"
            value={confirmEmailInput}
            onChange={(e) => setConfirmEmailInput(e.target.value)}
            placeholder={`Type ${email} to confirm`}
            aria-label="Confirm email for account deletion"
          />
          <NeumorphicButton
            variant="danger"
            disabled={confirmEmailInput.trim().toLowerCase() !== email.toLowerCase()}
            onClick={() => setDeleteConfirmOpen(true)}
          >
            Delete My Account
          </NeumorphicButton>
        </div>
      </RaisedPanel>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Confirm Permanent Account Deletion"
        message={`All scenes, presets, NAM models, storage files, and device pairings for ${email} will be permanently deleted.`}
        confirmLabel="Permanently Delete Account"
        destructive
        busy={deleting}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDeleteAccount()}
      />
    </div>
  );
}
