import { NextRequest, NextResponse } from "next/server";
import { getPublicSupabaseConfig } from "@/lib/env";
import { pairingInitSchema } from "@/lib/prismix/schemas";
import {
  checkRateLimit,
  generateOpaqueSecret,
  generatePairingCode,
  hashSecret,
  sha256Hex,
} from "@/lib/security/crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const PAIRING_TTL_SECONDS = 600; // 10 minutes

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const rl = checkRateLimit(`pairing-init:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: "Too many pairing requests. Retry later.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = pairingInitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pairing request." },
      { status: 400 },
    );
  }

  const admin = getSupabaseAdminClient();
  const cfg = getPublicSupabaseConfig();
  if (!admin || !cfg) {
    return NextResponse.json(
      {
        error: "Server-side Supabase configuration is required for device pairing.",
        code: "SERVICE_UNCONFIGURED",
      },
      { status: 503 },
    );
  }

  const pairingCode = generatePairingCode();
  const exchangeSecret = generateOpaqueSecret(32);
  const expiresAt = new Date(Date.now() + PAIRING_TTL_SECONDS * 1000).toISOString();

  const { data: session, error } = await admin
    .from("device_pairing_sessions")
    .insert({
      pairing_code_hash: hashSecret(pairingCode),
      pairing_code_hint: pairingCode.slice(-4),
      device_name: parsed.data.device_name,
      device_type: parsed.data.device_type,
      hardware_id: parsed.data.hardware_id ?? null,
      firmware_version: parsed.data.firmware_version,
      software_version: parsed.data.software_version,
      requested_ip_hash: sha256Hex(ip),
      status: "pending",
      exchange_secret_hash: hashSecret(exchangeSecret),
      expires_at: expiresAt,
    })
    .select("id, expires_at")
    .single();

  if (error || !session) {
    return NextResponse.json(
      { error: error?.message || "Failed to initialize pairing session." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      session_id: session.id,
      pairing_code: pairingCode,
      exchange_secret: exchangeSecret,
      verification_url: `${cfg.appUrl}/devices?code=${encodeURIComponent(pairingCode)}`,
      expires_at: session.expires_at,
      expires_in_seconds: PAIRING_TTL_SECONDS,
    },
    { status: 201 },
  );
}
