import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { sha256Hex } from "@/lib/security/crypto";
import { sanitizeFilename } from "@/lib/security/file-validation";
import { prismixSceneConfigSchema } from "@/lib/prismix/schemas";

const sceneUpdateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  sample_rate: z
    .union([z.literal(44100), z.literal(48000), z.literal(88200), z.literal(96000)])
    .optional(),
  device_compatibility: z.array(z.string().min(1).max(64)).min(1).optional(),
  config_json: z.record(z.string(), z.unknown()).optional(),
  change_note: z.string().max(300).optional().default("Updated via Cloud"),
  expected_version: z.number().int().min(1).optional(),
  restore_version: z.number().int().min(1).optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { id } = await context.params;
  const [{ data: scene, error }, { data: versions }] = await Promise.all([
    auth.ctx.db.from("scenes").select("*").eq("id", id).maybeSingle(),
    auth.ctx.db
      .from("scene_versions")
      .select("id, scene_id, version_number, schema_version, sha256, change_note, source_device_id, created_at")
      .eq("scene_id", id)
      .order("version_number", { ascending: false }),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!scene) {
    return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  }

  return NextResponse.json({ scene, versions: versions ?? [] });
}

async function handleSceneUpdate(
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

  const parsed = sceneUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid scene update." },
      { status: 400 },
    );
  }

  const { data: existing, error: fetchErr } = await auth.ctx.db
    .from("scenes")
    .select("*")
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  }

  if (
    parsed.data.expected_version !== undefined &&
    parsed.data.expected_version !== existing.current_version
  ) {
    return NextResponse.json(
      {
        error: "Scene version conflict detected.",
        code: "VERSION_CONFLICT",
        cloud_version: existing.current_version,
        expected_version: parsed.data.expected_version,
      },
      { status: 409 },
    );
  }

  let nextConfig = parsed.data.config_json ?? existing.config_json;
  let changeNote = parsed.data.change_note;

  if (parsed.data.restore_version !== undefined) {
    const { data: targetVer } = await auth.ctx.db
      .from("scene_versions")
      .select("config_json")
      .eq("scene_id", id)
      .eq("owner_id", auth.ctx.userId)
      .eq("version_number", parsed.data.restore_version)
      .maybeSingle();
    if (!targetVer) {
      return NextResponse.json({ error: "Requested version not found." }, { status: 404 });
    }
    nextConfig = targetVer.config_json;
    changeNote = `Restored from v${parsed.data.restore_version}`;
  }

  const nextVersion = existing.current_version + 1;
  const serialized = JSON.stringify(nextConfig ?? {}, null, 2);
  const checksum = sha256Hex(serialized);
  const sizeBytes = Buffer.byteLength(serialized, "utf8");
  const structuredCheck = prismixSceneConfigSchema.safeParse(nextConfig);
  const nextChannels = structuredCheck.success
    ? structuredCheck.data.channels.length
    : existing.channel_count;

  const { data: updated, error: updErr } = await auth.ctx.db
    .from("scenes")
    .update({
      name: parsed.data.name ?? existing.name,
      description: parsed.data.description ?? existing.description,
      sample_rate: parsed.data.sample_rate ?? existing.sample_rate,
      device_compatibility: parsed.data.device_compatibility ?? existing.device_compatibility,
      config_json: nextConfig,
      channel_count: nextChannels,
      current_version: nextVersion,
    })
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .select("*")
    .single();

  if (updErr || !updated) {
    return NextResponse.json({ error: updErr?.message || "Update failed." }, { status: 500 });
  }

  if (existing.file_id) {
    await auth.ctx.db
      .from("file_metadata")
      .update({
        name: sanitizeFilename(`${updated.name}.json`),
        size_bytes: sizeBytes,
        sha256: checksum,
        version: nextVersion,
        device_compatibility: updated.device_compatibility,
      })
      .eq("id", existing.file_id)
      .eq("owner_id", auth.ctx.userId);
  }

  await auth.ctx.db.from("scene_versions").insert({
    scene_id: id,
    owner_id: auth.ctx.userId,
    version_number: nextVersion,
    schema_version: updated.schema_version,
    sha256: checksum,
    config_json: nextConfig,
    change_note: changeNote,
    source_device_id: auth.ctx.deviceId,
  });

  return NextResponse.json({ scene: updated });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handleSceneUpdate(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handleSceneUpdate(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { id } = await context.params;
  const { data: scene } = await auth.ctx.db
    .from("scenes")
    .select("id, file_id")
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (!scene) {
    return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  }

  if (scene.file_id) {
    await auth.ctx.db
      .from("file_metadata")
      .update({ is_trashed: true, trashed_at: new Date().toISOString() })
      .eq("id", scene.file_id)
      .eq("owner_id", auth.ctx.userId);
  } else {
    await auth.ctx.db
      .from("scenes")
      .delete()
      .eq("id", id)
      .eq("owner_id", auth.ctx.userId);
  }

  return NextResponse.json({ trashed: true });
}
