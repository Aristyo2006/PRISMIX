"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  Cpu,
  FolderOpen,
  HardDrive,
  Layers,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sliders,
  WifiOff,
} from "lucide-react";
import { CinematicIntroCurtain, LogoIntro } from "@/components/oobe/LogoIntro";
import { OOBEStepLayout } from "@/components/oobe/OOBEStepLayout";
import {
  AccountSecurityVisual,
  CompletionCheckVisual,
  DevicePairingVisual,
  LibraryRackVisual,
  SyncTopologyVisual,
} from "@/components/oobe/OOBEVisuals";
import { AuthForm } from "@/components/ui/AuthForm";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicSurface } from "@/components/ui/NeumorphicSurface";
import { OOBE_COOKIE_NAME, OOBE_STORAGE_KEY } from "@/lib/theme/tokens";

const STEP_TITLES = [
  "Welcome",
  "Your Audio Library",
  "Access & Sync",
  "Your Devices",
  "Account",
  "Ready",
];

interface OOBEWizardProps {
  isAuthenticated: boolean;
  userEmail: string | null;
  verifiedParam?: boolean;
  initialStepOverride?: number;
  logoSvgMarkup?: string | null;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function persistOobeState(state: { completed: boolean; currentStep: number }) {
  try {
    window.localStorage.setItem(OOBE_STORAGE_KEY, JSON.stringify(state));
    if (state.completed) {
      document.cookie = `${OOBE_COOKIE_NAME}=1; path=/; max-age=31536000; SameSite=Lax`;
    }
  } catch {
    // Ignore storage access errors
  }
}

function readOobeState(): { completed: boolean; currentStep: number } {
  if (typeof window === "undefined") return { completed: false, currentStep: 0 };
  try {
    const raw = window.localStorage.getItem(OOBE_STORAGE_KEY);
    if (!raw) return { completed: false, currentStep: 0 };
    const parsed = JSON.parse(raw) as { completed?: boolean; currentStep?: number };
    const step =
      typeof parsed.currentStep === "number" && parsed.currentStep >= 0 && parsed.currentStep <= 4
        ? parsed.currentStep
        : 0;
    return { completed: Boolean(parsed.completed), currentStep: step };
  } catch {
    return { completed: false, currentStep: 0 };
  }
}

function computeInitialStep({
  verifiedParam,
  isAuthenticated,
  initialStepOverride,
}: {
  verifiedParam: boolean;
  isAuthenticated: boolean;
  initialStepOverride?: number;
}): number {
  if (verifiedParam && isAuthenticated) return 5;
  if (typeof initialStepOverride === "number") return initialStepOverride;
  if (isAuthenticated) return 5;
  return readOobeState().currentStep;
}

export function OOBEWizard({
  isAuthenticated,
  userEmail,
  verifiedParam = false,
  initialStepOverride,
  logoSvgMarkup = null,
}: OOBEWizardProps) {
  const router = useRouter();

  const [step, setStep] = useState<number>(() =>
    computeInitialStep({ verifiedParam, isAuthenticated, initialStepOverride }),
  );

  const [introPhase, setIntroPhase] = useState<"playing" | "exiting" | "done">(() => {
    const startStep = computeInitialStep({
      verifiedParam,
      isAuthenticated,
      initialStepOverride,
    });
    if (startStep !== 0 || verifiedParam || isAuthenticated || prefersReducedMotion()) {
      return "done";
    }
    return "playing";
  });

  const [cameFromCurtain, setCameFromCurtain] = useState<boolean>(false);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [isExiting, setIsExiting] = useState<boolean>(false);

  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [accountVerifiedReady, setAccountVerifiedReady] = useState<boolean>(isAuthenticated);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [logoAnimatedOnce, setLogoAnimatedOnce] = useState<boolean>(false);

  const exitTimerRef = useRef<number | null>(null);

  const dismissIntro = useCallback(() => {
    setCameFromCurtain(true);
    setLogoAnimatedOnce(true);
    setIntroPhase("done");
  }, []);

  // Auto-advance the true-black intro curtain cleanly into Screen 1
  useEffect(() => {
    if (introPhase === "playing") {
      const fadeTimer = window.setTimeout(() => {
        setIntroPhase("exiting");
      }, 1850);
      return () => window.clearTimeout(fadeTimer);
    }

    if (introPhase === "exiting") {
      const doneTimer = window.setTimeout(() => {
        setCameFromCurtain(true);
        setLogoAnimatedOnce(true);
        setIntroPhase("done");
      }, 430);
      return () => window.clearTimeout(doneTimer);
    }
  }, [introPhase]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const goToStep = useCallback(
    (nextStep: number) => {
      const clamped = Math.max(0, Math.min(5, nextStep));
      // Never allow Step 6 Completion unless authenticated with backend confirmation
      if (clamped === 5 && !accountVerifiedReady) return;
      setCameFromCurtain(false);
      setDirection(clamped >= step ? "forward" : "backward");
      setStep(clamped);
      persistOobeState({ completed: false, currentStep: Math.min(clamped, 4) });
    },
    [accountVerifiedReady, step],
  );

  const finishOnboarding = useCallback(
    (destination: string, animateExit: boolean) => {
      persistOobeState({ completed: true, currentStep: 5 });

      if (!animateExit || prefersReducedMotion()) {
        router.push(destination);
        router.refresh();
        return;
      }

      if (exitTimerRef.current !== null) return;
      setIsExiting(true);
      exitTimerRef.current = window.setTimeout(() => {
        router.push(destination);
        router.refresh();
      }, 260);
    },
    [router],
  );

  // Keyboard navigation (Skip intro on Enter/Escape/Space; Arrows across Steps 1-5)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (introPhase !== "done") {
        if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          dismissIntro();
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowRight" && step < 4) {
        goToStep(step + 1);
      } else if (e.key === "ArrowLeft" && step > 0 && step < 5) {
        goToStep(step - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [introPhase, dismissIntro, step, goToStep]);

  const handleMarkLogoPlayed = () => {
    if (!logoAnimatedOnce) setLogoAnimatedOnce(true);
  };

  // Keep only ONE inline SVG copy mounted at a time so <linearGradient> IDs never collide
  if (introPhase !== "done") {
    return (
      <CinematicIntroCurtain
        logoSvgMarkup={logoSvgMarkup}
        phase={introPhase}
        onSkip={dismissIntro}
      />
    );
  }

  const stepMeta = [
    {
      title: "PRISMIX Cloud Recall",
      subtitle:
        "The companion cloud library for organizing scenes, presets, FX metadata, NAM models, and connected PRISMIX devices.",
    },
    {
      title: "Your Audio Library",
      subtitle:
        "Keep every PRISMIX mixer asset organized in folders with fast search, filtering, and immutable version tracking.",
    },
    {
      title: "Access Your Content Anywhere",
      subtitle:
        "Synchronize scenes and presets across your PRISMIX devices while keeping local offline mixing independent.",
    },
    {
      title: "Your Devices",
      subtitle:
        "Associate PRISMIX Studio and console workstations with your account using short-lived pairing codes and revocable tokens.",
    },
    {
      title: authMode === "register" ? "Create Your Account" : "Sign In to Your Account",
      subtitle:
        authMode === "register"
          ? "Register with email and password. Your scenes, presets, and audio assets stay private to your account."
          : "Sign in with your existing PRISMIX Cloud Recall account.",
    },
    {
      title: "Your Account Is Ready",
      subtitle:
        "Your PRISMIX Cloud Recall account is verified and ready to store scenes, presets, and paired devices.",
    },
  ][step];

  const visualSlot = (() => {
    switch (step) {
      case 0:
        return (
          <div className="flex flex-col items-center justify-center">
            <LogoIntro
              logoSvgMarkup={logoSvgMarkup}
              size="hero"
              ambient
              animate={!cameFromCurtain && !logoAnimatedOnce}
            />
          </div>
        );
      case 1:
        return <LibraryRackVisual />;
      case 2:
        return <SyncTopologyVisual />;
      case 3:
        return <DevicePairingVisual />;
      case 4:
        return <AccountSecurityVisual mode={authMode} />;
      default:
        return <CompletionCheckVisual />;
    }
  })();

  return (
    <OOBEStepLayout
      stepIndex={step}
      totalSteps={STEP_TITLES.length}
      stepTitles={STEP_TITLES}
      maxReachableStep={accountVerifiedReady ? 5 : 4}
      title={stepMeta.title}
      subtitle={stepMeta.subtitle}
      direction={direction}
      isExiting={isExiting}
      firstScreenEnter={cameFromCurtain && step === 0}
      visual={visualSlot}
      canGoBack={step > 0 && step < 5}
      canGoNext={step < 4}
      showSkip={step < 5}
      nextLabel={step === 0 ? "Get started" : "Next"}
      onSelectStep={(idx) => goToStep(idx)}
      onBack={() => {
        handleMarkLogoPlayed();
        goToStep(step - 1);
      }}
      onNext={() => {
        handleMarkLogoPlayed();
        goToStep(step + 1);
      }}
      onSkip={() => finishOnboarding(accountVerifiedReady ? "/library" : "/login", false)}
    >
      {step === 0 ? (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                label: "Cloud Recall",
                detail: "Versioned scenes, presets, FX maps, and .nam files.",
              },
              {
                label: "Local DSP First",
                detail: "AudioCore real-time audio never depends on the cloud.",
              },
              {
                label: "Scoped Devices",
                detail: "Short-lived pairing codes with revocable per-device tokens.",
              },
            ].map((item, idx) => (
              <NeumorphicSurface
                key={item.label}
                variant="panel"
                padding="md"
                className={`oobe-stagger-${idx + 1} space-y-1.5`}
              >
                <p className="text-sm font-semibold text-[var(--text-primary)]">{item.label}</p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.detail}
                </p>
              </NeumorphicSurface>
            ))}
          </div>

          <div className="oobe-stagger-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-3">
            <span className="text-sm text-[var(--text-secondary)]">
              Already configured a PRISMIX Cloud Recall account?
            </span>
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                goToStep(4);
              }}
              className="text-sm font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Already have an account? Sign in
            </button>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {[
            {
              icon: <Layers className="h-4 w-4 text-[var(--accent-primary)]" />,
              title: "Scenes",
              desc: "Schema-versioned mixer configurations with strip editing and immutable version history.",
            },
            {
              icon: <Sliders className="h-4 w-4 text-[var(--accent-primary)]" />,
              title: "Presets",
              desc: "Channel, 4-band EQ, 31-band GEQ, Compressor, Gate, Limiter, Dynamics, and Pedalboard presets.",
            },
            {
              icon: <Activity className="h-4 w-4 text-[var(--accent-primary)]" />,
              title: "FX Library",
              desc: "Built-in AudioCore DSP descriptors and custom LV2 / external FX parameter metadata.",
            },
            {
              icon: <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />,
              title: "NAM Models & Files",
              desc: "Neural Amp Modeler (.nam) files with S905X budget checks, artwork, and folder organization.",
            },
          ].map((item, idx) => (
            <NeumorphicSurface
              key={item.title}
              variant="panel"
              padding="md"
              className={`oobe-stagger-${idx + 1} space-y-2`}
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--text-primary)]">
                {item.icon}
                <span>{item.title}</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                {item.desc}
              </p>
            </NeumorphicSurface>
          ))}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <NeumorphicSurface variant="panel" padding="md" className="oobe-stagger-1 flex items-start gap-3.5">
            <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Version-Tracked Synchronization
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                Changes are tracked by version and checksum. Conflicting edits between a console
                and the cloud are flagged explicitly rather than silently overwritten.
              </p>
            </div>
          </NeumorphicSurface>

          <NeumorphicSurface variant="panel" padding="md" className="oobe-stagger-2 flex items-start gap-3.5">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-green)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Offline-First Audio Guarantee
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                Internet access is never required for PRISMIX Studio or AudioCore to initialize
                or process live audio. Sync runs separately outside the real-time audio path.
              </p>
            </div>
          </NeumorphicSurface>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <NeumorphicSurface variant="panel" padding="md" className="oobe-stagger-1 flex items-start gap-3.5">
            <Radio className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Multi-Device Account Pairing
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                Link PRISMIX Studio workstations under Devices using short-lived, single-use
                pairing codes. HCU hardware surfaces receive sync status from their local PRISMIX
                Studio host.
              </p>
            </div>
          </NeumorphicSurface>

          <NeumorphicSurface variant="panel" padding="md" className="oobe-stagger-2 flex items-start gap-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-green)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Revocable Device Credentials
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                Each paired device receives its own revocable device credential—your account
                password is never stored on mixer hardware or firmware.
              </p>
            </div>
          </NeumorphicSurface>

          <p className="oobe-stagger-3 px-1 text-xs text-[var(--text-muted)]">
            No devices are pre-linked during onboarding. You can generate pairing codes anytime
            after setup in Devices.
          </p>
        </div>
      ) : null}

      {step === 4 ? (
        <NeumorphicSurface variant="panel" padding="md" className="oobe-stagger-1">
          {pendingVerificationEmail ? (
            <div className="space-y-4 py-3 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--status-green)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Verify Your Email Address
              </h2>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
                We sent a confirmation link to{" "}
                <strong className="text-[var(--text-primary)]">{pendingVerificationEmail}</strong>.
                Click that link to confirm your account and continue to completion.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <NeumorphicButton
                  variant="secondary"
                  onClick={() => {
                    setPendingVerificationEmail(null);
                    setAuthMode("login");
                  }}
                  className="h-10 px-5 text-sm"
                >
                  Sign in after verifying
                </NeumorphicButton>
              </div>
            </div>
          ) : (
            <AuthForm
              mode={authMode}
              onModeChange={(m) => setAuthMode(m)}
              compactHeader
              emailVerificationRedirect="/auth/callback?next=/welcome?verified=1"
              onRegisteredSession={() => {
                setAccountVerifiedReady(true);
                setDirection("forward");
                setStep(5);
                persistOobeState({ completed: false, currentStep: 5 });
              }}
              onNeedsVerification={(emailAddr) => setPendingVerificationEmail(emailAddr)}
            />
          )}
        </NeumorphicSurface>
      ) : null}

      {step === 5 ? (
        <div className="space-y-5 py-1">
          <NeumorphicSurface variant="panel" padding="md" className="oobe-stagger-1 flex items-start gap-3.5">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[var(--status-green)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Welcome{userEmail ? `, ${userEmail}` : ""}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Your account is authenticated and your private PRISMIX Cloud Recall workspace is
                active.
              </p>
            </div>
          </NeumorphicSurface>

          <div className="oobe-stagger-2 flex flex-wrap items-center gap-3">
            <NeumorphicButton
              variant="primary"
              onClick={() => finishOnboarding("/library", true)}
              className="h-11 px-6 text-sm font-semibold"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Open My Library</span>
            </NeumorphicButton>
            <NeumorphicButton
              variant="secondary"
              onClick={() => finishOnboarding("/devices", true)}
              className="h-11 px-5 text-sm"
            >
              <HardDrive className="h-4 w-4" />
              <span>Go to Devices</span>
            </NeumorphicButton>
          </div>
        </div>
      ) : null}
    </OOBEStepLayout>
  );
}
