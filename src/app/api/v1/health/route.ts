import { NextResponse } from "next/server";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    service: "PRISMIX Cloud Recall",
    api_version: "v1",
    status: "ok",
    supabase_configured: isSupabaseConfigured(),
    service_role_configured: isServiceRoleConfigured(),
    timestamp: new Date().toISOString(),
  });
}
