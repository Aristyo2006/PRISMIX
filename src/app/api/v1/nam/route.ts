import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";

const namCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  author: z.string().max(120).optional().default(""),
  description: z.string().max(1000).optional().default(""),
  source_name: z.enum(["upload", "tone3000", "prismix_bundle"]).default("tone3000"),
  source_url: z.string().url().nullable().optional().default(null),
  license_type: z.string().min(1).max(120).default("CC-BY-4.0 (verify at source)"),
  attribution_text: z.string().max(400).optional().default(""),
  model_version: z.string().max(32).optional().default("0.5.0"),
  architecture: z.enum(["Linear", "LSTM", "WaveNet", "Unknown"]).default("Unknown"),
  sample_rate: z.number().int().positive().default(48000),
  compatibility: z.array(z.string().min(1).max(64)).default(["PRISMIX Studio"]),
});

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.db
    .from("nam_assets")
    .select("*, file_metadata(id, size_bytes, is_trashed, storage_path)")
    .eq("owner_id", auth.ctx.userId)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ nam_assets: data ?? [] });
}

/**
 * Registers NAM metadata or an authorized Tone3000 source reference without scraping private endpoints.
 * Binary `.nam` uploads should go through POST /api/v1/files with item_type=nam.
 */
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

  const parsed = namCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid NAM metadata payload." },
      { status: 400 },
    );
  }

  if (parsed.data.source_name === "tone3000" && parsed.data.source_url) {
    const host = new URL(parsed.data.source_url).hostname.toLowerCase();
    if (!host.endsWith("tone3000.com")) {
      return NextResponse.json(
        { error: "Tone3000 source_url must reference tone3000.com." },
        { status: 400 },
      );
    }
  }

  const { data, error } = await auth.ctx.db
    .from("nam_assets")
    .insert({
      owner_id: auth.ctx.userId,
      name: parsed.data.name,
      author: parsed.data.author,
      description: parsed.data.description,
      source_name: parsed.data.source_name,
      source_url: parsed.data.source_url,
      license_type: parsed.data.license_type,
      attribution_text: parsed.data.attribution_text,
      model_version: parsed.data.model_version,
      architecture: parsed.data.architecture,
      sample_rate: parsed.data.sample_rate,
      compatibility: parsed.data.compatibility,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ nam_asset: data }, { status: 201 });
}
