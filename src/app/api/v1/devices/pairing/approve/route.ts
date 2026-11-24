import { NextRequest, NextResponse } from "next/server";
import { pairingApproveSchema } from "@/lib/prismix/schemas";
import {
  checkRateLimit,
  hashSecret,
  normalizePairingCode,
} from "@/lib/security/crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedSession } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const { user, configured } = await getAuthenticatedSession();
  if (!configured) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rl = checkRateLimit(`pairing-approve:${user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many pairing attempts. Wait before retrying.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = pairingApproveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pairing approval request." },
      { status: 400 },
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server-side SUPABASE_SERVICE_ROLE_KEY is required." },
      { status: 503 },
    );
  }

  const normalizedCode = normalizePairingCode(parsed.data.pairing_code);
  const codeHash = hashSecret(normalizedCode);

  const { data: session, error: findErr } = await admin
    .from("device_pairing_sessions")
    .select("*")
    .eq("pairing_code_hash", codeHash)
    .maybeSingle();

  if (findErr) {
    return NextResponse.json({ error: findErr.message }, { status: 500 });
  }
  if (!session) {
    return NextResponse.json({ error: "Pairing code not found." }, { status: 404 });
  }
  if (session.status !== "pending") {
    return NextResponse.json(
      { error: `Pairing code is already ${session.status}.` },
      { status: 409 },
    );
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await admin
      .from("device_pairing_sessions")
      .update({ status: "expired" })
      .eq("id", session.id);
    return NextResponse.json({ error: "Pairing code has expired." }, { status: 410 });
  }

  if (parsed.data.action === "deny") {
    await admin
      .from("device_pairing_sessions")
      .update({ status: "denied", approved_by: user.id })
      .eq("id", session.id);
    return NextResponse.json({ status: "denied" });
  }

  // Device row created upon approval; exchange endpoint issues & returns the raw revocable bearer token once.
  const { data: device, error: devErr } = await admin
    .from("devices")
    .insert({
      owner_id: user.id,
      device_name: session.device_name,
      device_type: session.device_type,
      hardware_id: session.hardware_id,
      firmware_version: session.firmware_version,
      software_version: session.software_version,
      token_hash: hashSecret(`pending:${session.id}:${Date.now()}`),
      token_prefix: "pmx_pending",
      status: "active",
    })
    .select(
      "id, owner_id, device_name, device_type, hardware_id, firmware_version, software_version, status, registered_at",
    )
    .single();

  if (devErr || !device) {
    return NextResponse.json(
      { error: devErr?.message || "Failed to register device." },
      { status: 500 },
    );
  }

  const { error: updErr } = await admin
    .from("device_pairing_sessions")
    .update({
      status: "approved",
      approved_by: user.id,
      approved_device_id: device.id,
      approved_at: new Date().toISOString(),
    })
    .eq("id", session.id)
    .eq("status", "pending");

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  await admin.from("audit_logs").insert({
    user_id: user.id,
    actor_type: "user",
    action: "device.pairing_approved",
    resource_type: "device",
    resource_id: device.id,
    metadata: {
      device_name: device.device_name,
      device_type: device.device_type,
    },
  });

  return NextResponse.json({ status: "approved", device });
}
