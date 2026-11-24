import { NextRequest, NextResponse } from "next/server";
import { resolveApiAuth } from "@/lib/security/api-auth";

export async function GET(request: NextRequest) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.db
    .from("devices")
    .select(
      "id, owner_id, device_name, device_type, hardware_id, firmware_version, software_version, token_prefix, status, last_sync_at, registered_at, revoked_at, updated_at",
    )
    .eq("owner_id", auth.ctx.userId)
    .order("registered_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ devices: data ?? [] });
}
