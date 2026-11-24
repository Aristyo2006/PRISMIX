# Database Schema — PRISMIX Cloud Recall

Migrations live in `supabase/migrations/`:

- `0001_initial_schema.sql` — Tables, foreign keys, check constraints, unique indexes, and `updated_at` triggers.
- `0002_rls_and_storage.sql` — User provisioning trigger, storage usage ledger triggers, `FORCE ROW LEVEL SECURITY` policies, and private `prismix-vault` Storage bucket policies.

## Tables

| Table | Primary Key | Ownership Column | Purpose |
|---|---|---|---|
| `profiles` | `id` (UUID, FK `auth.users`) | `id` | User display name, email, storage quota |
| `storage_usage` | `user_id` (UUID, FK `auth.users`) | `user_id` | Trigger-maintained byte counts by asset type |
| `folders` | `id` (UUID) | `owner_id` | Hierarchical Drive-style folders + soft trash |
| `file_metadata` | `id` (UUID) | `owner_id` | Unified library index, SHA-256, MIME, storage path |
| `scenes` | `id` (UUID) | `owner_id` | Schema-versioned mixer scene metadata & JSON |
| `scene_versions` | `id` (UUID) | `owner_id` | Immutable per-save scene version history |
| `presets` | `id` (UUID) | `owner_id` | Channel, EQ, GEQ, Compressor, Gate, Limiter, Dynamics, Pedalboard |
| `fx_assets` | `id` (UUID) | `owner_id` | Custom/imported LV2 and FX parameter metadata |
| `nam_assets` | `id` (UUID) | `owner_id` | `.nam` model metadata, S905X MFLOPs budget, license/attribution |
| `devices` | `id` (UUID) | `owner_id` | Registered PRISMIX Studio/Console devices & `token_hash` |
| `device_pairing_sessions` | `id` (UUID) | `approved_by` | Short-lived single-use pairing code & exchange secret hashes |
| `shares` | `id` (UUID) | `owner_id` | Explicit user-to-user file sharing (`view`, `download`, `edit`) |
| `sync_records` | `id` (UUID) | `owner_id` | Per-device sync state & conflict resolution ledger |
| `audit_logs` | `id` (UUID) | `user_id` | Security audit log for profile, sharing, device events |

## Storage Cleanup Behavior

- **Soft delete (Trash)**: Sets `file_metadata.is_trashed = true` and `trashed_at = now()`, preserving the Storage object so Restore works without data loss.
- **Permanent delete (`DELETE /api/v1/files/{id}`)**: Queries `storage_path` and `artwork_path`, removes objects from `prismix-vault`, and only then deletes the `file_metadata` row (which cascades to `scenes`, `presets`, `fx_assets`, `nam_assets`, and `shares`).
- **Account deletion (`POST /api/v1/account/delete`)**: Enumerates all Storage paths owned by the user, removes them from `prismix-vault`, and deletes the `auth.users` record via Supabase Admin API, cascading all relational rows.
