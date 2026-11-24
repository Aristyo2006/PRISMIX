import { NextRequest, NextResponse } from "next/server";
import { resolveApiAuth } from "@/lib/security/api-auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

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
    return NextResponse.json({ error: "File not found or access denied." }, { status: 404 });
  }

  if (!file.storage_path) {
    // JSON-backed scene or preset without a separate binary blob
    if (file.item_type === "scene") {
      const { data: scene } = await auth.ctx.db
        .from("scenes")
        .select("config_json")
        .eq("file_id", file.id)
        .maybeSingle();
      if (scene?.config_json) {
        return new NextResponse(JSON.stringify(scene.config_json, null, 2), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename="${file.name}"`,
          },
        });
      }
    }

    if (file.item_type === "preset") {
      const { data: preset } = await auth.ctx.db
        .from("presets")
        .select("parameters_json")
        .eq("file_id", file.id)
        .maybeSingle();
      if (preset?.parameters_json) {
        return new NextResponse(JSON.stringify(preset.parameters_json, null, 2), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename="${file.name}"`,
          },
        });
      }
    }

    return NextResponse.json({ error: "No downloadable asset stored for this item." }, { status: 404 });
  }

  const isOwner = file.owner_id === auth.ctx.userId;
  const signerClient = isOwner ? auth.ctx.db : getSupabaseAdminClient();
  if (!signerClient) {
    return NextResponse.json(
      { error: "Server service role key required to sign shared asset downloads." },
      { status: 503 },
    );
  }

  const { data: signed, error: signErr } = await signerClient.storage
    .from(file.storage_bucket || "prismix-vault")
    .createSignedUrl(file.storage_path, 60, { download: file.name });

  if (signErr || !signed?.signedUrl) {
    return NextResponse.json(
      { error: signErr?.message || "Could not create signed download URL." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    url: signed.signedUrl,
    expires_in_seconds: 60,
    filename: file.name,
  });
}
