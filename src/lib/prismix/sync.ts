export type ComputedSyncState =
  | "synced"
  | "local_newer"
  | "cloud_newer"
  | "both_modified";

export function computeSyncState(params: {
  localVersion: number;
  cloudVersion: number;
  localSha?: string | null;
  cloudSha?: string | null;
  lastSyncedSha?: string | null;
}): ComputedSyncState {
  const { localVersion, cloudVersion, localSha, cloudSha, lastSyncedSha } = params;
  if (localSha && cloudSha && localSha === cloudSha && localVersion === cloudVersion) {
    return "synced";
  }
  const localChanged = lastSyncedSha ? localSha !== lastSyncedSha : localVersion > cloudVersion;
  const cloudChanged = lastSyncedSha ? cloudSha !== lastSyncedSha : cloudVersion > localVersion;

  if (localChanged && cloudChanged && localSha !== cloudSha) {
    return "both_modified";
  }
  if (localVersion > cloudVersion || (localChanged && !cloudChanged)) {
    return "local_newer";
  }
  if (cloudVersion > localVersion || (cloudChanged && !localChanged)) {
    return "cloud_newer";
  }
  return "synced";
}
