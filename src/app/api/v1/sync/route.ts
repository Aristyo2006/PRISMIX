import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { computeSyncState } from "@/lib/prismix/sync";
import { resolveApiAuth } from "@/lib/security/api-auth";

const syncReportSchema = z.object({
  device_id: z.string().uuid().optional(),
  resource_type: z.enum(["scene", "preset", "fx", "nam"]),
  resource_id: z.string().uuid(),
  local_version: z.number().int().min(0),
  cloud_version: z.number().int().min(0),
  local_sha256: z.string().max(128).nullable().optional().default(null),
  cloud_sha256: z.string().max(128).nullable().optional().default(null),
  resolution: z
    .enum(["keep_local", "keep_cloud", "keep_both", "manual_pending"])
    .optional(),
  force_state: z
    .enum([
      "synced",
      "local_newer",
      "cloud_newer",
      "both_modified",
      "upload_pending",
      "download_pending",
      "failed",
    ])
    .optional(),
  error_message: z.string().max(400).nullable().optional().default(null),
});

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.db
    .from("sync_records")
    .select("*, devices(device_name, device_type, status)")
    .eq("owner_id", auth.ctx.userId)
    .order("updated_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ sync_records: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = syncReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid sync payload." },
      { status: 400 },
    );
  }

  const targetDeviceId = auth.ctx.deviceId ?? parsed.data.device_id;
  if (!targetDeviceId) {
    return NextResponse.json(
      { error: "device_id is required when reporting sync state from a browser session." },
      { status: 400 },
    );
  }

  const { data: device } = await auth.ctx.db
    .from("devices")
    .select("id, status")
    .eq("id", targetDeviceId)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (!device) {
    return NextResponse.json({ error: "Device not found." }, { status: 404 });
  }
  if (device.status === "revoked") {
    return NextResponse.json({ error: "Device is revoked." }, { status: 403 });
  }

  const computedState =
    parsed.data.force_state ??
    computeSyncState({
      localVersion: parsed.data.local_version,
      cloudVersion: parsed.data.cloud_version,
      localSha: parsed.data.local_sha256,
      cloudSha: parsed.data.cloud_sha256,
    });

  const resolvedState =
    parsed.data.resolution && parsed.data.resolution !== "manual_pending"
      ? "synced"
      : computedState;

  const { data: record, error } = await auth.ctx.db
    .from("sync_records")
    .upsert(
      {
        owner_id: auth.ctx.userId,
        device_id: targetDeviceId,
        resource_type: parsed.data.resource_type,
        resource_id: parsed.data.resource_id,
        local_version: parsed.data.local_version,
        cloud_version: parsed.data.cloud_version,
        local_sha256: parsed.data.local_sha256,
        cloud_sha256: parsed.data.cloud_sha256,
        sync_state: resolvedState,
        conflict_resolution: parsed.data.resolution ?? null,
        error_message: parsed.data.error_message,
        last_attempt_at: new Date().toISOString(),
      },
      { onConflict: "device_id,resource_type,resource_id" },
    )
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await auth.ctx.db
    .from("devices")
    .update({ last_sync_at: new Date().toISOString() })
    .eq("id", targetDeviceId)
    .eq("owner_id", auth.ctx.userId);

  return NextResponse.json({ sync_record: record });
}
