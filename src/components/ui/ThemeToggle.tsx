"use client";

import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { ThemePreference } from "@/lib/theme/tokens";

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { preference, resolvedTheme, setThemePreference, toggleTheme } = useTheme();

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
        title={`Theme: ${resolvedTheme === "dark" ? "True Black" : "PRISMIX Light"}`}
        className="neu-control inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        {resolvedTheme === "dark" ? (
          <Moon className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
        ) : (
          <Sun className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
        )}
      </button>
    );
  }

  const options: Array<{ value: ThemePreference; label: string; icon: React.ReactNode }> = [
    { value: "dark", label: "Black", icon: <Moon className="h-3 w-3" /> },
    { value: "light", label: "Light", icon: <Sun className="h-3 w-3" /> },
    { value: "system", label: "Auto", icon: <Monitor className="h-3 w-3" /> },
  ];

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="neu-inset inline-flex items-center gap-0.5 rounded-md p-0.5"
    >
      {options.map((opt) => {
        const active = preference === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setThemePreference(opt.value)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              active
                ? "neu-control text-[var(--accent-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
