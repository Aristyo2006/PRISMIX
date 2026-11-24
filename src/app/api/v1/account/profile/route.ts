import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";

const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(1, "Display name cannot be empty").max(80),
});

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const [{ data: profile, error: profErr }, { data: usage }] = await Promise.all([
    auth.ctx.db
      .from("profiles")
      .select("id, email, display_name, avatar_url, storage_quota_bytes, created_at, updated_at")
      .eq("id", auth.ctx.userId)
      .maybeSingle(),
    auth.ctx.db
      .from("storage_usage")
      .select("*")
      .eq("user_id", auth.ctx.userId)
      .maybeSingle(),
  ]);

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  return NextResponse.json({ profile, storage_usage: usage ?? null });
}

export async function PATCH(request: NextRequest) {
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

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile payload." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.ctx.db
    .from("profiles")
    .update({ display_name: parsed.data.display_name })
    .eq("id", auth.ctx.userId)
    .select("id, email, display_name, avatar_url, storage_quota_bytes, created_at, updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await auth.ctx.db.from("audit_logs").insert({
    user_id: auth.ctx.userId,
    actor_type: "user",
    action: "profile.updated",
    resource_type: "profile",
    resource_id: auth.ctx.userId,
    metadata: { display_name: parsed.data.display_name },
  });

  return NextResponse.json({ profile: data });
}
