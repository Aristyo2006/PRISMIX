# Architecture — PRISMIX Cloud Recall

## System Overview

PRISMIX Cloud Recall is a Next.js App Router (TypeScript) web application backed by Supabase Auth, PostgreSQL (with strict Row Level Security), and private Supabase Storage (`prismix-vault`).

```
+-------------------------------+       +------------------------------------+
|  Browser (Next.js App Router) | <---> |  Next.js Server & /api/v1/* Routes |
|  - Library, Editors, Devices  |       |  - Cookie SSR (@supabase/ssr)      |
+-------------------------------+       |  - Zod + Magic-byte validation     |
                                        |  - Device Bearer Auth & Pairing    |
+-------------------------------+       +-----------------+------------------+
|  PRISMIX Studio (Non-RT Thread)|                        |
|  - Offline-first Sync Worker  | ------------------------+
|  - Local Scene/Preset Store   |       (HTTPS JSON + Signed Storage URLs)
+---------------+---------------+
                | USB CDC (local host authority)
                v
+-------------------------------+
|  PRISMIX-HCU (RP2040)         |
|  - Never holds Cloud secrets  |
+-------------------------------+
```

## Key Architectural Boundaries

1. **Zero Real-Time Audio Dependency**: AudioCore and PRISMIX-HCU never require Cloud connectivity to boot or process audio. Cloud synchronization runs in a separate non-real-time background service inside PRISMIX Studio.
2. **Configuration vs DSP Separation**: Browser editors manage validated configuration payloads (`scenes`, `presets`, `fx_assets`) using schemas compatible with `AudioCore3`. No DSP audio processing is performed or simulated in the Cloud.
3. **Private Storage & Signed Access**: All user binary assets (`.nam`, `.zip`, `.ttl`, `.cfg`, artwork) are stored in the private `prismix-vault` bucket under `{owner_id}/{category}/{asset_id}/{filename}` and accessed only via short-lived (60s) signed URLs.
4. **Compensating Cleanup**: File uploads write to Storage first and roll back the Storage object if the metadata insert fails; permanent deletion removes Storage objects before deleting the `file_metadata` row.
