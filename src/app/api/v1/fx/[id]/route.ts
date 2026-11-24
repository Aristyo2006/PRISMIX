import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";

const fxUpdateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(64).optional(),
  description: z.string().max(1000).optional(),
  parameters_values: z.record(z.string(), z.number().finite()).optional(),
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

  const parsed = fxUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid FX update payload." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.ctx.db
    .from("fx_assets")
    .update(parsed.data)
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "FX asset not found." }, { status: 404 });

  return NextResponse.json({ fx_asset: data });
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
    .from("fx_assets")
    .select("id, file_id")
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (!existing) return NextResponse.json({ error: "FX asset not found." }, { status: 404 });

  if (existing.file_id) {
    await auth.ctx.db
      .from("file_metadata")
      .update({ is_trashed: true, trashed_at: new Date().toISOString() })
      .eq("id", existing.file_id)
      .eq("owner_id", auth.ctx.userId);
  } else {
    await auth.ctx.db.from("fx_assets").delete().eq("id", id).eq("owner_id", auth.ctx.userId);
  }

  return NextResponse.json({ deleted: true });
}
