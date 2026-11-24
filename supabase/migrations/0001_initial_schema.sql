-- PRISMIX Cloud Recall — Migration 0001: Core Schema
-- Normalized PostgreSQL schema with UUID identifiers, ownership foreign keys,
-- integrity constraints, and indexes for library, scenes, presets, FX, NAM, devices, and sync.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function to maintain updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. User Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  storage_quota_bytes bigint NOT NULL DEFAULT 1073741824 CHECK (storage_quota_bytes > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Storage Usage (per-user aggregated quota ledger)
CREATE TABLE IF NOT EXISTS public.storage_usage (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_bytes bigint NOT NULL DEFAULT 0 CHECK (total_bytes >= 0),
  scene_bytes bigint NOT NULL DEFAULT 0 CHECK (scene_bytes >= 0),
  preset_bytes bigint NOT NULL DEFAULT 0 CHECK (preset_bytes >= 0),
  fx_bytes bigint NOT NULL DEFAULT 0 CHECK (fx_bytes >= 0),
  nam_bytes bigint NOT NULL DEFAULT 0 CHECK (nam_bytes >= 0),
  artwork_bytes bigint NOT NULL DEFAULT 0 CHECK (artwork_bytes >= 0),
  other_bytes bigint NOT NULL DEFAULT 0 CHECK (other_bytes >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_storage_usage_updated_at
  BEFORE UPDATE ON public.storage_usage
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Folders (hierarchical Google Drive-style folder tree)
CREATE TABLE IF NOT EXISTS public.folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.folders(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  is_trashed boolean NOT NULL DEFAULT false,
  trashed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT folders_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_folders_owner_parent
  ON public.folders (owner_id, parent_id, is_trashed);

CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_unique_sibling_name
  ON public.folders (
    owner_id,
    COALESCE(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  )
  WHERE NOT is_trashed;

CREATE TRIGGER trg_folders_updated_at
  BEFORE UPDATE ON public.folders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Unified File Metadata (Drive-style index for scenes, presets, fx, nam, artwork, and generic files)
CREATE TABLE IF NOT EXISTS public.file_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  folder_id uuid REFERENCES public.folders(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  item_type text NOT NULL CHECK (item_type IN ('scene', 'preset', 'fx', 'nam', 'artwork', 'other')),
  category text NOT NULL DEFAULT 'general',
  mime_type text NOT NULL DEFAULT 'application/octet-stream',
  extension text NOT NULL DEFAULT '',
  size_bytes bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  sha256 text,
  storage_bucket text NOT NULL DEFAULT 'prismix-vault',
  storage_path text,
  artwork_path text,
  device_compatibility text[] NOT NULL DEFAULT ARRAY['PRISMIX Studio']::text[],
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version >= 1),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_trashed boolean NOT NULL DEFAULT false,
  trashed_at timestamptz,
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_file_metadata_owner_active
  ON public.file_metadata (owner_id, is_trashed, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_file_metadata_folder
  ON public.file_metadata (owner_id, folder_id, is_trashed);

CREATE INDEX IF NOT EXISTS idx_file_metadata_type
  ON public.file_metadata (owner_id, item_type, is_trashed);

CREATE INDEX IF NOT EXISTS idx_file_metadata_name_search
  ON public.file_metadata USING gin (to_tsvector('simple', name || ' ' || category));

CREATE TRIGGER trg_file_metadata_updated_at
  BEFORE UPDATE ON public.file_metadata
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Scenes (Versioned PRISMIX Mixer Configurations)
CREATE TABLE IF NOT EXISTS public.scenes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id uuid UNIQUE REFERENCES public.file_metadata(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version >= 1),
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version >= 1),
  channel_count integer NOT NULL DEFAULT 0 CHECK (channel_count BETWEEN 0 AND 32),
  aux_count integer NOT NULL DEFAULT 4 CHECK (aux_count BETWEEN 0 AND 16),
  sample_rate integer NOT NULL DEFAULT 48000 CHECK (sample_rate IN (44100, 48000, 88200, 96000)),
  config_json jsonb,
  device_compatibility text[] NOT NULL DEFAULT ARRAY['PRISMIX Studio', 'PRISMIX-HCU']::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scenes_owner ON public.scenes (owner_id, updated_at DESC);

CREATE TRIGGER trg_scenes_updated_at
  BEFORE UPDATE ON public.scenes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Scene Version History (immutable snapshot log)
CREATE TABLE IF NOT EXISTS public.scene_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scene_id uuid NOT NULL REFERENCES public.scenes(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version_number integer NOT NULL CHECK (version_number >= 1),
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version >= 1),
  sha256 text,
  storage_path text,
  config_json jsonb,
  change_note text NOT NULL DEFAULT '',
  source_device_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scene_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_scene_versions_scene
  ON public.scene_versions (scene_id, version_number DESC);

-- 7. Presets (Channel, EQ, GEQ, Compressor, Gate, Limiter, Dynamics, Pedalboard)
CREATE TABLE IF NOT EXISTS public.presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id uuid UNIQUE REFERENCES public.file_metadata(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  preset_type text NOT NULL CHECK (
    preset_type IN ('channel', 'eq', 'geq', 'compressor', 'gate', 'limiter', 'dynamics', 'pedalboard')
  ),
  author text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  schema_version integer NOT NULL DEFAULT 1 CHECK (schema_version >= 1),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  parameters_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  device_compatibility text[] NOT NULL DEFAULT ARRAY['PRISMIX Studio']::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_presets_owner_type
  ON public.presets (owner_id, preset_type, updated_at DESC);

CREATE TRIGGER trg_presets_updated_at
  BEFORE UPDATE ON public.presets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. FX Assets (Built-in PRISMIX processors & user-imported LV2/external FX metadata)
CREATE TABLE IF NOT EXISTS public.fx_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id uuid UNIQUE REFERENCES public.file_metadata(id) ON DELETE CASCADE,
  uri text NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  category text NOT NULL DEFAULT 'Effect',
  author text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  source_type text NOT NULL CHECK (source_type IN ('builtin', 'lv2', 'external')),
  is_live_dsp boolean NOT NULL DEFAULT true,
  supports_mono boolean NOT NULL DEFAULT true,
  supports_stereo boolean NOT NULL DEFAULT true,
  parameter_schema jsonb NOT NULL DEFAULT '[]'::jsonb,
  parameters_values jsonb NOT NULL DEFAULT '{}'::jsonb,
  artwork_path text,
  compatibility text[] NOT NULL DEFAULT ARRAY['PRISMIX Studio']::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fx_assets_owner_category
  ON public.fx_assets (owner_id, category, updated_at DESC);

CREATE TRIGGER trg_fx_assets_updated_at
  BEFORE UPDATE ON public.fx_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. NAM Assets (Neural Amp Modeler models + Tone3000 attribution & license metadata)
CREATE TABLE IF NOT EXISTS public.nam_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id uuid UNIQUE REFERENCES public.file_metadata(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  author text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  source_name text NOT NULL DEFAULT 'upload' CHECK (source_name IN ('upload', 'tone3000', 'prismix_bundle')),
  source_url text,
  license_type text NOT NULL DEFAULT 'unspecified',
  attribution_text text NOT NULL DEFAULT '',
  model_version text NOT NULL DEFAULT '0.5.0',
  architecture text NOT NULL DEFAULT 'Unknown' CHECK (architecture IN ('Linear', 'LSTM', 'WaveNet', 'Unknown')),
  sample_rate integer NOT NULL DEFAULT 48000,
  estimated_mflops integer NOT NULL DEFAULT 0 CHECK (estimated_mflops >= 0),
  meets_realtime_budget boolean NOT NULL DEFAULT true,
  validation_error text NOT NULL DEFAULT '',
  artwork_path text,
  compatibility text[] NOT NULL DEFAULT ARRAY['PRISMIX Studio']::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nam_assets_owner
  ON public.nam_assets (owner_id, architecture, updated_at DESC);

CREATE TRIGGER trg_nam_assets_updated_at
  BEFORE UPDATE ON public.nam_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. Devices (Registered PRISMIX Studio / Console hardware & software instances)
CREATE TABLE IF NOT EXISTS public.devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_name text NOT NULL CHECK (char_length(trim(device_name)) BETWEEN 1 AND 120),
  device_type text NOT NULL CHECK (device_type IN ('prismix_studio', 'prismix_console', 'prismix_hcu_bridge')),
  hardware_id text,
  firmware_version text NOT NULL DEFAULT '',
  software_version text NOT NULL DEFAULT '',
  token_hash text NOT NULL UNIQUE,
  token_prefix text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'offline', 'revoked')),
  last_sync_at timestamptz,
  registered_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_devices_owner_status
  ON public.devices (owner_id, status);

CREATE TRIGGER trg_devices_updated_at
  BEFORE UPDATE ON public.devices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Device Pairing Sessions (Short-lived, single-use, unpredictable pairing flow)
CREATE TABLE IF NOT EXISTS public.device_pairing_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pairing_code_hash text NOT NULL UNIQUE,
  pairing_code_hint text NOT NULL,
  device_name text NOT NULL CHECK (char_length(trim(device_name)) BETWEEN 1 AND 120),
  device_type text NOT NULL CHECK (device_type IN ('prismix_studio', 'prismix_console', 'prismix_hcu_bridge')),
  hardware_id text,
  firmware_version text NOT NULL DEFAULT '',
  software_version text NOT NULL DEFAULT '',
  requested_ip_hash text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'exchanged', 'expired', 'denied')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  approved_device_id uuid REFERENCES public.devices(id) ON DELETE SET NULL,
  exchange_secret_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_pairing_expires
  ON public.device_pairing_sessions (status, expires_at);

-- 12. Shares (Explicit user-to-user sharing)
CREATE TABLE IF NOT EXISTS public.shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES public.file_metadata(id) ON DELETE CASCADE,
  shared_with_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  shared_with_email text NOT NULL,
  permission text NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'download', 'edit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  CONSTRAINT shares_no_self_share CHECK (shared_with_user_id IS NULL OR shared_with_user_id <> owner_id)
);

CREATE INDEX IF NOT EXISTS idx_shares_recipient
  ON public.shares (shared_with_user_id, file_id);

CREATE INDEX IF NOT EXISTS idx_shares_owner
  ON public.shares (owner_id, file_id);

-- 13. Sync Records (Offline-first synchronization state & conflict tracking)
CREATE TABLE IF NOT EXISTS public.sync_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id uuid NOT NULL REFERENCES public.devices(id) ON DELETE CASCADE,
  resource_type text NOT NULL CHECK (resource_type IN ('scene', 'preset', 'fx', 'nam')),
  resource_id uuid NOT NULL,
  local_version integer NOT NULL DEFAULT 1,
  cloud_version integer NOT NULL DEFAULT 1,
  local_sha256 text,
  cloud_sha256 text,
  sync_state text NOT NULL DEFAULT 'synced' CHECK (
    sync_state IN ('synced', 'local_newer', 'cloud_newer', 'both_modified', 'upload_pending', 'download_pending', 'failed')
  ),
  conflict_resolution text CHECK (conflict_resolution IN ('keep_local', 'keep_cloud', 'keep_both', 'manual_pending')),
  error_message text,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (device_id, resource_type, resource_id)
);

CREATE INDEX IF NOT EXISTS idx_sync_records_owner_state
  ON public.sync_records (owner_id, sync_state, updated_at DESC);

CREATE TRIGGER trg_sync_records_updated_at
  BEFORE UPDATE ON public.sync_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. Security Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_type text NOT NULL DEFAULT 'user' CHECK (actor_type IN ('user', 'device', 'system')),
  action text NOT NULL,
  resource_type text NOT NULL DEFAULT '',
  resource_id text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_time
  ON public.audit_logs (user_id, created_at DESC);
