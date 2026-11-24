export type ItemType = "scene" | "preset" | "fx" | "nam" | "artwork" | "other";

export type PresetType =
  | "channel"
  | "eq"
  | "geq"
  | "compressor"
  | "gate"
  | "limiter"
  | "dynamics"
  | "pedalboard";

export type FxSourceType = "builtin" | "lv2" | "external";
export type NamSourceName = "upload" | "tone3000" | "prismix_bundle";
export type NamArchitecture = "Linear" | "LSTM" | "WaveNet" | "Unknown";

export type DeviceType = "prismix_studio" | "prismix_console" | "prismix_hcu_bridge";
export type DeviceStatus = "active" | "offline" | "revoked";
export type PairingStatus = "pending" | "approved" | "exchanged" | "expired" | "denied";
export type SharePermission = "view" | "download" | "edit";

export type SyncState =
  | "synced"
  | "local_newer"
  | "cloud_newer"
  | "both_modified"
  | "upload_pending"
  | "download_pending"
  | "failed";

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  storage_quota_bytes: number;
  created_at: string;
  updated_at: string;
}

export interface StorageUsage {
  user_id: string;
  total_bytes: number;
  scene_bytes: number;
  preset_bytes: number;
  fx_bytes: number;
  nam_bytes: number;
  artwork_bytes: number;
  other_bytes: number;
  updated_at: string;
}

export interface Folder {
  id: string;
  owner_id: string;
  parent_id: string | null;
  name: string;
  is_trashed: boolean;
  trashed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FileMetadata {
  id: string;
  owner_id: string;
  folder_id: string | null;
  name: string;
  item_type: ItemType;
  category: string;
  mime_type: string;
  extension: string;
  size_bytes: number;
  sha256: string | null;
  storage_bucket: string;
  storage_path: string | null;
  artwork_path: string | null;
  device_compatibility: string[];
  schema_version: number;
  version: number;
  is_trashed: boolean;
  trashed_at: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SceneRecord {
  id: string;
  owner_id: string;
  file_id: string | null;
  name: string;
  description: string;
  schema_version: number;
  current_version: number;
  channel_count: number;
  aux_count: number;
  sample_rate: number;
  config_json: Record<string, unknown> | null;
  device_compatibility: string[];
  created_at: string;
  updated_at: string;
}

export interface SceneVersionRecord {
  id: string;
  scene_id: string;
  owner_id: string;
  version_number: number;
  schema_version: number;
  sha256: string | null;
  storage_path: string | null;
  config_json: Record<string, unknown> | null;
  change_note: string;
  source_device_id: string | null;
  created_at: string;
}

export interface PresetRecord {
  id: string;
  owner_id: string;
  file_id: string | null;
  name: string;
  preset_type: PresetType;
  author: string;
  description: string;
  schema_version: number;
  version: number;
  parameters_json: Record<string, unknown>;
  device_compatibility: string[];
  created_at: string;
  updated_at: string;
}

export interface FxAssetRecord {
  id: string;
  owner_id: string;
  file_id: string | null;
  uri: string;
  name: string;
  category: string;
  author: string;
  description: string;
  source_type: FxSourceType;
  is_live_dsp: boolean;
  supports_mono: boolean;
  supports_stereo: boolean;
  parameter_schema: unknown[];
  parameters_values: Record<string, number>;
  artwork_path: string | null;
  compatibility: string[];
  created_at: string;
  updated_at: string;
}

export interface NamAssetRecord {
  id: string;
  owner_id: string;
  file_id: string | null;
  name: string;
  author: string;
  description: string;
  source_name: NamSourceName;
  source_url: string | null;
  license_type: string;
  attribution_text: string;
  model_version: string;
  architecture: NamArchitecture;
  sample_rate: number;
  estimated_mflops: number;
  meets_realtime_budget: boolean;
  validation_error: string;
  artwork_path: string | null;
  compatibility: string[];
  created_at: string;
  updated_at: string;
}

export interface DeviceRecord {
  id: string;
  owner_id: string;
  device_name: string;
  device_type: DeviceType;
  hardware_id: string | null;
  firmware_version: string;
  software_version: string;
  token_prefix: string;
  status: DeviceStatus;
  last_sync_at: string | null;
  registered_at: string;
  revoked_at: string | null;
  updated_at: string;
}

export interface ShareRecord {
  id: string;
  owner_id: string;
  file_id: string;
  shared_with_user_id: string | null;
  shared_with_email: string;
  permission: SharePermission;
  created_at: string;
  expires_at: string | null;
}

export interface SyncRecord {
  id: string;
  owner_id: string;
  device_id: string;
  resource_type: "scene" | "preset" | "fx" | "nam";
  resource_id: string;
  local_version: number;
  cloud_version: number;
  local_sha256: string | null;
  cloud_sha256: string | null;
  sync_state: SyncState;
  conflict_resolution: "keep_local" | "keep_cloud" | "keep_both" | "manual_pending" | null;
  error_message: string | null;
  last_attempt_at: string;
  created_at: string;
  updated_at: string;
}
