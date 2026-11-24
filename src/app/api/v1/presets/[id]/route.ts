import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { sha256Hex } from "@/lib/security/crypto";
import { sanitizeFilename } from "@/lib/security/file-validation";

const presetUpdateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  author: z.string().max(120).optional(),
  description: z.string().max(1000).optional(),
  parameters_json: z.record(z.string(), z.unknown()).optional(),
  device_compatibility: z.array(z.string().min(1).max(64)).min(1).optional(),
});

async function handlePresetUpdate(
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

  const parsed = presetUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid preset update." },
      { status: 400 },
    );
  }

  const { data: existing } = await auth.ctx.db
    .from("presets")
    .select("*")
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Preset not found." }, { status: 404 });
  }

  const nextParams = parsed.data.parameters_json ?? existing.parameters_json;
  const nextVersion = existing.version + 1;
  const serialized = JSON.stringify(nextParams, null, 2);

  const { data: updated, error } = await auth.ctx.db
    .from("presets")
    .update({
      name: parsed.data.name ?? existing.name,
      author: parsed.data.author ?? existing.author,
      description: parsed.data.description ?? existing.description,
      parameters_json: nextParams,
      device_compatibility: parsed.data.device_compatibility ?? existing.device_compatibility,
      version: nextVersion,
    })
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Update failed." }, { status: 500 });
  }

  if (existing.file_id) {
    await auth.ctx.db
      .from("file_metadata")
      .update({
        name: sanitizeFilename(`${updated.name}.preset.json`),
        size_bytes: Buffer.byteLength(serialized, "utf8"),
        sha256: sha256Hex(serialized),
        version: nextVersion,
      })
      .eq("id", existing.file_id)
      .eq("owner_id", auth.ctx.userId);
  }

  return NextResponse.json({ preset: updated });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { id } = await context.params;
  const { data, error } = await auth.ctx.db.from("presets").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Preset not found." }, { status: 404 });
  return NextResponse.json({ preset: data });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handlePresetUpdate(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handlePresetUpdate(request, context);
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
  const { data: existing } = await auth.ctx.db
    .from("presets")
    .select("id, file_id")
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Preset not found." }, { status: 404 });
  }

  if (existing.file_id) {
    await auth.ctx.db
      .from("file_metadata")
      .update({ is_trashed: true, trashed_at: new Date().toISOString() })
      .eq("id", existing.file_id)
      .eq("owner_id", auth.ctx.userId);
  } else {
    await auth.ctx.db.from("presets").delete().eq("id", id).eq("owner_id", auth.ctx.userId);
  }

  return NextResponse.json({ trashed: true });
}
