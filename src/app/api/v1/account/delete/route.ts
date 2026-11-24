import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedSession } from "@/lib/supabase/server";

const deleteConfirmSchema = z.object({
  confirm_email: z.string().email(),
});

export async function POST(request: NextRequest) {
  const { supabase, user, configured } = await getAuthenticatedSession();
  if (!configured || !supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = deleteConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide confirm_email to delete account." }, { status: 400 });
  }

  if (parsed.data.confirm_email.toLowerCase() !== (user.email || "").toLowerCase()) {
    return NextResponse.json(
      { error: "Confirmation email does not match the signed-in account." },
      { status: 400 },
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        error:
          "Server-side SUPABASE_SERVICE_ROLE_KEY is required to complete account deletion.",
      },
      { status: 503 },
    );
  }

  // 1. Delete all user storage objects cleanly before deleting the auth user
  const { data: files } = await admin
    .from("file_metadata")
    .select("storage_path, artwork_path")
    .eq("owner_id", user.id);

  const objectPaths: string[] = [];
  for (const row of files ?? []) {
    if (row.storage_path) objectPaths.push(row.storage_path);
    if (row.artwork_path) objectPaths.push(row.artwork_path);
  }

  if (objectPaths.length > 0) {
    await admin.storage.from("prismix-vault").remove(objectPaths);
  }

  // 2. Delete auth user (PostgreSQL ON DELETE CASCADE removes profile, files, scenes, devices, etc.)
  const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    return NextResponse.json({ error: deleteErr.message }, { status: 500 });
  }

  await supabase.auth.signOut();
  return NextResponse.json({ deleted: true });
}
