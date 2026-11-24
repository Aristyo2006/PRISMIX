import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashSecret } from "@/lib/security/crypto";

const mockGetSupabaseAdminClient = vi.fn();
const mockGetAuthenticatedSession = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  getSupabaseAdminClient: () => mockGetSupabaseAdminClient(),
}));

vi.mock("@/lib/supabase/server", () => ({
  getAuthenticatedSession: () => mockGetAuthenticatedSession(),
}));

describe("Security, RLS Enforcement, and Cross-User Isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces FORCE ROW LEVEL SECURITY and private storage in SQL migrations", () => {
    const rlsSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/0002_rls_and_storage.sql"),
      "utf8",
    );

    const protectedTables = [
      "profiles",
      "storage_usage",
      "folders",
      "file_metadata",
      "scenes",
      "scene_versions",
      "presets",
      "fx_assets",
      "nam_assets",
      "devices",
      "device_pairing_sessions",
      "shares",
      "sync_records",
      "audit_logs",
    ];

    for (const table of protectedTables) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
      expect(rlsSql).toContain(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY`);
    }

    // Storage bucket must be private and path-scoped to auth.uid()
    expect(rlsSql).toContain("VALUES ('prismix-vault', 'prismix-vault', false");
    expect(rlsSql).toContain("(storage.foldername(name))[1] = auth.uid()::text");
  });

  it("rejects revoked and unknown device bearer tokens immediately", async () => {
    const revokedToken = "pmx_dev_revoked_token_123456";
    const activeToken = "pmx_dev_active_token_789012";

    mockGetSupabaseAdminClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: (_col: string, hash: string) => ({
            maybeSingle: async () => {
              if (hash === hashSecret(revokedToken)) {
                return { data: { id: "dev-rev", owner_id: "user-A", status: "revoked" }, error: null };
              }
              if (hash === hashSecret(activeToken)) {
                return { data: { id: "dev-act", owner_id: "user-A", status: "active" }, error: null };
              }
              return { data: null, error: null };
            },
          }),
        }),
      }),
    });

    const { resolveApiAuth } = await import("@/lib/security/api-auth");

    const revRes = await resolveApiAuth(
      new NextRequest("http://localhost:3000/api/v1/scenes", {
        headers: { Authorization: `Bearer ${revokedToken}` },
      }),
    );
    expect(revRes.ok).toBe(false);
    if (!revRes.ok) {
      expect(revRes.status).toBe(401);
      expect(revRes.code).toBe("DEVICE_REVOKED");
    }

    const badRes = await resolveApiAuth(
      new NextRequest("http://localhost:3000/api/v1/scenes", {
        headers: { Authorization: "Bearer pmx_dev_unknown" },
      }),
    );
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.status).toBe(401);
      expect(badRes.code).toBe("INVALID_DEVICE_TOKEN");
    }

    const okRes = await resolveApiAuth(
      new NextRequest("http://localhost:3000/api/v1/scenes", {
        headers: { Authorization: `Bearer ${activeToken}` },
      }),
    );
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.ctx.userId).toBe("user-A");
      expect(okRes.ctx.deviceId).toBe("dev-act");
    }
  });

  it("blocks User B from reading or downloading User A private files", async () => {
    // Simulate User B authenticated session querying User A's file via RLS-filtered db client
    mockGetAuthenticatedSession.mockResolvedValue({
      configured: true,
      user: { id: "user-B", email: "userb@example.com" },
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              // Under PostgreSQL RLS, User A's private row is invisible to User B (returns null)
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      },
    });

    const { GET: getFile } = await import("@/app/api/v1/files/[id]/route");
    const { GET: downloadFile } = await import("@/app/api/v1/files/[id]/download/route");

    const resMeta = await getFile(
      new NextRequest("http://localhost:3000/api/v1/files/file-owned-by-a"),
      { params: Promise.resolve({ id: "file-owned-by-a" }) },
    );
    expect(resMeta.status).toBe(404);

    const resDl = await downloadFile(
      new NextRequest("http://localhost:3000/api/v1/files/file-owned-by-a/download"),
      { params: Promise.resolve({ id: "file-owned-by-a" }) },
    );
    expect(resDl.status).toBe(404);
  });

  it("never references SUPABASE_SERVICE_ROLE_KEY inside client components", () => {
    const srcRoot = path.resolve(process.cwd(), "src");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(srcRoot);

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf8");
      if (content.includes('"use client"') || content.includes("'use client'")) {
        expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
        expect(content).not.toContain("@/lib/supabase/admin");
      }
    }
  });
});
