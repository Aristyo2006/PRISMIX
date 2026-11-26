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
      className={`min-h-dvh w-full grid grid-cols-1 overflow-x-clip lg:grid-cols-12 bg-[var(--background)] text-[var(--text-primary)] ${
        isExiting ? "oobe-exit-workspace" : ""
      }`}
    >
      {/* Left Studio Visual Stage — desktop only so mobile focuses on primary content */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[var(--oobe-stage-bg)] px-10 py-8 text-[#F5F5F5] lg:col-span-5 lg:flex lg:min-h-dvh">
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
          className="pointer-events-none absolute inset-y-0 right-0 w-24"
          style={{ background: "var(--oobe-visual-edge-fade)" }}
        />

        {/* Visual Stage Top Bar */}
        <div className="relative z-10 flex min-h-10 items-center justify-between gap-3">
          {stepIndex > 0 ? <BrandMark size="lg" transparent /> : null}
        </div>

        {/* Visual Slot */}
        <div
          key={`visual-${stepIndex}`}
          className="oobe-visual-enter relative z-10 my-8 flex flex-1 flex-col items-center justify-center"
        >
          <div className="w-full max-w-md">{visual}</div>
        </div>
      </aside>

      {/* Right Solid Foreground Content Stage — locked top/bottom bars with scrollable middle on mobile/landscape */}
      <main className="flex h-dvh flex-col overflow-hidden bg-[var(--oobe-foreground-bg)] lg:col-span-7 lg:h-auto lg:min-h-dvh lg:justify-between lg:overflow-visible lg:border-l lg:border-[var(--border-subtle)] lg:px-14 lg:py-10">
        {/* Top Bar locked at top with Logo, Progress Bar, and Theme Switcher */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--border-subtle)] bg-[var(--oobe-foreground-bg)] px-4 py-2.5 sm:flex-nowrap sm:px-8 lg:border-b-0 lg:bg-transparent lg:px-0 lg:py-0">
          <div className="shrink-0 lg:hidden">
            <BrandMark size="sm" altText="" />
          </div>

          <div className="order-3 w-full sm:order-none sm:max-w-[240px] sm:flex-1 lg:max-w-xs">
            <OOBEProgress
              compact
              currentStep={stepIndex}
              totalSteps={totalSteps}
              stepTitles={stepTitles}
              maxReachableStep={maxReachableStep}
              onSelectStep={onSelectStep}
            />
          </div>

          <div className="shrink-0">
            <ThemeToggle />
          </div>
        </header>

        {/* Scrollable Middle Content */}
        <div className="flex flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-6 lg:overflow-visible lg:px-0 lg:py-6">
          <section
            aria-labelledby="oobe-step-title"
            className="my-auto flex w-full justify-center"
          >
            <div
              key={`step-content-${stepIndex}`}
              className={`w-full max-w-xl ${slideClass}`}
            >
              <div className="space-y-2.5 sm:space-y-3">
                <h1
                  id="oobe-step-title"
                  className="text-2xl font-semibold leading-[1.15] tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-4xl"
                >
                  {title}
                </h1>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  {subtitle}
                </p>
              </div>

              <div className="mt-5 sm:mt-7">{children}</div>
            </div>
          </section>
        </div>

        {/* Bottom Navigation locked at bottom on mobile/landscape */}
        <footer className="shrink-0 w-full border-t border-[var(--border-subtle)] bg-[var(--oobe-foreground-bg)] px-4 py-3 sm:px-8 sm:py-3.5 lg:border-t-0 lg:bg-transparent lg:px-0 lg:py-0">
          <div className="mx-auto w-full max-w-xl lg:border-t lg:border-[var(--border-subtle)] lg:pt-6">
            <OnboardingNavigation
              canGoBack={canGoBack}
              canGoNext={canGoNext}
              showSkip={showSkip}
              nextLabel={nextLabel}
              onBack={onBack}
              onNext={onNext}
              onSkip={onSkip}
            />
          </div>
        </footer>
      </main>
    </div>
  );
}
