import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { sha256Hex } from "@/lib/security/crypto";
import { sanitizeFilename } from "@/lib/security/file-validation";
import {
  dynamicsPresetParamsSchema,
  eqPresetParamsSchema,
  geqPresetParamsSchema,
  presetCreateSchema,
} from "@/lib/prismix/schemas";

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const presetType = request.nextUrl.searchParams.get("preset_type");
  let query = auth.ctx.db
    .from("presets")
    .select("*, file_metadata!inner(id, folder_id, is_trashed, size_bytes, updated_at)")
    .eq("owner_id", auth.ctx.userId)
    .eq("file_metadata.is_trashed", false)
    .order("updated_at", { ascending: false });

  if (presetType && presetType !== "all") {
    query = query.eq("preset_type", presetType);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ presets: data ?? [] });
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

  const parsed = presetCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid preset payload." },
      { status: 400 },
    );
  }

  // Validate known parameter schemas strictly
  if (parsed.data.preset_type === "eq") {
    const check = eqPresetParamsSchema.safeParse(parsed.data.parameters_json);
    if (!check.success) {
      return NextResponse.json(
        { error: `Invalid EQ preset parameters: ${check.error.issues[0]?.message}` },
        { status: 400 },
      );
    }
  } else if (parsed.data.preset_type === "geq") {
    const check = geqPresetParamsSchema.safeParse(parsed.data.parameters_json);
    if (!check.success) {
      return NextResponse.json(
        { error: `Invalid 31-band GEQ preset parameters: ${check.error.issues[0]?.message}` },
        { status: 400 },
      );
    }
  } else if (parsed.data.preset_type === "dynamics") {
    const check = dynamicsPresetParamsSchema.safeParse(parsed.data.parameters_json);
    if (!check.success) {
      return NextResponse.json(
        { error: `Invalid Dynamics preset parameters: ${check.error.issues[0]?.message}` },
        { status: 400 },
      );
    }
  }

  const serialized = JSON.stringify(parsed.data.parameters_json, null, 2);
  const checksum = sha256Hex(serialized);
  const sizeBytes = Buffer.byteLength(serialized, "utf8");
  const fileId = crypto.randomUUID();
  const safeName = sanitizeFilename(`${parsed.data.name}.preset.json`);

  const { data: fileRow, error: fileErr } = await auth.ctx.db
    .from("file_metadata")
    .insert({
      id: fileId,
      owner_id: auth.ctx.userId,
      folder_id: parsed.data.folder_id,
      name: safeName,
      item_type: "preset",
      category: parsed.data.preset_type,
      mime_type: "application/json",
      extension: ".json",
      size_bytes: sizeBytes,
      sha256: checksum,
      device_compatibility: parsed.data.device_compatibility,
      schema_version: parsed.data.schema_version,
      version: 1,
    })
    .select("*")
    .single();

  if (fileErr || !fileRow) {
    return NextResponse.json(
      { error: fileErr?.message || "Failed to create preset metadata." },
      { status: 500 },
    );
  }

  const { data: preset, error: presetErr } = await auth.ctx.db
    .from("presets")
    .insert({
      owner_id: auth.ctx.userId,
      file_id: fileRow.id,
      name: parsed.data.name,
      preset_type: parsed.data.preset_type,
      author: parsed.data.author,
      description: parsed.data.description,
      schema_version: parsed.data.schema_version,
      version: 1,
      parameters_json: parsed.data.parameters_json,
      device_compatibility: parsed.data.device_compatibility,
    })
    .select("*")
    .single();

  if (presetErr || !preset) {
    await auth.ctx.db.from("file_metadata").delete().eq("id", fileRow.id);
    return NextResponse.json(
      { error: presetErr?.message || "Failed to save preset." },
      { status: 500 },
    );
  }

  return NextResponse.json({ preset, file: fileRow }, { status: 201 });
}
