import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { sha256Hex } from "@/lib/security/crypto";
import {
  buildStorageObjectPath,
  validateUploadBuffer,
} from "@/lib/security/file-validation";
import { parseNamJson } from "@/lib/prismix/nam-parser";
import { prismixSceneConfigSchema } from "@/lib/prismix/schemas";
import type { ItemType } from "@/types/database";

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const sp = request.nextUrl.searchParams;
  const trashed = sp.get("trashed") === "true";
  const folderId = sp.get("folder_id");
  const itemType = sp.get("item_type");
  const category = sp.get("category");
  const compatibility = sp.get("compatibility");
  const q = sp.get("q")?.trim();
  const dateFrom = sp.get("date_from");
  const sort = sp.get("sort") || "updated_at";
  const order = sp.get("order") === "asc";

  const sortCol =
    sort === "name" || sort === "created_at" || sort === "item_type" || sort === "size_bytes"
      ? sort
      : "updated_at";

  let query = auth.ctx.db
    .from("file_metadata")
    .select("*")
    .eq("owner_id", auth.ctx.userId)
    .eq("is_trashed", trashed)
    .order(sortCol, { ascending: order });

  if (folderId === "root") {
    query = query.is("folder_id", null);
  } else if (folderId) {
    query = query.eq("folder_id", folderId);
  }

  if (itemType && itemType !== "all") {
    query = query.eq("item_type", itemType);
  }

  if (category && category !== "all") {
    query = query.eq("category", category);
  }

  if (compatibility && compatibility !== "all") {
    query = query.contains("device_compatibility", [compatibility]);
  }

  if (dateFrom) {
    query = query.gte("updated_at", dateFrom);
  }

  if (q) {
    query = query.ilike("name", `%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ files: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data upload." }, { status: 400 });
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json({ error: "Missing uploaded file field." }, { status: 400 });
  }

  const folderIdRaw = formData.get("folder_id");
  const folderId =
    typeof folderIdRaw === "string" && folderIdRaw.trim().length > 0 ? folderIdRaw.trim() : null;

  const requestedTypeRaw = formData.get("item_type");
  const requestedType =
    typeof requestedTypeRaw === "string" &&
    ["scene", "preset", "fx", "nam", "artwork", "other"].includes(requestedTypeRaw)
      ? (requestedTypeRaw as ItemType)
      : undefined;

  const bytes = new Uint8Array(await fileEntry.arrayBuffer());
  const validation = validateUploadBuffer(fileEntry.name, bytes, requestedType);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  if (folderId) {
    const { data: folder } = await auth.ctx.db
      .from("folders")
      .select("id")
      .eq("id", folderId)
      .eq("owner_id", auth.ctx.userId)
      .eq("is_trashed", false)
      .maybeSingle();
    if (!folder) {
      return NextResponse.json({ error: "Target folder not found." }, { status: 404 });
    }
  }

  const fileId = crypto.randomUUID();
  const storagePath = buildStorageObjectPath(
    auth.ctx.userId,
    validation.data.itemType,
    fileId,
    validation.data.safeName,
  );
  const checksum = sha256Hex(Buffer.from(bytes));

  // Upload to private Supabase Storage bucket FIRST, with compensating delete if DB insert fails
  const { error: uploadErr } = await auth.ctx.db.storage
    .from("prismix-vault")
    .upload(storagePath, bytes, {
      contentType: validation.data.canonicalMime,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Storage upload failed: ${uploadErr.message}` },
      { status: 500 },
    );
  }

  const extraMeta: Record<string, unknown> = {};
  let parsedSceneConfig: Record<string, unknown> | null = null;
  let namMeta: ReturnType<typeof parseNamJson> | null = null;

  if (validation.data.extension === ".nam") {
    const text = new TextDecoder("utf-8").decode(bytes);
    namMeta = parseNamJson(text);
    extraMeta.nam = namMeta;
  } else if (validation.data.extension === ".json" && validation.data.itemType === "scene") {
    try {
      const parsedJson = JSON.parse(new TextDecoder("utf-8").decode(bytes));
      const sceneCheck = prismixSceneConfigSchema.safeParse(parsedJson);
      if (sceneCheck.success) {
        parsedSceneConfig = parsedJson;
        extraMeta.channel_count = sceneCheck.data.channels.length;
        extraMeta.schema_version = sceneCheck.data.schema_version;
      } else {
        parsedSceneConfig =
          parsedJson && typeof parsedJson === "object" && !Array.isArray(parsedJson)
            ? parsedJson
            : { raw: parsedJson };
        extraMeta.generic_container = true;
      }
    } catch {
      // Already validated as JSON
    }
  }

  const { data: fileRow, error: dbErr } = await auth.ctx.db
    .from("file_metadata")
    .insert({
      id: fileId,
      owner_id: auth.ctx.userId,
      folder_id: folderId,
      name: validation.data.safeName,
      item_type: validation.data.itemType,
      category: validation.data.category,
      mime_type: validation.data.canonicalMime,
      extension: validation.data.extension,
      size_bytes: validation.data.sizeBytes,
      sha256: checksum,
      storage_bucket: "prismix-vault",
      storage_path: storagePath,
      device_compatibility: ["PRISMIX Studio"],
      metadata_json: extraMeta,
    })
    .select("*")
    .single();

  if (dbErr || !fileRow) {
    await auth.ctx.db.storage.from("prismix-vault").remove([storagePath]);
    return NextResponse.json(
      { error: dbErr?.message || "Failed to record file metadata." },
      { status: 500 },
    );
  }

  // Provision domain asset row for NAM or Scene uploads
  if (validation.data.itemType === "nam" && namMeta) {
    await auth.ctx.db.from("nam_assets").insert({
      owner_id: auth.ctx.userId,
      file_id: fileRow.id,
      name: validation.data.safeName.replace(/\.nam$/i, ""),
      author: (formData.get("author") as string) || "",
      description: (formData.get("description") as string) || "",
      source_name: "upload",
      license_type: (formData.get("license_type") as string) || "user-uploaded",
      model_version: namMeta.version,
      architecture: namMeta.architecture,
      sample_rate: namMeta.sample_rate,
      estimated_mflops: namMeta.estimated_mflops,
      meets_realtime_budget: namMeta.meets_realtime_budget,
      validation_error: namMeta.validation_error,
      compatibility: namMeta.meets_realtime_budget
        ? ["PRISMIX Studio", "PRISMIX-HCU"]
        : ["PRISMIX Studio (Over S905X Budget)"],
    });
  } else if (validation.data.itemType === "scene" && parsedSceneConfig) {
    const channelCount = Array.isArray(parsedSceneConfig.channels)
      ? Math.min(32, parsedSceneConfig.channels.length)
      : 0;
    const { data: sceneRow } = await auth.ctx.db
      .from("scenes")
      .insert({
        owner_id: auth.ctx.userId,
        file_id: fileRow.id,
        name: validation.data.safeName.replace(/\.(json|cfg)$/i, ""),
        schema_version:
          typeof parsedSceneConfig.schema_version === "number"
            ? parsedSceneConfig.schema_version
            : 1,
        current_version: 1,
        channel_count: channelCount,
        config_json: parsedSceneConfig,
      })
      .select("id")
      .single();

    if (sceneRow) {
      await auth.ctx.db.from("scene_versions").insert({
        scene_id: sceneRow.id,
        owner_id: auth.ctx.userId,
        version_number: 1,
        schema_version: 1,
        sha256: checksum,
        storage_path: storagePath,
        config_json: parsedSceneConfig,
        change_note: "Uploaded file",
        source_device_id: auth.ctx.deviceId,
      });
    }
  }

  return NextResponse.json({ file: fileRow }, { status: 201 });
}
