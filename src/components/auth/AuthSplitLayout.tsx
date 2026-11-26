"use client";

import React from "react";
import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

type AuthVariant = "login" | "register" | "forgot" | "reset";

interface AuthSplitLayoutProps {
  variant: AuthVariant;
  children: React.ReactNode;
}

const VARIANT_COPY: Record<
  AuthVariant,
  {
    headline: string;
    description: string;
  }
> = {
  login: {
    headline: "Your studio library, ready for recall.",
    description:
      "Access your PRISMIX scenes, channel presets, FX metadata, NAM models, and paired workstations from one private workspace.",
  },
  register: {
    headline: "Build your private PRISMIX library.",
    description:
      "Organize mixer configurations, sync presets across PRISMIX Studio workstations, and keep live audio processing completely local.",
  },
  forgot: {
    headline: "Recover access to your account.",
    description:
      "Request a secure password recovery link to restore access to your PRISMIX Cloud Recall workspace.",
  },
  reset: {
    headline: "Update your account password.",
    description:
      "Choose a strong new password to protect your PRISMIX scenes, presets, and paired studio devices.",
  },
};

export function AuthSplitLayout({ variant, children }: AuthSplitLayoutProps) {
  const copy = VARIANT_COPY[variant];

  return (
    <div className="grid min-h-dvh w-full grid-cols-1 overflow-x-clip bg-[var(--background)] text-[var(--text-primary)] lg:grid-cols-12">
      {/* Left Brand & Studio Stage — desktop only so mobile jumps straight to the form */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[var(--oobe-stage-bg)] px-14 py-12 text-[#F5F5F5] lg:col-span-6 lg:flex lg:min-h-dvh">
        {/* Official PRISMIX console background preserved intact */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/oobe-background.jpg"
          alt=""
          aria-hidden="true"
          className="oobe-backdrop-drift pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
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

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            href="/welcome"
            aria-label="PRISMIX Cloud Recall home"
            className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
          >
            <BrandMark size="lg" transparent />
          </Link>
        </div>

        {/* Center Brand Headline & Description */}
        <div className="relative z-10 my-auto max-w-lg py-10">
          <h2 className="oobe-stagger-1 text-4xl font-semibold leading-[1.15] tracking-tight text-[#F5F5F5]">
            {copy.headline}
          </h2>
          <p className="oobe-stagger-2 mt-3 max-w-md text-base leading-relaxed text-[#B8BAB2]">
            {copy.description}
          </p>
        </div>

        <div className="h-5" aria-hidden="true" />
      </aside>

      {/* Right Authentication Panel */}
      <main className="flex flex-col justify-between bg-[var(--oobe-foreground-bg)] px-4 py-4 sm:px-8 sm:py-6 lg:col-span-6 lg:min-h-dvh lg:border-l lg:border-[var(--border-subtle)] lg:px-14 lg:py-10">
        <header className="flex items-center justify-between gap-3">
          <Link
            href="/welcome"
            aria-label="PRISMIX Cloud Recall home"
            className="inline-flex items-center rounded-md lg:hidden"
          >
            <BrandMark size="sm" altText="" />
          </Link>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <section className="my-auto flex w-full items-center justify-center py-4 sm:py-6 lg:py-8">
          <div className="neu-raised oobe-auth-morph w-full max-w-[440px] rounded-xl p-5 sm:p-8">
            {children}
          </div>
        </section>

        <div className="hidden h-5 lg:block" aria-hidden="true" />
      </main>
    </div>
  );
}
