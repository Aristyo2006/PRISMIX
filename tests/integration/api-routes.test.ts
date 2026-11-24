import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { resetRateLimitForTest } from "@/lib/security/crypto";

// Mock auth & supabase modules for deterministic integration tests without live credentials
const mockResolveApiAuth = vi.fn();
const mockGetAuthenticatedSession = vi.fn();
const mockGetSupabaseAdminClient = vi.fn();
const mockGetPublicSupabaseConfig = vi.fn();

vi.mock("@/lib/security/api-auth", () => ({
  resolveApiAuth: (...args: unknown[]) => mockResolveApiAuth(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  getAuthenticatedSession: (...args: unknown[]) => mockGetAuthenticatedSession(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  getSupabaseAdminClient: (...args: unknown[]) => mockGetSupabaseAdminClient(...args),
}));

vi.mock("@/lib/env", () => ({
  getPublicSupabaseConfig: () => mockGetPublicSupabaseConfig(),
  isSupabaseConfigured: () => Boolean(mockGetPublicSupabaseConfig()),
  isServiceRoleConfigured: () => Boolean(mockGetPublicSupabaseConfig() && mockGetSupabaseAdminClient()),
}));

function makeJsonRequest(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("API Route Integration & Device Pairing Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitForTest();
  });

  it("GET /api/v1/health reports setup state honestly when unconfigured", async () => {
    mockGetPublicSupabaseConfig.mockReturnValue(null);
    mockGetSupabaseAdminClient.mockReturnValue(null);

    const { GET } = await import("@/app/api/v1/health/route");
    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.supabase_configured).toBe(false);
    expect(json.service_role_configured).toBe(false);
  });

  it("POST /api/v1/folders enforces authentication and creates folder for session owner", async () => {
    mockResolveApiAuth.mockResolvedValue({
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      error: "Authentication required.",
    });

    const { POST } = await import("@/app/api/v1/folders/route");
    const unauthRes = await POST(
      makeJsonRequest("http://localhost:3000/api/v1/folders", "POST", { name: "Test" }),
    );
    expect(unauthRes.status).toBe(401);

    const insertedRows: Array<Record<string, unknown>> = [];
    mockResolveApiAuth.mockResolvedValue({
      ok: true,
      ctx: {
        userId: "user-A",
        authType: "session",
        deviceId: null,
        db: {
          from: () => ({
            insert: (row: Record<string, unknown>) => {
              insertedRows.push(row);
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: "folder-1", ...row },
                    error: null,
                  }),
                }),
              };
            },
          }),
        },
      },
    });

    // Even if a malicious client includes owner_id: "user-B", server must force owner_id: "user-A"
    const okRes = await POST(
      makeJsonRequest("http://localhost:3000/api/v1/folders", "POST", {
        name: "Live Shows",
        owner_id: "user-B",
      }),
    );
    expect(okRes.status).toBe(201);
    expect(insertedRows[0]?.owner_id).toBe("user-A");
  });

  it("completes full Device Pairing lifecycle: init -> approve -> single-use exchange", async () => {
    mockGetPublicSupabaseConfig.mockReturnValue({
      url: "https://example.supabase.co",
      anonKey: "anon",
      appUrl: "http://localhost:3000",
    });

    let storedSession: Record<string, unknown> | null = null;
    let storedDevice: Record<string, unknown> | null = null;
    const mockSessionId = "11111111-1111-4111-8111-111111111111";
    const mockDeviceId = "22222222-2222-4222-8222-222222222222";

    const fakeAdmin = {
      from: (table: string) => {
        if (table === "device_pairing_sessions") {
          return {
            insert: (row: Record<string, unknown>) => {
              storedSession = { id: mockSessionId, ...row };
              return {
                select: () => ({
                  single: async () => ({ data: { id: mockSessionId, expires_at: row.expires_at }, error: null }),
                }),
              };
            },
            select: () => ({
              eq: (_col: string, val: unknown) => ({
                maybeSingle: async () => {
                  if (storedSession && (storedSession.id === val || storedSession.pairing_code_hash === val)) {
                    return { data: storedSession, error: null };
                  }
                  return { data: null, error: null };
                },
              }),
            }),
            update: (patch: Record<string, unknown>) => ({
              eq: () => ({
                eq: () => {
                  const alreadyExchanged = !storedSession || storedSession.status === "exchanged";
                  if (!alreadyExchanged && storedSession) {
                    storedSession = { ...storedSession, ...patch };
                  }
                  return {
                    error: null,
                    select: () => ({
                      maybeSingle: async () =>
                        alreadyExchanged || !storedSession
                          ? { data: null, error: null }
                          : { data: { id: storedSession.id }, error: null },
                    }),
                  };
                },
              }),
            }),
          };
        }
        if (table === "devices") {
          return {
            insert: (row: Record<string, unknown>) => {
              storedDevice = { id: mockDeviceId, ...row };
              return {
                select: () => ({
                  single: async () => ({ data: storedDevice, error: null }),
                }),
              };
            },
            update: (patch: Record<string, unknown>) => ({
              eq: async () => {
                storedDevice = { ...storedDevice, ...patch };
                return { error: null };
              },
            }),
          };
        }
        return {
          insert: async () => ({ error: null }),
        };
      },
    };

    mockGetSupabaseAdminClient.mockReturnValue(fakeAdmin);
    mockGetAuthenticatedSession.mockResolvedValue({
      configured: true,
      user: { id: "user-A", email: "usera@example.com" },
      supabase: {},
    });

    const { POST: initPair } = await import("@/app/api/v1/devices/pairing/route");
    const initRes = await initPair(
      makeJsonRequest("http://localhost:3000/api/v1/devices/pairing", "POST", {
        device_name: "Studio Rig 1",
        device_type: "prismix_studio",
      }),
    );
    expect(initRes.status).toBe(201);
    const initJson = await initRes.json();
    expect(initJson.pairing_code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    const { POST: approvePair } = await import("@/app/api/v1/devices/pairing/approve/route");
    const approveRes = await approvePair(
      makeJsonRequest("http://localhost:3000/api/v1/devices/pairing/approve", "POST", {
        pairing_code: initJson.pairing_code,
        action: "approve",
      }),
    );
    expect(approveRes.status).toBe(200);
    const approveJson = await approveRes.json();
    expect(approveJson.status).toBe("approved");

    const { POST: exchangePair } = await import("@/app/api/v1/devices/pairing/exchange/route");
    const ex1 = await exchangePair(
      makeJsonRequest("http://localhost:3000/api/v1/devices/pairing/exchange", "POST", {
        session_id: initJson.session_id,
        exchange_secret: initJson.exchange_secret,
      }),
    );
    expect(ex1.status).toBe(200);
    const ex1Json = await ex1.json();
    expect(ex1Json.device_token).toMatch(/^pmx_dev_/);

    // Second exchange attempt with same secret must fail (single-use)
    const ex2 = await exchangePair(
      makeJsonRequest("http://localhost:3000/api/v1/devices/pairing/exchange", "POST", {
        session_id: initJson.session_id,
        exchange_secret: initJson.exchange_secret,
      }),
    );
    expect(ex2.status).toBe(409);
  });

  it("PUT /api/v1/scenes/[id] returns 409 VERSION_CONFLICT on stale expected_version", async () => {
    mockResolveApiAuth.mockResolvedValue({
      ok: true,
      ctx: {
        userId: "user-A",
        authType: "session",
        deviceId: null,
        db: {
          from: () => ({
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "scene-1",
                      owner_id: "user-A",
                      current_version: 5,
                      schema_version: 1,
                      name: "Show",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        },
      },
    });

    const { PUT } = await import("@/app/api/v1/scenes/[id]/route");
    const res = await PUT(
      makeJsonRequest("http://localhost:3000/api/v1/scenes/scene-1", "PUT", {
        name: "Show Updated",
        expected_version: 3,
      }),
      { params: Promise.resolve({ id: "scene-1" }) },
    );
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.code).toBe("VERSION_CONFLICT");
  });
});
