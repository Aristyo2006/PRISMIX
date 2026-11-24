"use client";

import React, { useCallback, useEffect, useState } from "react";

export type CloudConnectionState = "connecting" | "connected" | "offline" | "error";

interface CloudStatusIndicatorProps {
  supabaseConfigured: boolean;
}

const STATUS_META: Record<
  CloudConnectionState,
  { dotClass: string; label: string }
> = {
  connected: {
    dotClass: "bg-[var(--status-green)]",
    label: "Connected to PRISMIX Cloud",
  },
  connecting: {
    dotClass: "bg-[var(--accent-primary)] animate-pulse",
    label: "Connecting to PRISMIX Cloud...",
  },
  offline: {
    dotClass: "bg-[var(--status-amber)]",
    label: "Offline — local audio remains independent",
  },
  error: {
    dotClass: "bg-[var(--status-red)]",
    label: "Cloud connection error — click to retry",
  },
};

export function CloudStatusIndicator({
  supabaseConfigured,
}: CloudStatusIndicatorProps) {
  const [status, setStatus] = useState<CloudConnectionState>(() => {
    if (!supabaseConfigured) return "error";
    if (typeof navigator !== "undefined" && !navigator.onLine) return "offline";
    return "connecting";
  });

  const checkHealth = useCallback(async () => {
    if (!supabaseConfigured) {
      setStatus("error");
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setStatus("offline");
      return;
    }

    setStatus("connecting");

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch("/api/v1/health", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        setStatus("error");
        return;
      }
      const data = (await res.json()) as {
        status?: string;
        supabase_configured?: boolean;
      };
      if (data.status === "ok" && data.supabase_configured) {
        setStatus("connected");
      } else {
        setStatus("error");
      }
    } catch {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setStatus("offline");
      } else {
        setStatus("error");
      }
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, [supabaseConfigured]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void checkHealth();
    }, 0);

    const handleOnline = () => {
      void checkHealth();
    };
    const handleOffline = () => {
      setStatus("offline");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    const intervalId = window.setInterval(() => {
      void checkHealth();
    }, 60000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [checkHealth]);

  const meta =
    !supabaseConfigured && status === "error"
      ? {
          dotClass: "bg-[var(--status-amber)]",
          label: "Cloud backend setup required",
        }
      : STATUS_META[status];

  return (
    <div className="group relative inline-flex items-center">
      <button
        type="button"
        onClick={() => void checkHealth()}
        aria-label={meta.label}
        title={meta.label}
        data-connection-state={status}
        className="neu-control inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-[var(--surface-hover)]"
      >
        <span className={`h-2 w-2 rounded-full transition-colors ${meta.dotClass}`} />
      </button>

      <div
        role="tooltip"
        className="pointer-events-none absolute top-full right-0 z-30 mt-2 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--surface-1)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] opacity-0 shadow-[var(--neu-raised)] transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {meta.label}
      </div>
    </div>
  );
}
