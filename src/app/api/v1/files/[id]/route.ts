import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { sanitizeFilename } from "@/lib/security/file-validation";

const updateFileSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  folder_id: z.string().uuid().nullable().optional(),
  category: z.string().trim().min(1).max(64).optional(),
  device_compatibility: z.array(z.string().min(1).max(64)).optional(),
  is_trashed: z.boolean().optional(),
  action: z.enum(["duplicate"]).optional(),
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
  const { data: file, error } = await auth.ctx.db
    .from("file_metadata")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  return NextResponse.json({ file });
}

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

  const parsed = updateFileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 },
    );
  }

  if (parsed.data.action === "duplicate") {
    const { data: source } = await auth.ctx.db
      .from("file_metadata")
      .select("*")
      .eq("id", id)
      .eq("owner_id", auth.ctx.userId)
      .maybeSingle();

    if (!source) {
      return NextResponse.json({ error: "Source file not found." }, { status: 404 });
    }

    const copyId = crypto.randomUUID();
    const copyName = sanitizeFilename(`Copy of ${source.name}`);
    let copyStoragePath: string | null = null;

    if (source.storage_path) {
      copyStoragePath = `${auth.ctx.userId}/${source.item_type}/${copyId}/${copyName}`;
      const { error: copyErr } = await auth.ctx.db.storage
        .from(source.storage_bucket || "prismix-vault")
        .copy(source.storage_path, copyStoragePath);

      if (copyErr) {
        return NextResponse.json(
          { error: `Failed to copy binary asset: ${copyErr.message}` },
          { status: 500 },
        );
      }
    }

    const { data: duplicated, error: dupErr } = await auth.ctx.db
      .from("file_metadata")
      .insert({
        id: copyId,
        owner_id: auth.ctx.userId,
        folder_id: source.folder_id,
        name: copyName,
        item_type: source.item_type,
        category: source.category,
        mime_type: source.mime_type,
        extension: source.extension,
        size_bytes: source.size_bytes,
        sha256: source.sha256,
        storage_bucket: source.storage_bucket,
        storage_path: copyStoragePath,
        device_compatibility: source.device_compatibility,
        schema_version: source.schema_version,
        version: 1,
        metadata_json: source.metadata_json,
      })
      .select("*")
      .single();

    if (dupErr || !duplicated) {
      if (copyStoragePath) {
        await auth.ctx.db.storage.from(source.storage_bucket || "prismix-vault").remove([copyStoragePath]);
      }
      return NextResponse.json({ error: dupErr?.message || "Duplicate failed." }, { status: 500 });
    }

    return NextResponse.json({ file: duplicated }, { status: 201 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updates.name = sanitizeFilename(parsed.data.name);
  if (parsed.data.folder_id !== undefined) updates.folder_id = parsed.data.folder_id;
  if (parsed.data.category !== undefined) updates.category = parsed.data.category;
  if (parsed.data.device_compatibility !== undefined) {
    updates.device_compatibility = parsed.data.device_compatibility;
  }
  if (parsed.data.is_trashed !== undefined) {
    updates.is_trashed = parsed.data.is_trashed;
    updates.trashed_at = parsed.data.is_trashed ? new Date().toISOString() : null;
  }

  const { data, error } = await auth.ctx.db
    .from("file_metadata")
    .update(updates)
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  return NextResponse.json({ file: data });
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
  const { data: existing, error: fetchErr } = await auth.ctx.db
    .from("file_metadata")
    .select("id, owner_id, storage_bucket, storage_path, artwork_path")
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  // Remove backing storage object(s) first so we don't leave orphaned blobs
  const pathsToRemove = [existing.storage_path, existing.artwork_path].filter(
    (p): p is string => Boolean(p),
  );

  if (pathsToRemove.length > 0) {
    const { error: storageErr } = await auth.ctx.db.storage
      .from(existing.storage_bucket || "prismix-vault")
      .remove(pathsToRemove);

    if (storageErr) {
      return NextResponse.json(
        { error: `Failed to delete storage asset: ${storageErr.message}` },
        { status: 500 },
      );
    }
  }

  const { error: delErr } = await auth.ctx.db
    .from("file_metadata")
    .delete()
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId);

  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
