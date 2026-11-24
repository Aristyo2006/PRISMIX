"use client";

import React from "react";

interface OOBEProgressProps {
  currentStep: number;
  totalSteps: number;
  stepTitles: string[];
  onSelectStep?: (stepIndex: number) => void;
  maxReachableStep: number;
}

export function OOBEProgress({
  currentStep,
  totalSteps,
  stepTitles,
  onSelectStep,
  maxReachableStep,
}: OOBEProgressProps) {
  const currentTitle = stepTitles[currentStep] ?? "";

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[var(--text-secondary)]">
          {currentTitle}
        </span>
        <span className="font-medium text-[var(--text-secondary)]">
          {currentStep + 1} / {totalSteps}
        </span>
      </div>

      <nav
        aria-label="Onboarding progress"
        className="grid w-full grid-cols-6 gap-2"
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
              className={`group relative h-2 w-full overflow-hidden rounded-full transition-all duration-300 ${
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
    </div>
  );
}
