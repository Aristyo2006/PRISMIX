import "server-only";

import crypto from "node:crypto";

const PAIRING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // unambiguous Crockford-like subset

function getPepper(): string {
  return process.env.PRISMIX_TOKEN_PEPPER?.trim() || "prismix-default-dev-pepper";
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function hashSecret(secret: string): string {
  return crypto.createHmac("sha256", getPepper()).update(secret).digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates an unpredictable, human-typeable 8-character pairing code (XXXX-XXXX).
 * 32^8 = ~1.1e12 combinations; short-lived (10 min), single-use, and rate-limited.
 */
export function generatePairingCode(): string {
  const bytes = crypto.randomBytes(8);
  let chars = "";
  for (let i = 0; i < 8; i += 1) {
    chars += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length];
  }
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function normalizePairingCode(code: string): string {
  const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length !== 8) return code.trim().toUpperCase();
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}`;
}

export function generateOpaqueSecret(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

export function generateDeviceBearerToken(): {
  token: string;
  prefix: string;
  hash: string;
} {
  const secret = crypto.randomBytes(32).toString("base64url");
  const token = `pmx_dev_${secret}`;
  const prefix = token.slice(0, 14);
  const hash = hashSecret(token);
  return { token, prefix, hash };
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function resetRateLimitForTest(): void {
  rateBuckets.clear();
}
