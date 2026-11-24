import { NextRequest, NextResponse } from "next/server";
import { pairingExchangeSchema } from "@/lib/prismix/schemas";
import {
  checkRateLimit,
  generateDeviceBearerToken,
  hashSecret,
  timingSafeEqualHex,
} from "@/lib/security/crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = pairingExchangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid exchange request." },
      { status: 400 },
    );
  }

  const rl = checkRateLimit(`pairing-exchange:${parsed.data.session_id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many exchange attempts.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase service key missing." }, { status: 503 });
  }

  const { data: session, error } = await admin
    .from("device_pairing_sessions")
    .select("*")
    .eq("id", parsed.data.session_id)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!session) return NextResponse.json({ error: "Pairing session not found." }, { status: 404 });

  const providedHash = hashSecret(parsed.data.exchange_secret);
  if (!timingSafeEqualHex(providedHash, session.exchange_secret_hash)) {
    return NextResponse.json({ error: "Invalid exchange secret." }, { status: 403 });
  }

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "Pairing session expired.", status: "expired" }, { status: 410 });
  }

  if (session.status === "pending") {
    return NextResponse.json({ status: "pending" }, { status: 202 });
  }

  if (session.status === "denied") {
    return NextResponse.json({ status: "denied", error: "Pairing was denied by user." }, { status: 403 });
  }

  if (session.status === "exchanged") {
    return NextResponse.json(
      { error: "Pairing session already exchanged (single-use)." },
      { status: 409 },
    );
  }

  if (session.status !== "approved" || !session.approved_device_id) {
    return NextResponse.json({ error: "Pairing session is not approved." }, { status: 400 });
  }

  // Single-use claim: rotate session to 'exchanged' atomically before issuing token
  const { data: claimed, error: claimErr } = await admin
    .from("device_pairing_sessions")
    .update({ status: "exchanged" })
    .eq("id", session.id)
    .eq("status", "approved")
    .select("id")
    .maybeSingle();

  if (claimErr || !claimed) {
    return NextResponse.json({ error: "Pairing session already claimed." }, { status: 409 });
  }

  const credential = generateDeviceBearerToken();
  const { error: devUpdErr } = await admin
    .from("devices")
    .update({
      token_hash: credential.hash,
      token_prefix: credential.prefix,
      last_sync_at: new Date().toISOString(),
    })
    .eq("id", session.approved_device_id);

  if (devUpdErr) {
    return NextResponse.json({ error: devUpdErr.message }, { status: 500 });
  }

  return NextResponse.json({
    status: "exchanged",
    device_id: session.approved_device_id,
    device_token: credential.token,
    token_prefix: credential.prefix,
    warning: "Store this device_token securely on the device host. It will not be shown again.",
  });
}
