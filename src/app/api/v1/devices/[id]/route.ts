import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";

const deviceUpdateSchema = z.object({
  device_name: z.string().trim().min(1).max(120).optional(),
  firmware_version: z.string().max(64).optional(),
  software_version: z.string().max(64).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = deviceUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid device update." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.ctx.db
    .from("devices")
    .update(parsed.data)
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .select(
      "id, owner_id, device_name, device_type, hardware_id, firmware_version, software_version, token_prefix, status, last_sync_at, registered_at, revoked_at, updated_at",
    )
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Device not found." }, { status: 404 });

  return NextResponse.json({ device: data });
}

/**
 * Revokes a paired device's bearer credentials immediately (status = 'revoked').
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { id } = await context.params;
  const now = new Date().toISOString();

  const { data, error } = await auth.ctx.db
    .from("devices")
    .update({ status: "revoked", revoked_at: now })
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .select("id, device_name, status, revoked_at")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Device not found." }, { status: 404 });

  await auth.ctx.db.from("audit_logs").insert({
    user_id: auth.ctx.userId,
    actor_type: auth.ctx.authType === "device" ? "device" : "user",
    action: "device.revoked",
    resource_type: "device",
    resource_id: id,
    metadata: { device_name: data.device_name },
  });

  return NextResponse.json({ revoked: true, device: data });
}
