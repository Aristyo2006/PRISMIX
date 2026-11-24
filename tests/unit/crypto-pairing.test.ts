import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  generateDeviceBearerToken,
  generatePairingCode,
  hashSecret,
  normalizePairingCode,
  resetRateLimitForTest,
  timingSafeEqualHex,
} from "@/lib/security/crypto";

describe("Device Pairing & Token Cryptography", () => {
  beforeEach(() => {
    resetRateLimitForTest();
  });

  it("generates unambiguous XXXX-XXXX pairing codes", () => {
    const c1 = generatePairingCode();
    const c2 = generatePairingCode();
    expect(c1).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(c2).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(c1).not.toBe(c2);
    expect(normalizePairingCode(" abcd efgh ")).toBe("ABCD-EFGH");
  });

  it("generates revocable device bearer tokens with non-reversible hashes", () => {
    const cred = generateDeviceBearerToken();
    expect(cred.token.startsWith("pmx_dev_")).toBe(true);
    expect(cred.prefix).toBe(cred.token.slice(0, 14));
    expect(cred.hash).toBe(hashSecret(cred.token));
    expect(timingSafeEqualHex(cred.hash, hashSecret(cred.token))).toBe(true);
    expect(cred.hash).not.toContain(cred.token);
  });

  it("enforces sliding-window rate limits", () => {
    for (let i = 0; i < 3; i += 1) {
      expect(checkRateLimit("test-key", 3, 60_000).allowed).toBe(true);
    }
    const blocked = checkRateLimit("test-key", 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
