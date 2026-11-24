-- PRISMIX Cloud Recall — Migration 0002: Row Level Security, Triggers, and Private Storage

-- =============================================================================
-- 1. Automatic User Provisioning & Storage Usage Ledger Maintenance
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.storage_usage (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.recalculate_storage_usage(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.storage_usage (
    user_id,
    total_bytes,
    scene_bytes,
    preset_bytes,
    fx_bytes,
    nam_bytes,
    artwork_bytes,
    other_bytes
  )
  SELECT
    target_user_id,
    COALESCE(SUM(size_bytes), 0),
    COALESCE(SUM(size_bytes) FILTER (WHERE item_type = 'scene'), 0),
    COALESCE(SUM(size_bytes) FILTER (WHERE item_type = 'preset'), 0),
    COALESCE(SUM(size_bytes) FILTER (WHERE item_type = 'fx'), 0),
    COALESCE(SUM(size_bytes) FILTER (WHERE item_type = 'nam'), 0),
    COALESCE(SUM(size_bytes) FILTER (WHERE item_type = 'artwork'), 0),
    COALESCE(SUM(size_bytes) FILTER (WHERE item_type = 'other'), 0)
  FROM public.file_metadata
  WHERE owner_id = target_user_id
  ON CONFLICT (user_id) DO UPDATE SET
    total_bytes = EXCLUDED.total_bytes,
    scene_bytes = EXCLUDED.scene_bytes,
    preset_bytes = EXCLUDED.preset_bytes,
    fx_bytes = EXCLUDED.fx_bytes,
    nam_bytes = EXCLUDED.nam_bytes,
    artwork_bytes = EXCLUDED.artwork_bytes,
    other_bytes = EXCLUDED.other_bytes,
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sync_storage_usage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_storage_usage(OLD.owner_id);
    RETURN OLD;
  END IF;

  PERFORM public.recalculate_storage_usage(NEW.owner_id);
  IF TG_OP = 'UPDATE' AND OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN
    PERFORM public.recalculate_storage_usage(OLD.owner_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_file_metadata_storage_usage ON public.file_metadata;
CREATE TRIGGER trg_file_metadata_storage_usage
  AFTER INSERT OR UPDATE OF size_bytes, item_type, owner_id OR DELETE ON public.file_metadata
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_storage_usage();

-- =============================================================================
-- 2. Enable & Force Row Level Security on All Tables
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.storage_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_usage FORCE ROW LEVEL SECURITY;

ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders FORCE ROW LEVEL SECURITY;

ALTER TABLE public.file_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_metadata FORCE ROW LEVEL SECURITY;

ALTER TABLE public.scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.scene_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scene_versions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presets FORCE ROW LEVEL SECURITY;

ALTER TABLE public.fx_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fx_assets FORCE ROW LEVEL SECURITY;

ALTER TABLE public.nam_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nam_assets FORCE ROW LEVEL SECURITY;

ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices FORCE ROW LEVEL SECURITY;

ALTER TABLE public.device_pairing_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_pairing_sessions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shares FORCE ROW LEVEL SECURITY;

ALTER TABLE public.sync_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_records FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- 3. RLS Policies
-- =============================================================================

-- Profiles: owner read/insert/update only
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Storage usage: owner read-only (mutations via triggers only)
CREATE POLICY storage_usage_select_own ON public.storage_usage
  FOR SELECT USING (auth.uid() = user_id);

-- Folders: strict owner isolation
CREATE POLICY folders_all_own ON public.folders
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Helper check for active share access
CREATE OR REPLACE FUNCTION public.has_file_share_access(target_file_id uuid, required_edit boolean DEFAULT false)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shares s
    WHERE s.file_id = target_file_id
      AND s.shared_with_user_id = auth.uid()
      AND (s.expires_at IS NULL OR s.expires_at > now())
      AND (NOT required_edit OR s.permission = 'edit')
  );
$$;

-- File Metadata: owner full access; shared recipients read (or update if 'edit')
CREATE POLICY file_metadata_select ON public.file_metadata
  FOR SELECT USING (
    auth.uid() = owner_id
    OR (NOT is_trashed AND public.has_file_share_access(id, false))
  );
CREATE POLICY file_metadata_insert ON public.file_metadata
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY file_metadata_update ON public.file_metadata
  FOR UPDATE USING (
    auth.uid() = owner_id
    OR (NOT is_trashed AND public.has_file_share_access(id, true))
  ) WITH CHECK (
    auth.uid() = owner_id
    OR (NOT is_trashed AND public.has_file_share_access(id, true))
  );
CREATE POLICY file_metadata_delete ON public.file_metadata
  FOR DELETE USING (auth.uid() = owner_id);

-- Scenes: owner full access; shared recipients read
CREATE POLICY scenes_select ON public.scenes
  FOR SELECT USING (
    auth.uid() = owner_id
    OR (file_id IS NOT NULL AND public.has_file_share_access(file_id, false))
  );
CREATE POLICY scenes_insert ON public.scenes
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY scenes_update ON public.scenes
  FOR UPDATE USING (
    auth.uid() = owner_id
    OR (file_id IS NOT NULL AND public.has_file_share_access(file_id, true))
  ) WITH CHECK (
    auth.uid() = owner_id
    OR (file_id IS NOT NULL AND public.has_file_share_access(file_id, true))
  );
CREATE POLICY scenes_delete ON public.scenes
  FOR DELETE USING (auth.uid() = owner_id);

-- Scene Versions: owner isolation
CREATE POLICY scene_versions_all_own ON public.scene_versions
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Presets: owner full access; shared recipients read
CREATE POLICY presets_select ON public.presets
  FOR SELECT USING (
    auth.uid() = owner_id
    OR (file_id IS NOT NULL AND public.has_file_share_access(file_id, false))
  );
CREATE POLICY presets_insert ON public.presets
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY presets_update ON public.presets
  FOR UPDATE USING (
    auth.uid() = owner_id
    OR (file_id IS NOT NULL AND public.has_file_share_access(file_id, true))
  ) WITH CHECK (
    auth.uid() = owner_id
    OR (file_id IS NOT NULL AND public.has_file_share_access(file_id, true))
  );
CREATE POLICY presets_delete ON public.presets
  FOR DELETE USING (auth.uid() = owner_id);

-- FX Assets & NAM Assets: strict owner isolation
CREATE POLICY fx_assets_all_own ON public.fx_assets
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY nam_assets_all_own ON public.nam_assets
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Devices: owner isolation (note: token_hash is never returned in client queries)
CREATE POLICY devices_all_own ON public.devices
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Device pairing sessions: no direct client PostgREST read/write; handled via verified server routes
-- Authenticated user may view sessions they approved.
CREATE POLICY pairing_select_approved_by ON public.device_pairing_sessions
  FOR SELECT USING (auth.uid() = approved_by);

-- Shares: owner manages; recipient can read shares granted to them
CREATE POLICY shares_owner_all ON public.shares
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY shares_recipient_select ON public.shares
  FOR SELECT USING (auth.uid() = shared_with_user_id);

-- Sync Records: owner isolation
CREATE POLICY sync_records_all_own ON public.sync_records
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Audit Logs: owner read-only
CREATE POLICY audit_logs_select_own ON public.audit_logs
  FOR SELECT USING (auth.uid() = user_id);

-- =============================================================================
-- 4. Private Storage Bucket & Path-Based Ownership RLS
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('prismix-vault', 'prismix-vault', false, 52428800)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800;

CREATE POLICY vault_objects_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'prismix-vault'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY vault_objects_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'prismix-vault'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY vault_objects_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'prismix-vault'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'prismix-vault'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY vault_objects_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'prismix-vault'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
