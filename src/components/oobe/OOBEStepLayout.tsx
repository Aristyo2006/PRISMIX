"use client";

import React from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { OOBEProgress } from "@/components/oobe/OOBEProgress";
import { OnboardingNavigation } from "@/components/oobe/OnboardingNavigation";

interface OOBEStepLayoutProps {
  stepIndex: number;
  totalSteps: number;
  stepTitles: string[];
  maxReachableStep: number;
  title: string;
  subtitle: string;
  direction?: "forward" | "backward";
  isExiting?: boolean;
  firstScreenEnter?: boolean;
  visual?: React.ReactNode;
  canGoBack: boolean;
  canGoNext: boolean;
  showSkip: boolean;
  nextLabel?: string;
  onSelectStep: (idx: number) => void;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
  children: React.ReactNode;
}

export function OOBEStepLayout({
  stepIndex,
  totalSteps,
  stepTitles,
  maxReachableStep,
  title,
  subtitle,
  direction = "forward",
  isExiting = false,
  firstScreenEnter = false,
  visual,
  canGoBack,
  canGoNext,
  showSkip,
  nextLabel,
  onSelectStep,
  onBack,
  onNext,
  onSkip,
  children,
}: OOBEStepLayoutProps) {
  const slideClass = firstScreenEnter
    ? "oobe-first-screen-enter"
    : direction === "backward"
      ? "oobe-enter-backward"
      : "oobe-enter-forward";

  return (
    <div
      className={`min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[var(--background)] text-[var(--text-primary)] ${
        isExiting ? "oobe-exit-workspace" : ""
      }`}
    >
      {/* Left Studio Visual Stage — dedicated imagery & animated hardware visuals */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[var(--oobe-stage-bg)] px-6 py-6 text-[#F5F5F5] lg:col-span-5 lg:min-h-screen lg:px-10 lg:py-8">
        {/* User-provided PRISMIX Studio console background preserved intact */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/oobe-background.jpg"
          alt=""
          aria-hidden="true"
          className="oobe-backdrop-drift pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: "var(--oobe-visual-scrim)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-24 lg:block"
          style={{ background: "var(--oobe-visual-edge-fade)" }}
        />

        {/* Visual Stage Top Bar */}
        <div className="relative z-10 flex min-h-10 items-center justify-between gap-3">
          {stepIndex > 0 ? <BrandMark size="lg" transparent /> : null}
        </div>

        {/* Visual Slot */}
        <div
          key={`visual-${stepIndex}`}
          className="oobe-visual-enter relative z-10 my-6 flex flex-1 flex-col items-center justify-center lg:my-8"
        >
          <div className="w-full max-w-md">{visual}</div>
        </div>
      </aside>

      {/* Right Solid Foreground Content Stage — clean typography & high readability */}
      <main className="flex flex-col justify-between bg-[var(--oobe-foreground-bg)] px-6 py-6 sm:px-10 sm:py-8 lg:col-span-7 lg:min-h-screen lg:border-l lg:border-[var(--border-subtle)] lg:px-14 lg:py-10">
        {/* Top Bar with Theme Switcher */}
        <header className="flex items-center justify-end gap-4">
          <ThemeToggle />
        </header>

        {/* Controlled Reading Width Content */}
        <section
          aria-labelledby="oobe-step-title"
          className="my-auto flex w-full justify-center py-4 lg:py-8"
        >
          <div
            key={`step-content-${stepIndex}`}
            className={`w-full max-w-xl ${slideClass}`}
          >
            <div className="space-y-3">
              <h1
                id="oobe-step-title"
                className="text-3xl font-semibold leading-[1.12] tracking-tight text-[var(--text-primary)] sm:text-4xl"
              >
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                {subtitle}
              </p>
            </div>

            <div className="mt-7">{children}</div>
          </div>
        </section>

        {/* Consistently Positioned Bottom Navigation & Progress */}
        <footer className="mx-auto w-full max-w-xl space-y-5 border-t border-[var(--border-subtle)] pt-6">
          <OnboardingNavigation
            canGoBack={canGoBack}
            canGoNext={canGoNext}
            showSkip={showSkip}
            nextLabel={nextLabel}
            onBack={onBack}
            onNext={onNext}
            onSkip={onSkip}
          />
          <OOBEProgress
            currentStep={stepIndex}
            totalSteps={totalSteps}
            stepTitles={stepTitles}
            maxReachableStep={maxReachableStep}
            onSelectStep={onSelectStep}
          />
        </footer>
      </main>
    </div>
  );
}
