# PRISMIX Cloud Recall

Official cloud library, scene & preset management, NAM/FX catalog, account management, and offline-first synchronization platform for the **PRISMIX** digital audio mixer ecosystem.

This project is completely independent from **PRISMIX Studio (`AudioCore3`)** and **PRISMIX-HCU**.

## Features

- **Google Drive-inspired Library**: Folders, grid/list views, search, multi-facet filters, sorting, upload/download via private signed URLs, rename, move, duplicate, share, Trash, and restore.
- **PRISMIX Scene & Preset Management**: Schema-versioned mixer scenes compatible with `AudioCore3` (`schema_version = 1`), immutable scene version history, and structured presets (Channel, 4-band Parametric EQ, 31-band ISO GEQ, Compressor, Gate, Limiter, Dynamics, Pedalboard).
- **Browser Configuration Editors**: Dedicated editors for Scenes, EQ/GEQ, Dynamics, and FX parameter metadata with Zod validation and unsaved-change detection (actual DSP audio processing remains strictly in PRISMIX Studio / AudioCore).
- **FX & NAM Libraries**: Official built-in PRISMIX DSP parameter descriptors, custom LV2/FX package storage, `.nam` Neural Amp Modeler inspection against S905X real-time budgets, and authorized Tone3000 attribution/license tracking.
- **Device Pairing & Sync**: Short-lived, single-use, rate-limited device pairing with revocable `pmx_dev_*` tokens and offline-first conflict detection (`local_newer`, `cloud_newer`, `both_modified`).
- **Security**: Supabase Auth, server-side cookie SSR sessions, PostgreSQL Row Level Security (`FORCE ROW LEVEL SECURITY`), private Supabase Storage bucket (`prismix-vault`), magic-byte upload validation, and audit logging.

## Requirements

- Node.js >= 20 LTS and npm >= 10
- A Supabase project (or local Supabase CLI stack)

## Local Development Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), and `NEXT_PUBLIC_APP_URL`.
   > When Supabase credentials are absent, the UI displays an explicit setup state and never fabricates accounts or local mock library data.

3. **Apply Supabase database & storage migrations**:
   Run in order against your Supabase PostgreSQL instance (via Supabase Dashboard SQL Editor or `supabase db push`):
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_storage.sql`

4. **Start development server**:
   ```bash
   npm run dev
   ```

5. **Run verification checks**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

6. **Run end-to-end tests** (requires Playwright Chromium browser installed):
   ```bash
   npx playwright install chromium
   npm run test:e2e
   ```

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/PRISMIX_INTEGRATION.md](docs/PRISMIX_INTEGRATION.md)
