"use client";

import React from "react";

export interface NeumorphicButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}

export function NeumorphicButton({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}: NeumorphicButtonProps) {
  const sizeClass =
    size === "sm" ? "h-7 px-2.5 text-[11px]" : "h-8.5 px-3 text-xs";

  const variantClass =
    variant === "primary"
      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border border-transparent font-semibold hover:bg-[var(--accent-primary-hover)] active:translate-y-[0.5px] shadow-[var(--neu-control)]"
      : variant === "danger"
        ? "bg-[var(--status-red)] text-white border border-transparent font-medium hover:opacity-90 active:translate-y-[0.5px] shadow-[var(--neu-control)]"
        : variant === "ghost"
          ? "bg-transparent border border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          : "neu-control font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)]";

  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md transition-colors disabled:pointer-events-none disabled:opacity-45 ${sizeClass} ${variantClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
