import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { sha256Hex } from "@/lib/security/crypto";
import { sanitizeFilename } from "@/lib/security/file-validation";
import {
  buildDefaultSceneConfig,
  prismixSceneConfigSchema,
  sceneCreateSchema,
} from "@/lib/prismix/schemas";

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.db
    .from("scenes")
    .select("*, file_metadata!inner(id, folder_id, is_trashed, size_bytes, updated_at)")
    .eq("owner_id", auth.ctx.userId)
    .eq("file_metadata.is_trashed", false)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ scenes: data ?? [] });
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

  const parsed = sceneCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid scene payload." },
      { status: 400 },
    );
  }

  const configToStore =
    parsed.data.config_json ?? buildDefaultSceneConfig(parsed.data.channel_count);

  const validStructured = prismixSceneConfigSchema.safeParse(configToStore);
  const channelCount = validStructured.success
    ? validStructured.data.channels.length
    : parsed.data.channel_count;

  const serialized = JSON.stringify(configToStore, null, 2);
  const sizeBytes = Buffer.byteLength(serialized, "utf8");
  const checksum = sha256Hex(serialized);
  const fileId = crypto.randomUUID();
  const safeName = sanitizeFilename(`${parsed.data.name}.json`);

  const { data: fileRow, error: fileErr } = await auth.ctx.db
    .from("file_metadata")
    .insert({
      id: fileId,
      owner_id: auth.ctx.userId,
      folder_id: parsed.data.folder_id,
      name: safeName,
      item_type: "scene",
      category: "scene",
      mime_type: "application/json",
      extension: ".json",
      size_bytes: sizeBytes,
      sha256: checksum,
      device_compatibility: parsed.data.device_compatibility,
      schema_version: parsed.data.schema_version,
      version: 1,
      metadata_json: {
        channel_count: channelCount,
        sample_rate: parsed.data.sample_rate,
        generic_container: !validStructured.success,
      },
    })
    .select("*")
    .single();

  if (fileErr || !fileRow) {
    return NextResponse.json(
      { error: fileErr?.message || "Failed to create scene file metadata." },
      { status: 500 },
    );
  }

  const { data: scene, error: sceneErr } = await auth.ctx.db
    .from("scenes")
    .insert({
      owner_id: auth.ctx.userId,
      file_id: fileRow.id,
      name: parsed.data.name,
      description: parsed.data.description,
      schema_version: parsed.data.schema_version,
      current_version: 1,
      channel_count: channelCount,
      aux_count: parsed.data.aux_count,
      sample_rate: parsed.data.sample_rate,
      config_json: configToStore,
      device_compatibility: parsed.data.device_compatibility,
    })
    .select("*")
    .single();

  if (sceneErr || !scene) {
    await auth.ctx.db.from("file_metadata").delete().eq("id", fileRow.id);
    return NextResponse.json(
      { error: sceneErr?.message || "Failed to create scene." },
      { status: 500 },
    );
  }

  await auth.ctx.db.from("scene_versions").insert({
    scene_id: scene.id,
    owner_id: auth.ctx.userId,
    version_number: 1,
    schema_version: parsed.data.schema_version,
    sha256: checksum,
    config_json: configToStore,
    change_note: parsed.data.change_note,
    source_device_id: auth.ctx.deviceId,
  });

  return NextResponse.json({ scene, file: fileRow }, { status: 201 });
}
