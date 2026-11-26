"use client";

import React from "react";
import {
  Activity,
  ArrowLeftRight,
  CheckCircle2,
  Cpu,
  HardDrive,
  KeyRound,
  Layers,
  Radio,
  ShieldCheck,
  Sliders,
} from "lucide-react";

const PANEL_CLASS =
  "rounded-lg border border-[#1A1A1A] bg-[#080808]/95 shadow-[inset_1px_1px_0_rgba(255,255,255,0.04),inset_-1px_-1px_0_rgba(0,0,0,0.8),0_4px_12px_rgba(0,0,0,0.85)]";

const INSET_ITEM_CLASS =
  "rounded-md border border-[#1A1A1A] bg-[#121212] shadow-[inset_0_2px_4px_rgba(0,0,0,0.85)]";

export function LibraryRackVisual() {
  const slots = [
    {
      label: "Scenes",
      detail: "Mixer configurations and version history",
      icon: <Layers className="h-4 w-4 text-[#C6AE73]" />,
      stagger: "oobe-stagger-1",
    },
    {
      label: "Presets",
      detail: "Channel, EQ, Compressor, Gate, and Dynamics",
      icon: <Sliders className="h-4 w-4 text-[#C6AE73]" />,
      stagger: "oobe-stagger-2",
    },
    {
      label: "FX Metadata",
      detail: "AudioCore DSP and custom LV2 parameter maps",
      icon: <Activity className="h-4 w-4 text-[#5EA8B6]" />,
      stagger: "oobe-stagger-3",
    },
    {
      label: "NAM Models",
      detail: "Neural Amp Modeler profiles and folder assets",
      icon: <Cpu className="h-4 w-4 text-[#C6AE73]" />,
      stagger: "oobe-stagger-4",
    },
  ];

  return (
    <div className="w-full space-y-3" aria-label="PRISMIX Library Asset Rack">
      {slots.map((slot) => (
        <div
          key={slot.label}
          className={`${slot.stagger} ${PANEL_CLASS} flex items-center gap-3.5 px-4 py-3.5`}
        >
          <span className="h-7 w-1 shrink-0 rounded-full bg-[#C6AE73]" />
          <div className={`${INSET_ITEM_CLASS} flex h-9 w-9 shrink-0 items-center justify-center`}>
            {slot.icon}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#F5F5F5]">{slot.label}</p>
            <p className="truncate text-xs text-[#B0B0B0]">{slot.detail}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SyncTopologyVisual() {
  return (
    <div className="w-full space-y-3.5">
      <div className={`${PANEL_CLASS} p-4`}>
        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <div className={`${INSET_ITEM_CLASS} p-3 sm:p-3.5`}>
            <p className="text-sm font-semibold text-[#F5F5F5]">PRISMIX Studio</p>
            <p className="mt-0.5 text-xs text-[#B0B0B0]">Local workstation</p>
          </div>

          <div className="mx-auto flex w-24 flex-col items-center gap-2 sm:w-20 md:w-24" aria-hidden="true">
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <span className="oobe-packet-right absolute top-0 left-0 h-full w-6 rounded-full bg-[#C6AE73]" />
            </div>
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#5EA8B6]" />
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <span className="oobe-packet-left absolute top-0 left-0 h-full w-6 rounded-full bg-[#5EA8B6]" />
            </div>
          </div>

          <div className={`${INSET_ITEM_CLASS} p-3 sm:p-3.5 sm:text-right`}>
            <p className="text-sm font-semibold text-[#F5F5F5]">Cloud Recall</p>
            <p className="mt-0.5 text-xs text-[#B0B0B0]">Private vault</p>
          </div>
        </div>
      </div>

      <div className={`${PANEL_CLASS} border-[#22C55E]/35 p-4`}>
        <div className="flex items-center gap-2.5">
          <span className="oobe-dsp-pulse inline-block h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
          <span className="text-sm font-semibold text-[#F5F5F5]">
            AudioCore Real-Time DSP
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#B0B0B0]">
          Runs locally on your system with zero dependency on cloud availability.
        </p>
      </div>
    </div>
  );
}

export function DevicePairingVisual() {
  const steps = [
    {
      title: "Short-Lived Code",
      subtitle: "Single-use pairing code with 10-minute expiry",
      icon: <KeyRound className="h-4 w-4 text-[#C6AE73]" />,
      stagger: "oobe-stagger-1",
    },
    {
      title: "Browser Approval",
      subtitle: "Approve the connection from your Devices page",
      icon: <ShieldCheck className="h-4 w-4 text-[#C6AE73]" />,
      stagger: "oobe-stagger-2",
    },
    {
      title: "Revocable Device Token",
      subtitle: "Scoped per-device access without storing passwords",
      icon: <Radio className="h-4 w-4 text-[#22C55E]" />,
      stagger: "oobe-stagger-3",
    },
  ];

  return (
    <div className="w-full space-y-3">
      <div className={`${PANEL_CLASS} space-y-2 p-4`}>
        {steps.map((item, idx) => (
          <React.Fragment key={item.title}>
            <div
              className={`${item.stagger} ${INSET_ITEM_CLASS} flex items-center gap-3.5 px-3.5 py-3`}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#1A1A1A] bg-[#080808]">
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#F5F5F5]">{item.title}</p>
                <p className="text-xs text-[#B0B0B0]">{item.subtitle}</p>
              </div>
            </div>

            {idx < steps.length - 1 ? (
              <div className="flex justify-center" aria-hidden="true">
                <svg viewBox="0 0 12 18" className="h-3.5 w-3">
                  <line
                    x1="6"
                    y1="0"
                    x2="6"
                    y2="18"
                    stroke="#C6AE73"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    className="oobe-flow-line"
                  />
                </svg>
              </div>
            ) : null}
          </React.Fragment>
        ))}

        <div className="flex items-center justify-between gap-2 border-t border-[#1A1A1A] pt-3 text-xs text-[#B0B0B0]">
          <span className="inline-flex items-center gap-2">
            <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#5EA8B6]" />
            <span>HCU syncs via local PRISMIX Studio</span>
          </span>
          <span className="text-[#828282]">No device connected</span>
        </div>
      </div>
    </div>
  );
}

export function AccountSecurityVisual({
  mode = "register",
}: {
  mode?: "register" | "login";
}) {
  const isRegister = mode === "register";

  return (
    <div className="flex w-full items-center justify-center py-2 sm:py-4 md:py-6">
      <div
        key={mode}
        className="oobe-user-morph relative flex h-28 w-28 items-center justify-center rounded-full border border-[#1A1A1A] bg-[#080808]/95 shadow-[inset_1px_1px_0_rgba(255,255,255,0.045),inset_-1px_-1px_0_rgba(0,0,0,0.85),0_12px_32px_rgba(0,0,0,0.9)] sm:h-36 sm:w-36 md:h-48 md:w-48"
      >
        <svg
          viewBox="0 0 120 120"
          className="h-20 w-20 sm:h-28 sm:w-28 md:h-36 md:w-36"
          role="img"
          aria-label={isRegister ? "Create account" : "Sign in"}
        >
          {/* Outer subtle accent ring */}
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={isRegister ? "rgba(198, 174, 115, 0.34)" : "rgba(34, 197, 94, 0.34)"}
            strokeWidth="1.5"
            strokeDasharray="4 6"
            className="transition-all duration-500"
          />

          {/* User head */}
          <circle
            cx="56"
            cy="42"
            r="15"
            fill="none"
            stroke="#F5F5F5"
            strokeWidth="2.75"
            strokeLinecap="round"
            className="oobe-user-draw"
          />

          {/* User shoulders */}
          <path
            d="M 28 87 C 28 71, 40 62, 56 62 C 67 62, 76 66, 81 74"
            fill="none"
            stroke="#F5F5F5"
            strokeWidth="2.75"
            strokeLinecap="round"
            className="oobe-user-draw"
          />

          {/* Morphing action badge: + for Create Account, arrow-in for Sign In */}
          <g
            transform="translate(86, 82)"
            className="transition-transform duration-500 ease-out"
          >
            <circle
              cx="0"
              cy="0"
              r="14"
              fill="#121212"
              stroke={isRegister ? "#C6AE73" : "#22C55E"}
              strokeWidth="2"
              className="transition-colors duration-300"
            />

            {/* Plus icon (Create Account) */}
            <g
              style={{
                opacity: isRegister ? 1 : 0,
                transform: isRegister ? "scale(1) rotate(0deg)" : "scale(0.4) rotate(90deg)",
                transformOrigin: "center",
                transition: "opacity 280ms ease, transform 380ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <line
                x1="-5.5"
                y1="0"
                x2="5.5"
                y2="0"
                stroke="#C6AE73"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <line
                x1="0"
                y1="-5.5"
                x2="0"
                y2="5.5"
                stroke="#C6AE73"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>

            {/* Sign-in arrow icon (Sign In) */}
            <g
              style={{
                opacity: isRegister ? 0 : 1,
                transform: isRegister ? "scale(0.4) translateX(-4px)" : "scale(1) translateX(0px)",
                transformOrigin: "center",
                transition: "opacity 280ms ease, transform 380ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <line
                x1="-6"
                y1="0"
                x2="5"
                y2="0"
                stroke="#22C55E"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <polyline
                points="1,-4.5 5.5,0 1,4.5"
                fill="none"
                stroke="#22C55E"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}

export function CompletionCheckVisual() {
  return (
    <div
      className={`${PANEL_CLASS} flex w-full flex-col items-center justify-center px-6 py-9 text-center`}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <svg
          viewBox="0 0 100 100"
          className="h-28 w-28"
          role="img"
          aria-label="Account setup verified"
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="rgba(0, 213, 232, 0.28)"
            strokeWidth="1.25"
            strokeDasharray="3 5"
          />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="#22C55E"
            strokeWidth="3"
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            className="oobe-ring-draw"
          />
          <path
            d="M 33 51 L 45 63 L 68 39"
            fill="none"
            stroke="#22C55E"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="oobe-check-draw"
          />
        </svg>
      </div>

      <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#22C55E]/35 bg-[#0A130D] px-4 py-1.5">
        <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
        <span className="text-xs font-medium text-[#BBF7D0]">
          Session verified and ready
        </span>
      </div>
    </div>
  );
}
