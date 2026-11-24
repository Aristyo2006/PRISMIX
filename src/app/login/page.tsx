"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { AuthForm } from "@/components/ui/AuthForm";

function LoginView() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const error = searchParams.get("error");
  const message = searchParams.get("message");

  return (
    <AuthSplitLayout variant="login">
      <AuthForm
        mode="login"
        redirectAfterAuth={nextPath}
        initialError={error}
        initialInfo={message}
      />
    </AuthSplitLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
      <LoginView />
    </Suspense>
  );
}
