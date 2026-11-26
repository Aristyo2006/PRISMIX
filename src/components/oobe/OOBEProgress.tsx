"use client";

import React from "react";

interface OOBEProgressProps {
  currentStep: number;
  totalSteps: number;
  stepTitles: string[];
  onSelectStep?: (stepIndex: number) => void;
  maxReachableStep: number;
  compact?: boolean;
}

export function OOBEProgress({
  currentStep,
  totalSteps,
  stepTitles,
  onSelectStep,
  maxReachableStep,
  compact = false,
}: OOBEProgressProps) {
  const currentTitle = stepTitles[currentStep] ?? "";

  return (
    <div className={compact ? "flex w-full items-center gap-2.5" : "w-full space-y-2"}>
      {!compact ? (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--text-secondary)]">
            {currentTitle}
          </span>
          <span className="font-medium text-[var(--text-secondary)]">
            {currentStep + 1} / {totalSteps}
          </span>
        </div>
      ) : null}

      <nav
        aria-label="Onboarding progress"
        className={`grid w-full grid-cols-6 ${compact ? "gap-1.5" : "gap-2"}`}
      >
        {Array.from({ length: totalSteps }, (_, idx) => {
          const active = idx === currentStep;
          const completed = idx < currentStep;
          const clickable =
            Boolean(onSelectStep) && idx <= maxReachableStep && idx !== currentStep;

          return (
            <button
              key={idx}
              type="button"
              disabled={!clickable}
              onClick={() => (clickable && onSelectStep ? onSelectStep(idx) : undefined)}
              aria-label={`Step ${idx + 1}: ${stepTitles[idx] ?? ""}`}
              aria-current={active ? "step" : undefined}
              title={stepTitles[idx]}
              className={`group relative ${compact ? "h-1.5" : "h-2"} w-full overflow-hidden rounded-full transition-all duration-300 ${
                active
                  ? "bg-[var(--accent-primary)] shadow-[0_0_0_1px_var(--accent-primary)]"
                  : completed
                    ? "bg-[var(--accent-secondary)] hover:opacity-85"
                    : "bg-[var(--border-strong)]"
              } disabled:cursor-default`}
            >
              {active ? (
                <span className="sr-only">Current step</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {compact ? (
        <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
          {currentStep + 1}/{totalSteps}
        </span>
      ) : null}
    </div>
  );
}
