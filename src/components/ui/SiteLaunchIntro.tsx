"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CinematicIntroCurtain } from "@/components/oobe/LogoIntro";

export const LAUNCH_INTRO_SESSION_KEY = "prismix_launch_intro_v1";
const LAUNCH_EVENT = "prismix-launch-intro-change";

function subscribeLaunchStore(callback: () => void): () => void {
  window.addEventListener(LAUNCH_EVENT, callback);
  return () => window.removeEventListener(LAUNCH_EVENT, callback);
}

function getClientLaunchSnapshot(): boolean {
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return false;
    }
    return window.sessionStorage.getItem(LAUNCH_INTRO_SESSION_KEY) !== "1";
  } catch {
    return false;
  }
}

function getServerLaunchSnapshot(): boolean {
  return false;
}

function markLaunchIntroDone() {
  try {
    window.sessionStorage.setItem(LAUNCH_INTRO_SESSION_KEY, "1");
  } catch {
    // Ignore storage errors
  }
  delete document.documentElement.dataset.launchIntro;
  window.dispatchEvent(new Event(LAUNCH_EVENT));
}

export function SiteLaunchIntro({
  logoSvgMarkup,
}: {
  logoSvgMarkup?: string | null;
}) {
  const pathname = usePathname();
  const isWelcomeRoute = pathname === "/welcome";
  const pendingInSession = useSyncExternalStore(
    subscribeLaunchStore,
    getClientLaunchSnapshot,
    getServerLaunchSnapshot,
  );
  const [phase, setPhase] = useState<"playing" | "exiting">("playing");

  const active = pendingInSession && !isWelcomeRoute;

  const dismiss = useCallback(() => {
    markLaunchIntroDone();
  }, []);

  useEffect(() => {
    if (!isWelcomeRoute) return;
    markLaunchIntroDone();
  }, [isWelcomeRoute]);

  useEffect(() => {
    if (!active) return;

    if (phase === "playing") {
      const fadeTimer = window.setTimeout(() => {
        delete document.documentElement.dataset.launchIntro;
        setPhase("exiting");
      }, 1850);
      return () => window.clearTimeout(fadeTimer);
    }

    const doneTimer = window.setTimeout(() => {
      markLaunchIntroDone();
    }, 430);
    return () => window.clearTimeout(doneTimer);
  }, [active, phase]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, dismiss]);

  if (!active) return null;

  return (
    <CinematicIntroCurtain
      logoSvgMarkup={logoSvgMarkup}
      phase={phase}
      onSkip={dismiss}
    />
  );
}
