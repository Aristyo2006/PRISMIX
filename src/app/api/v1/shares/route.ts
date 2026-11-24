import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const createShareSchema = z.object({
  file_id: z.string().uuid(),
  shared_with_email: z.string().trim().email(),
  permission: z.enum(["view", "download", "edit"]).default("view"),
  expires_at: z.string().datetime().nullable().optional().default(null),
});

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const [{ data: sharedByMe, error: e1 }, { data: sharedWithMe, error: e2 }] =
    await Promise.all([
      auth.ctx.db
        .from("shares")
        .select("*, file_metadata(id, name, item_type, size_bytes, updated_at)")
        .eq("owner_id", auth.ctx.userId)
        .order("created_at", { ascending: false }),
      auth.ctx.db
        .from("shares")
        .select("*, file_metadata(id, name, item_type, category, size_bytes, updated_at, owner_id)")
        .eq("shared_with_user_id", auth.ctx.userId)
        .order("created_at", { ascending: false }),
    ]);

  if (e1 || e2) {
    return NextResponse.json({ error: e1?.message || e2?.message }, { status: 500 });
  }

  return NextResponse.json({
    shared_by_me: sharedByMe ?? [],
    shared_with_me: sharedWithMe ?? [],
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

  const parsed = createShareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid share request." },
      { status: 400 },
    );
  }

  // Verify caller owns the target file
  const { data: file } = await auth.ctx.db
    .from("file_metadata")
    .select("id, owner_id")
    .eq("id", parsed.data.file_id)
    .eq("owner_id", auth.ctx.userId)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  let recipientId: string | null = null;
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .ilike("email", parsed.data.shared_with_email)
      .maybeSingle();
    recipientId = profile?.id ?? null;
  }

  if (recipientId === auth.ctx.userId) {
    return NextResponse.json({ error: "Cannot share a file with yourself." }, { status: 400 });
  }

  const { data: share, error } = await auth.ctx.db
    .from("shares")
    .insert({
      owner_id: auth.ctx.userId,
      file_id: parsed.data.file_id,
      shared_with_user_id: recipientId,
      shared_with_email: parsed.data.shared_with_email.toLowerCase(),
      permission: parsed.data.permission,
      expires_at: parsed.data.expires_at,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await auth.ctx.db.from("audit_logs").insert({
    user_id: auth.ctx.userId,
    actor_type: "user",
    action: "file.shared",
    resource_type: "file",
    resource_id: parsed.data.file_id,
    metadata: {
      shared_with_email: parsed.data.shared_with_email.toLowerCase(),
      permission: parsed.data.permission,
    },
  });

  return NextResponse.json({ share }, { status: 201 });
}
