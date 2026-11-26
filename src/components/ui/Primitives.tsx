"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";

export { formatBytes, formatRelativeDate } from "@/lib/format";
export { EmptyState } from "@/components/ui/EmptyState";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-lg",
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-3 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`neu-raised modal-panel-enter my-auto max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto sm:max-h-[calc(100dvh-2rem)] ${maxWidthClass} rounded-lg`}>
        <div className="flex items-start justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-md">
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{message}</p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <NeumorphicButton variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </NeumorphicButton>
        <NeumorphicButton
          variant={destructive ? "danger" : "primary"}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? "Working..." : confirmLabel}
        </NeumorphicButton>
      </div>
    </Modal>
  );
}

export function StatusBanner({
  kind,
  message,
  onDismiss,
}: {
  kind: "error" | "success" | "info";
  message: string;
  onDismiss?: () => void;
}) {
  const styles =
    kind === "error"
      ? "border-[var(--status-red)]/40 bg-[var(--status-red-bg)] text-[var(--status-red)]"
      : kind === "success"
        ? "border-[var(--status-green)]/40 bg-[var(--status-green-bg)] text-[var(--status-green)]"
        : "border-[var(--accent-primary)]/40 bg-[var(--accent-primary-muted)] text-[var(--accent-primary)]";

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-xs ${styles}`}
    >
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="rounded p-0.5 hover:bg-black/10"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
