"use client";

import React from "react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { AuthForm } from "@/components/ui/AuthForm";

export default function RegisterPage() {
  return (
    <AuthSplitLayout variant="register">
      <AuthForm mode="register" redirectAfterAuth="/library" />
    </AuthSplitLayout>
  );
}
