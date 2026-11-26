import React from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Clock,
  FileAudio,
  FolderOpen,
  HardDrive,
  Layers,
  Radio,
  Sliders,
} from "lucide-react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { formatBytes, formatRelativeDate } from "@/lib/format";
import { getAuthenticatedSession } from "@/lib/supabase/server";
import { OOBE_COOKIE_NAME } from "@/lib/theme/tokens";

export default async function HomePage() {
  const { supabase, user, configured } = await getAuthenticatedSession();

  if (configured && !user) {
    const cookieStore = await cookies();
    const oobeDone = cookieStore.get(OOBE_COOKIE_NAME)?.value === "1";
    if (!oobeDone) {
      redirect("/welcome");
    }
  }

  let recentFiles: Array<{
    id: string;
    name: string;
    item_type: string;
    size_bytes: number;
    updated_at: string;
  }> = [];
  let recentScenes: Array<{
    id: string;
    name: string;
    current_version: number;
    channel_count: number;
    updated_at: string;
  }> = [];
  let recentPresets: Array<{
    id: string;
    name: string;
    preset_type: string;
    version: number;
    updated_at: string;
  }> = [];
  let devices: Array<{
    id: string;
    device_name: string;
    device_type: string;
    status: string;
    last_sync_at: string | null;
  }> = [];
  let usage = {
    total_bytes: 0,
    scene_bytes: 0,
    preset_bytes: 0,
    fx_bytes: 0,
    nam_bytes: 0,
    artwork_bytes: 0,
    other_bytes: 0,
  };
  let quotaBytes = 1073741824;

  if (supabase && user) {
    const [filesRes, scenesRes, presetsRes, devicesRes, usageRes, profileRes] =
      await Promise.all([
        supabase
          .from("file_metadata")
          .select("id, name, item_type, size_bytes, updated_at")
          .eq("owner_id", user.id)
          .eq("is_trashed", false)
          .order("updated_at", { ascending: false })
          .limit(8),
        supabase
          .from("scenes")
          .select("id, name, current_version, channel_count, updated_at")
          .eq("owner_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(4),
        supabase
          .from("presets")
          .select("id, name, preset_type, version, updated_at")
          .eq("owner_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(4),
        supabase
          .from("devices")
          .select("id, device_name, device_type, status, last_sync_at")
          .eq("owner_id", user.id)
          .neq("status", "revoked")
          .order("registered_at", { ascending: false })
          .limit(4),
        supabase
          .from("storage_usage")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("storage_quota_bytes")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

    recentFiles = filesRes.data ?? [];
    recentScenes = scenesRes.data ?? [];
    recentPresets = presetsRes.data ?? [];
    devices = devicesRes.data ?? [];
    if (usageRes.data) usage = usageRes.data;
    if (profileRes.data?.storage_quota_bytes) {
      quotaBytes = profileRes.data.storage_quota_bytes;
    }
  }

  return (
    <AuthenticatedShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">Home</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Recent items, connected devices, and storage.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            <Link
              href="/library"
              className="neu-control inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            >
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              My Library
            </Link>
            <Link
              href="/scenes"
              className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)]"
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              Scenes
            </Link>
          </div>
        </div>

        {/* Summary Row: Quick Access, Devices, Storage */}
        <div className="grid gap-5 md:grid-cols-3">
          {/* Quick Access: Scenes */}
          <RaisedPanel padding="md">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <Layers className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Quick Access: Scenes
              </h2>
              <Link href="/scenes" className="text-xs text-[var(--accent-primary)] hover:underline">
                View all
              </Link>
            </div>
            {recentScenes.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">No scenes saved yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                {recentScenes.map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-2 text-xs">
                    <Link
                      href={`/scenes?open=${s.id}`}
                      className="truncate font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      {s.name}
                    </Link>
                    <span className="ml-2 shrink-0 font-mono text-[11px] text-[var(--text-secondary)]">
                      v{s.current_version} · {s.channel_count}ch
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </RaisedPanel>

          {/* Quick Access: Presets */}
          <RaisedPanel padding="md">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <Sliders className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Quick Access: Presets
              </h2>
              <Link href="/presets" className="text-xs text-[var(--accent-primary)] hover:underline">
                View all
              </Link>
            </div>
            {recentPresets.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">No presets saved yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                {recentPresets.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2 text-xs">
                    <Link
                      href={`/presets?open=${p.id}`}
                      className="truncate font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      {p.name}
                    </Link>
                    <span className="neu-inset ml-2 shrink-0 rounded px-1.5 py-0.5 text-[10px] uppercase text-[var(--text-secondary)]">
                      {p.preset_type}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </RaisedPanel>

          {/* Storage Usage */}
          <RaisedPanel padding="md">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <HardDrive className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Storage Usage
              </h2>
              <span className="font-mono text-xs text-[var(--text-primary)]">
                {formatBytes(usage.total_bytes)} / {formatBytes(quotaBytes)}
              </span>
            </div>
            <InsetPanel padding="none" className="mt-3 h-2.5 w-full overflow-hidden rounded-full p-0.5">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)]"
                style={{
                  width: `${Math.min(100, Math.round((usage.total_bytes / Math.max(1, quotaBytes)) * 100))}%`,
                }}
              />
            </InsetPanel>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <dt>Scenes</dt>
                <dd className="font-mono text-[var(--text-primary)]">{formatBytes(usage.scene_bytes)}</dd>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <dt>Presets</dt>
                <dd className="font-mono text-[var(--text-primary)]">{formatBytes(usage.preset_bytes)}</dd>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <dt>FX Assets</dt>
                <dd className="font-mono text-[var(--text-primary)]">{formatBytes(usage.fx_bytes)}</dd>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <dt>NAM Models</dt>
                <dd className="font-mono text-[var(--text-primary)]">{formatBytes(usage.nam_bytes)}</dd>
              </div>
            </dl>
          </RaisedPanel>
        </div>

        {/* Recent Files & Connected Devices */}
        <div className="grid gap-5 lg:grid-cols-3">
          <RaisedPanel padding="md" className="lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Recent &amp; Recently Modified Files
              </h2>
              <Link
                href="/library"
                className="inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] hover:underline"
              >
                Browse all
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {recentFiles.length === 0 ? (
              <EmptyState
                icon={<FileAudio className="h-4 w-4" />}
                title="Your library is empty"
                description="Upload PRISMIX scenes, presets, FX bundles, or NAM models in My Library."
                action={
                  <Link
                    href="/library"
                    className="inline-flex h-8 items-center rounded-md bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)]"
                  >
                    Go to My Library
                  </Link>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                      <th className="py-2 font-medium">Name</th>
                      <th className="py-2 font-medium">Type</th>
                      <th className="py-2 font-medium">Size</th>
                      <th className="py-2 font-medium">Modified</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {recentFiles.map((file) => (
                      <tr key={file.id} className="hover:bg-[var(--surface-hover)]">
                        <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{file.name}</td>
                        <td className="py-2 pr-3 uppercase text-[var(--text-secondary)]">{file.item_type}</td>
                        <td className="py-2 pr-3 font-mono text-[var(--text-secondary)]">
                          {formatBytes(file.size_bytes)}
                        </td>
                        <td className="py-2 text-[var(--text-secondary)]">
                          {formatRelativeDate(file.updated_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </RaisedPanel>

          <RaisedPanel padding="md">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <Radio className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Connected Devices
              </h2>
              <Link href="/devices" className="text-xs text-[var(--accent-primary)] hover:underline">
                Manage
              </Link>
            </div>

            {devices.length === 0 ? (
              <EmptyState
                icon={<Radio className="h-4 w-4" />}
                title="No paired devices"
                description="Pair PRISMIX Studio using a pairing code from Devices."
                action={
                  <Link
                    href="/devices"
                    className="neu-control inline-flex h-8 items-center rounded-md px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                  >
                    Pair a Device
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {devices.map((dev) => (
                  <li key={dev.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[var(--text-primary)]">{dev.device_name}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                          dev.status === "active"
                            ? "bg-[var(--status-green-bg)] text-[var(--status-green)]"
                            : "neu-inset text-[var(--text-secondary)]"
                        }`}
                      >
                        {dev.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {dev.device_type} · Last sync: {formatRelativeDate(dev.last_sync_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </RaisedPanel>
        </div>
      </div>
    </AuthenticatedShell>
  );
}
