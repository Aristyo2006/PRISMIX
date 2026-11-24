# PRISMIX Ecosystem Integration Contract

This document defines the integration boundary and versioned HTTP API contract between **PRISMIX Cloud Recall** and **PRISMIX Studio (`AudioCore3`)** / **PRISMIX-HCU**.

> **Important Legacy Note**: Existing `AudioCore3/src/cloud/supabase_client.cpp` currently queries `/rest/v1/prismix_presets` directly using an unauthenticated publishable key. Moving PRISMIX Studio to the `/api/v1/*` endpoints documented below introduces per-user authentication, device pairing, RLS isolation, and conflict-aware sync without breaking offline mixer operation.

---

## 1. Authentication & Authority Boundaries

1. **Web Users**: Authenticate with Supabase Auth (email/password + verification) via HTTP cookie sessions.
2. **PRISMIX Studio Host**: Authenticates using a revocable device bearer token (`Authorization: Bearer pmx_dev_<secret>`) obtained via the Device Pairing protocol.
3. **PRISMIX-HCU (RP2040)**: **Never** stores Cloud credentials or talks to the Cloud directly. HCU receives sync status summaries exclusively from its local PRISMIX Studio host over USB CDC.
4. **Never Embed**: Never place user passwords or `SUPABASE_SERVICE_ROLE_KEY` in PRISMIX Studio binaries or HCU firmware.

---

## 2. Device Pairing Protocol

```
PRISMIX Studio                         Cloud Recall API                      Authenticated User (Browser)
      |                                        |                                         |
      |-- POST /api/v1/devices/pairing ------->|                                         |
      |<- { session_id, pairing_code,          |                                         |
      |     exchange_secret, verification_url }|                                         |
      |                                        |                                         |
      |   (Display pairing_code to user)       |<-- POST /api/v1/devices/pairing/approve |
      |                                        |    { pairing_code, action: "approve" }  |
      |                                        |--> { status: "approved", device } ----->|
      |                                        |                                         |
      |-- POST /api/v1/devices/pairing/exchange|                                         |
      |   { session_id, exchange_secret }      |                                         |
      |<- { device_id, device_token } ---------|                                         |
```

- **Code lifetime**: 600 seconds (10 minutes), single-use, rate-limited.
- **Exchange**: Single-use; `device_token` is returned once and stored securely by PRISMIX Studio (OS keyring / protected local config).
- **Revocation**: `DELETE /api/v1/devices/{id}` immediately marks the device `revoked`; subsequent calls return `401 DEVICE_REVOKED`.

---

## 3. Versioned API Endpoints (`/api/v1`)

| Method & Route | Auth | Status | Description |
|---|---|---|---|
| `GET /api/v1/health` | Public | Implemented | Service & Supabase configuration readiness |
| `POST /api/v1/devices/pairing` | Public (RL) | Implemented | Initialize pairing session |
| `POST /api/v1/devices/pairing/approve` | User Session | Implemented | Approve/deny pairing code |
| `POST /api/v1/devices/pairing/exchange` | Exchange Secret | Implemented | Claim single-use device bearer token |
| `GET /api/v1/devices` | Session / Device | Implemented | List paired devices |
| `PATCH /api/v1/devices/{id}` | Session / Device | Implemented | Rename or update device SW/FW versions |
| `DELETE /api/v1/devices/{id}` | Session / Device | Implemented | Revoke device credentials |
| `GET /api/v1/scenes` | Session / Device | Implemented | List non-trashed scenes |
| `POST /api/v1/scenes` | Session / Device | Implemented | Create schema-versioned scene |
| `GET /api/v1/scenes/{id}` | Session / Device | Implemented | Get scene & immutable version history |
| `PUT /api/v1/scenes/{id}` | Session / Device | Implemented | Update scene (supports `expected_version` optimistic lock -> `409 VERSION_CONFLICT`) |
| `DELETE /api/v1/scenes/{id}` | Session / Device | Implemented | Move scene to Trash |
| `GET /api/v1/presets` | Session / Device | Implemented | List structured presets (`?preset_type=...`) |
| `POST /api/v1/presets` | Session / Device | Implemented | Create validated preset |
| `GET/PUT/DELETE /api/v1/presets/{id}` | Session / Device | Implemented | Read, update, or trash preset |
| `GET/POST /api/v1/fx` | Session / Device | Implemented | Built-in PRISMIX catalog + custom FX metadata |
| `GET/POST /api/v1/nam` | Session / Device | Implemented | List NAM assets / register Tone3000 attribution |
| `GET/POST /api/v1/files` | Session / Device | Implemented | Library search/filter/sort & validated multipart upload |
| `GET/PATCH/DELETE /api/v1/files/{id}` | Session / Device | Implemented | Metadata, rename, move, duplicate, trash/restore, permanent delete |
| `GET /api/v1/files/{id}/download` | Session / Device | Implemented | Short-lived (60s) signed URL for private Storage asset |
| `GET/POST /api/v1/sync` | Session / Device | Implemented | Offline-first sync status ledger & conflict resolution |
| `POST /api/v1/account/delete` | User Session | Implemented | Verified account & storage deletion |
| `GET /api/v1/tone3000/import` | Planned | Planned | Direct Tone3000 authenticated API fetch (pending official Tone3000 API credentials/contract) |

