import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { BUILTIN_PRISMIX_FX_CATALOG } from "@/lib/prismix/builtin-fx";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { sanitizeFilename } from "@/lib/security/file-validation";

const fxParamSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(80),
  unit: z.string().max(16).default(""),
  min_val: z.number().finite(),
  max_val: z.number().finite(),
  default_val: z.number().finite(),
  step: z.number().positive().default(0.01),
  is_toggle: z.boolean().default(false),
});

const fxCreateSchema = z.object({
  uri: z.string().trim().min(1).max(300),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(64).default("Effect"),
  author: z.string().max(120).optional().default(""),
  description: z.string().max(1000).optional().default(""),
  source_type: z.enum(["builtin", "lv2", "external"]).default("external"),
  is_live_dsp: z.boolean().default(true),
  supports_mono: z.boolean().default(true),
  supports_stereo: z.boolean().default(true),
  parameter_schema: z.array(fxParamSchema).default([]),
  parameters_values: z.record(z.string(), z.number().finite()).default({}),
  compatibility: z.array(z.string().min(1).max(64)).default(["PRISMIX Studio"]),
});

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.db
    .from("fx_assets")
    .select("*")
    .eq("owner_id", auth.ctx.userId)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    builtin_catalog: BUILTIN_PRISMIX_FX_CATALOG,
    user_fx_assets: data ?? [],
  });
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

  const parsed = fxCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid FX metadata payload." },
      { status: 400 },
    );
  }

  const fileId = crypto.randomUUID();
  const payloadStr = JSON.stringify(parsed.data, null, 2);

  const { data: fileRow, error: fileErr } = await auth.ctx.db
    .from("file_metadata")
    .insert({
      id: fileId,
      owner_id: auth.ctx.userId,
      name: sanitizeFilename(`${parsed.data.name}.fx.json`),
      item_type: "fx",
      category: parsed.data.category,
      mime_type: "application/json",
      extension: ".json",
      size_bytes: Buffer.byteLength(payloadStr, "utf8"),
      device_compatibility: parsed.data.compatibility,
    })
    .select("id")
    .single();

  if (fileErr || !fileRow) {
    return NextResponse.json({ error: fileErr?.message || "Failed to index FX asset." }, { status: 500 });
  }

  const { data: fxAsset, error: fxErr } = await auth.ctx.db
    .from("fx_assets")
    .insert({
      owner_id: auth.ctx.userId,
      file_id: fileRow.id,
      uri: parsed.data.uri,
      name: parsed.data.name,
      category: parsed.data.category,
      author: parsed.data.author,
      description: parsed.data.description,
      source_type: parsed.data.source_type,
      is_live_dsp: parsed.data.is_live_dsp,
      supports_mono: parsed.data.supports_mono,
      supports_stereo: parsed.data.supports_stereo,
      parameter_schema: parsed.data.parameter_schema,
      parameters_values: parsed.data.parameters_values,
      compatibility: parsed.data.compatibility,
    })
    .select("*")
    .single();

  if (fxErr || !fxAsset) {
    await auth.ctx.db.from("file_metadata").delete().eq("id", fileRow.id);
    return NextResponse.json({ error: fxErr?.message || "Failed to create FX asset." }, { status: 500 });
  }

  return NextResponse.json({ fx_asset: fxAsset }, { status: 201 });
}
