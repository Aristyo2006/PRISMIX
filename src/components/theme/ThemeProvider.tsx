"use client";

import React, { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY, type ThemeMode, type ThemePreference } from "@/lib/theme/tokens";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ThemeMode;
  setThemePreference: (next: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: "dark",
  resolvedTheme: "dark",
  setThemePreference: () => {},
  toggleTheme: () => {},
});

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "dark";
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === "dark" || val === "light" || val === "system") return val;
  } catch {
    // Ignore storage access errors
  }
  return "dark";
}

function resolveMode(pref: ThemePreference): ThemeMode {
  if (pref === "dark" || pref === "light") return pref;
  if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches) {
    return "light";
  }
  return "dark";
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) notifyListeners();
  };
  const mq =
    typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: light)") : null;
  const onMedia = () => notifyListeners();

  window.addEventListener("storage", onStorage);
  mq?.addEventListener("change", onMedia);

  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
    mq?.removeEventListener("change", onMedia);
  };
}

function getClientSnapshot(): string {
  const pref = readStoredPreference();
  const mode = resolveMode(pref);
  return `${pref}:${mode}`;
}

function getServerSnapshot(): string {
  return "dark:dark";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const snap = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const [preference, resolvedTheme] = snap.split(":") as [ThemePreference, ThemeMode];

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  const setThemePreference = useCallback((next: ThemePreference) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.dataset.theme = resolveMode(next);
    notifyListeners();
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = resolvedTheme === "dark" ? "light" : "dark";
    setThemePreference(next);
  }, [resolvedTheme, setThemePreference]);

  return (
    <ThemeContext.Provider
      value={{ preference, resolvedTheme, setThemePreference, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
