import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";

const namUpdateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  author: z.string().max(120).optional(),
  description: z.string().max(1000).optional(),
  license_type: z.string().max(120).optional(),
  attribution_text: z.string().max(400).optional(),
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

  const parsed = namUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid NAM update payload." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.ctx.db
    .from("nam_assets")
    .update(parsed.data)
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "NAM asset not found." }, { status: 404 });

  return NextResponse.json({ nam_asset: data });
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
    .from("nam_assets")
    .select("id, file_id")
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (!existing) return NextResponse.json({ error: "NAM asset not found." }, { status: 404 });

  if (existing.file_id) {
    await auth.ctx.db
      .from("file_metadata")
      .update({ is_trashed: true, trashed_at: new Date().toISOString() })
      .eq("id", existing.file_id)
      .eq("owner_id", auth.ctx.userId);
  } else {
    await auth.ctx.db.from("nam_assets").delete().eq("id", id).eq("owner_id", auth.ctx.userId);
  }

  return NextResponse.json({ deleted: true });
}
