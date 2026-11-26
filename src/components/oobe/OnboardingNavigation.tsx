"use client";

import React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";

interface OnboardingNavigationProps {
  canGoBack: boolean;
  canGoNext: boolean;
  showSkip: boolean;
  nextLabel?: string;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}

export function OnboardingNavigation({
  canGoBack,
  canGoNext,
  showSkip,
  nextLabel = "Next",
  onBack,
  onNext,
  onSkip,
}: OnboardingNavigationProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
      <div className="flex items-center gap-2">
        {canGoBack ? (
          <NeumorphicButton
            variant="secondary"
            onClick={onBack}
            className="h-9 px-3.5 text-xs sm:h-10 sm:px-4 sm:text-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Back</span>
          </NeumorphicButton>
        ) : null}

        {showSkip ? (
          <NeumorphicButton
            variant="ghost"
            onClick={onSkip}
            className="h-9 px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:h-10 sm:px-4 sm:text-sm"
          >
            Skip setup
          </NeumorphicButton>
        ) : null}
      </div>

      {canGoNext ? (
        <NeumorphicButton
          variant="primary"
          onClick={onNext}
          className="group h-9 px-5 text-xs font-semibold sm:h-10 sm:px-6 sm:text-sm"
        >
          <span>{nextLabel}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 sm:h-4 sm:w-4" />
        </NeumorphicButton>
      ) : null}
    </div>
  );
}