---

## 4. Scene & Preset Schemas (Aligned with `AudioCore3`)

### Scene (`schema_version = 1`)
Derived from `AudioCore3/src/cloud/scene_serializer.cpp`:
```json
{
  "app": "PRISMIX",
  "schema_version": 1,
  "channels": [
    {
      "id": 1,
      "name": "Vocal",
      "fader": 0.86,
      "pan": 0.5,
      "mute": false,
      "solo": false,
      "hpf_on": true,
      "hpf_frequency": 80,
      "eq_bypass": false,
      "eq_bands": [{ "freq": 80, "gain": 0, "q": 0.7, "enabled": true, "filter_type": 0 }],
      "geq_mode_active": false,
      "geq_bypass": false,
      "geq_gains": [0, 0, "...31 ISO bands"],
      "compressor": { "bypass": false, "threshold": -18, "ratio": 4, "attack": 10, "release": 80, "knee": 6, "makeup": 0 },
      "limiter": { "enabled": false, "ceiling_db": -0.1, "release_ms": 50 },
      "gate": { "on": true, "threshold": -48, "range": -60, "attack": 5, "hold": 50, "release": 120, "key_source": 0 },
      "fx_rack": [{ "uri": "http://audiocore.org/plugins/reverb", "bypassed": false, "enabled": true, "parameters": {} }]
    }
  ]
}
```
Any scene from a future or external schema version is preserved inside a versioned generic container (`generic_container: true`) without mutating unknown fields.

### Unresolved Integration Dependencies
- **Legacy `mixer_scene_v1.cfg` -> JSON converter**: PRISMIX Studio (`AudioCore3`) already converts internal `ChannelState` to JSON via `scene_serializer.cpp`. Text `.cfg` files can be stored and downloaded as raw files in Cloud Recall; server-side `.cfg` binary/line parsing is intentionally left to PRISMIX Studio so the Cloud never diverges from `AudioCore3` C++ parser rules.
- **Channel DSP Preset `.prxp` binary/text bidirectional sync**: `.prxp` files can be uploaded/downloaded directly; structured cloud editing covers JSON-formatted `channel`, `eq`, `geq`, `compressor`, `gate`, `limiter`, `dynamics`, and `pedalboard` presets.
- **Tone3000 Direct Fetch**: Currently supports manual metadata/attribution logging; automated Tone3000 download requires an authorized API token and per-model license verification.

---

## 5. Offline-First Synchronization & Conflict Handling

1. **Non-Blocking Requirement**: AudioCore's real-time audio callback must NEVER wait on network I/O. PRISMIX Studio persists scenes/presets locally first and enqueues sync jobs in a background worker.
2. **Optimistic Locking**: `PUT /api/v1/scenes/{id}` accepts `expected_version`. If the Cloud version has advanced, the server responds with `409 VERSION_CONFLICT` and never silently overwrites Cloud or Local data.
3. **Sync States**: `synced`, `local_newer`, `cloud_newer`, `both_modified`, `upload_pending`, `download_pending`, `failed`.
4. **Conflict Resolution**: Users resolve `both_modified` explicitly via `/devices` or Studio UI using `keep_local`, `keep_cloud`, or `keep_both`.

---

## 6. Standard Error Codes

- `400`: Validation error (Zod schema, invalid extension, magic-byte mismatch)
- `401`: `UNAUTHORIZED`, `INVALID_DEVICE_TOKEN`, `DEVICE_REVOKED`
- `403`: Forbidden / invalid exchange secret
- `404`: Resource not found (also returned by RLS for unauthorized cross-user reads)
- `409`: `VERSION_CONFLICT` or duplicate folder / already-exchanged pairing session
- `410`: Pairing session expired
- `429`: `RATE_LIMITED` (includes `Retry-After` header)
- `503`: `SUPABASE_NOT_CONFIGURED` / `SERVICE_UNCONFIGURED`
