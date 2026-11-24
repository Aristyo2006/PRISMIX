import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiAuth } from "@/lib/security/api-auth";

const createFolderSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required").max(120),
  parent_id: z.string().uuid().nullable().optional().default(null),
});

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const trashed = request.nextUrl.searchParams.get("trashed") === "true";
  const parentId = request.nextUrl.searchParams.get("parent_id");

  let query = auth.ctx.db
    .from("folders")
    .select("*")
    .eq("owner_id", auth.ctx.userId)
    .eq("is_trashed", trashed)
    .order("name", { ascending: true });

  if (parentId === "root") {
    query = query.is("parent_id", null);
  } else if (parentId) {
    query = query.eq("parent_id", parentId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ folders: data ?? [] });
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

  const parsed = createFolderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid folder data." },
      { status: 400 },
    );
  }

  if (parsed.data.parent_id) {
    const { data: parentFolder } = await auth.ctx.db
      .from("folders")
      .select("id")
      .eq("id", parsed.data.parent_id)
      .eq("owner_id", auth.ctx.userId)
      .eq("is_trashed", false)
      .maybeSingle();

    if (!parentFolder) {
      return NextResponse.json({ error: "Parent folder not found." }, { status: 404 });
    }
  }

  const { data, error } = await auth.ctx.db
    .from("folders")
    .insert({
      owner_id: auth.ctx.userId,
      parent_id: parsed.data.parent_id,
      name: parsed.data.name,
    })
    .select("*")
    .single();

  if (error) {
    const status = error.code === "23505" ? 409 : 500;
    return NextResponse.json(
      { error: status === 409 ? "A folder with that name already exists here." : error.message },
      { status },
    );
  }

  return NextResponse.json({ folder: data }, { status: 201 });
}
