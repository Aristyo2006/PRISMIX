# Security Architecture — PRISMIX Cloud Recall

## 1. Authentication & Session Isolation

- **Supabase Auth**: Passwords are never stored, hashed, or handled in custom application tables. Registration, email verification, login, password reset, and session refresh use Supabase Auth via `@supabase/ssr` HTTP cookies.
- **Server-Derived Identity**: API routes derive `userId` exclusively from the validated Supabase cookie session (`supabase.auth.getUser()`) or a verified, non-revoked device bearer token (`devices.token_hash`). Any `user_id` supplied by the browser is ignored.
- **Service-Role Containment**: `SUPABASE_SERVICE_ROLE_KEY` is isolated to `src/lib/supabase/admin.ts` (`import "server-only"`) and is never bundled into client code or embedded in PRISMIX Studio / HCU firmware.

## 2. Row Level Security (RLS)

Every table in `public` has `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`:

- User A cannot read, modify, or delete User B's private `folders`, `file_metadata`, `scenes`, `scene_versions`, `presets`, `fx_assets`, `nam_assets`, `devices`, `sync_records`, or `audit_logs`.
- Cross-user visibility exists **only** when an explicit, unexpired row exists in `shares` with `shared_with_user_id = auth.uid()`.
- `storage.objects` in bucket `prismix-vault` enforces `(storage.foldername(name))[1] = auth.uid()::text`.

## 3. Device Credential Security

- Pairing codes are 8-character unambiguous random tokens (`32^8` space), stored only as HMAC-SHA256 hashes, expire in 10 minutes, are single-use, and are rate-limited (`10 req/min` per IP for init; `15 req/min` per user for approval).
- Device bearer tokens (`pmx_dev_...`) use 256 bits of CSPRNG entropy, are returned once during `/api/v1/devices/pairing/exchange`, and are stored hashed (`token_hash`).
- Revoking a device (`DELETE /api/v1/devices/{id}`) sets `status = 'revoked'` and immediately rejects subsequent API calls with `401 DEVICE_REVOKED`.

## 4. Upload Validation

- Browser-supplied `Content-Type` headers and raw paths are never trusted.
- `validateUploadBuffer` enforces an explicit extension allowlist (`.json`, `.cfg`, `.prxp`, `.nam`, `.ttl`, `.zip`, `.png`, `.jpg`, `.jpeg`, `.webp`), per-type size limits (max 50 MB), filename sanitization, and magic-byte / UTF-8 JSON structural verification.

## 5. Known Security Limitations

- **In-memory rate limiter**: `src/lib/security/crypto.ts` uses an in-memory sliding-window map suitable for single-instance deployments; multi-region/serverless deployments should back rate limiting with Redis or Supabase/Upstash.
- **Live Supabase RLS verification**: Automated tests in `tests/security/` verify policy definitions, token verification, and cross-user authorization boundaries; live PostgreSQL execution should also be verified against your target Supabase project after running migrations.
