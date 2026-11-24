import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedSession } from "@/lib/supabase/server";
import { hashSecret } from "@/lib/security/crypto";

export interface ApiAuthContext {
  userId: string;
  authType: "session" | "device";
  deviceId: string | null;
  db: SupabaseClient;
}

/**
 * Resolves the authenticated identity for API routes.
 * Supports:
 *   1. Revocable PRISMIX device bearer tokens (`Authorization: Bearer pmx_dev_...`)
 *   2. Browser Supabase cookie session
 *
 * NEVER trusts user_id supplied in query params or JSON bodies.
 */
export async function resolveApiAuth(
  request: NextRequest,
): Promise<
  | { ok: true; ctx: ApiAuthContext }
  | { ok: false; status: number; code: string; error: string }
> {
  const authHeader = request.headers.get("authorization");

  if (authHeader?.startsWith("Bearer pmx_dev_")) {
    const token = authHeader.slice("Bearer ".length).trim();
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return {
        ok: false,
        status: 503,
        code: "SERVICE_UNCONFIGURED",
        error: "Server-side Supabase service configuration is missing.",
      };
    }

    const tokenHash = hashSecret(token);
    const { data: device, error } = await admin
      .from("devices")
      .select("id, owner_id, status")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (error || !device) {
      return {
        ok: false,
        status: 401,
        code: "INVALID_DEVICE_TOKEN",
        error: "Device token is invalid.",
      };
    }

    if (device.status === "revoked") {
      return {
        ok: false,
        status: 401,
        code: "DEVICE_REVOKED",
        error: "Device credentials have been revoked.",
      };
    }

    return {
      ok: true,
      ctx: {
        userId: device.owner_id,
        authType: "device",
        deviceId: device.id,
        db: admin,
      },
    };
  }

  const { supabase, user, configured } = await getAuthenticatedSession();
  if (!configured || !supabase) {
    return {
      ok: false,
      status: 503,
      code: "SUPABASE_NOT_CONFIGURED",
      error: "Supabase credentials are not configured.",
    };
  }

  if (!user) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      error: "Authentication required.",
    };
  }

  return {
    ok: true,
    ctx: {
      userId: user.id,
      authType: "session",
      deviceId: null,
      db: supabase,
    },
  };
}
