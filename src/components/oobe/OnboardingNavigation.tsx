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
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {canGoBack ? (
          <NeumorphicButton
            variant="secondary"
            onClick={onBack}
            className="h-10 px-4 text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </NeumorphicButton>
        ) : null}

        {showSkip ? (
          <NeumorphicButton
            variant="ghost"
            onClick={onSkip}
            className="h-10 px-4 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Skip setup
          </NeumorphicButton>
        ) : null}
      </div>

      {canGoNext ? (
        <NeumorphicButton
          variant="primary"
          onClick={onNext}
          className="group h-10 px-6 text-sm font-semibold"
        >
          <span>{nextLabel}</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </NeumorphicButton>
      ) : null}
    </div>
  );
}
