"use client";

import React from "react";

interface LogoIntroProps {
  logoSvgMarkup?: string | null;
  animate?: boolean;
  ambient?: boolean;
  size?: "curtain" | "hero";
}

/**
 * Renders the official user-provided PRISMIX Cloud Recall SVG logo intact
 * (public/brand/logo-cloud.svg) without placing it inside a square card box.
 */
export function LogoIntro({
  logoSvgMarkup,
  animate = true,
  ambient = false,
  size = "hero",
}: LogoIntroProps) {
  const widthClass =
    size === "curtain"
      ? "w-full max-w-[400px] sm:max-w-[520px]"
      : "w-full max-w-[300px] sm:max-w-[360px]";

  const animClasses = [
    animate ? "oobe-native-logo-animated" : "",
    ambient ? "oobe-native-logo-ambient" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (logoSvgMarkup) {
    return (
      <div
        role="img"
        aria-label="PRISMIX Cloud Recall"
        className={`aspect-[2.15/1] overflow-hidden flex items-center justify-center select-none ${widthClass} oobe-native-logo-stage ${animClasses}`}
        dangerouslySetInnerHTML={{ __html: logoSvgMarkup }}
      />
    );
  }

  return (
    <div
      className={`aspect-[2.15/1] overflow-hidden flex items-center justify-center select-none ${widthClass} ${
        animate ? "oobe-logo-enter" : ""
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-cloud.svg"
        alt="PRISMIX Cloud Recall"
        width={520}
        height={242}
        className="w-full h-auto max-w-none object-contain"
      />
    </div>
  );
}

interface CinematicIntroCurtainProps {
  logoSvgMarkup?: string | null;
  phase: "playing" | "exiting";
  onSkip?: () => void;
}

/**
 * Full-screen true-black (#000000) animated introduction curtain inspired by
 * flagship desktop and pro-audio product launches. Never blocks skip or keyboard dismissal.
 */
export function CinematicIntroCurtain({
  logoSvgMarkup,
  phase,
  onSkip,
}: CinematicIntroCurtainProps) {
  return (
    <div
      role="region"
      aria-label="PRISMIX Cloud Recall Introduction"
      onClick={onSkip}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] px-6 text-[#F5F5F5] ${
        phase === "exiting" ? "oobe-curtain-exit" : "oobe-curtain-reveal"
      }`}
    >
      <div
        onClick={onSkip ? (e) => e.stopPropagation() : undefined}
        className="flex w-full max-w-xl flex-col items-center text-center"
      >
        <LogoIntro logoSvgMarkup={logoSvgMarkup} animate size="curtain" />
      </div>
    </div>
  );
}
