"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Pencil, Radio, RefreshCw, ShieldAlert, XCircle } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { RaisedPanel } from "@/components/ui/NeumorphicSurface";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  StatusBanner,
  formatRelativeDate,
} from "@/components/ui/Primitives";
import type { DeviceRecord, SyncRecord } from "@/types/database";

interface SyncWithDevice extends SyncRecord {
  devices?: { device_name: string; device_type: string; status: string } | null;
}

export function DevicesWorkspace({ initialCode = "" }: { initialCode?: string }) {
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [syncRecords, setSyncRecords] = useState<SyncWithDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [pairingCode, setPairingCode] = useState(initialCode);
  const [pairingBusy, setPairingBusy] = useState(false);

  const [renameDevice, setRenameDevice] = useState<DeviceRecord | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<DeviceRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadAll = useCallback(async () => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [devRes, syncRes] = await Promise.all([
          fetch("/api/v1/devices"),
          fetch("/api/v1/sync"),
        ]);
        const [devData, syncData] = await Promise.all([devRes.json(), syncRes.json()]);
        if (!active) return;
        if (!devRes.ok) throw new Error(devData.error || "Failed to load devices.");
        if (!syncRes.ok) throw new Error(syncData.error || "Failed to load sync records.");

        setDevices(devData.devices ?? []);
        setSyncRecords(syncData.sync_records ?? []);
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load device state.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const handlePairingDecision = async (action: "approve" | "deny") => {
    if (!pairingCode.trim()) return;
    setPairingBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/devices/pairing/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pairing_code: pairingCode.trim(), action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Pairing action failed.");

      setPairingCode("");
      setStatusMsg(
        action === "approve"
          ? `Approved device "${data.device?.device_name}". PRISMIX Studio can now exchange its session token.`
          : "Pairing request denied.",
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pairing action failed.");
    } finally {
      setPairingBusy(false);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameDevice || !renameValue.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/devices/${renameDevice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_name: renameValue.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Rename failed.");
      setRenameDevice(null);
      setStatusMsg(`Renamed device to "${data.device.device_name}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rename failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/devices/${revokeTarget.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Revocation failed.");
      setRevokeTarget(null);
      setStatusMsg(`Revoked credentials for "${revokeTarget.device_name}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revocation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleResolveConflict = async (
    record: SyncWithDevice,
    resolution: "keep_local" | "keep_cloud" | "keep_both",
  ) => {
    setError(null);
    try {
      const res = await fetch("/api/v1/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: record.device_id,
          resource_type: record.resource_type,
          resource_id: record.resource_id,
          local_version: record.local_version,
          cloud_version: record.cloud_version,
          local_sha256: record.local_sha256,
          cloud_sha256: record.cloud_sha256,
          resolution,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Conflict resolution failed.");
      setStatusMsg(`Recorded resolution (${resolution}) for ${record.resource_type}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conflict resolution failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Devices &amp; Synchronization
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Approve PRISMIX Studio pairing requests, manage revocable device tokens, and resolve sync conflicts.
          </p>
        </div>
        <NeumorphicButton variant="secondary" onClick={() => void loadAll()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </NeumorphicButton>
      </div>

      {error ? <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} /> : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      <RaisedPanel padding="md">
        <div className="flex items-start gap-3">
          <div className="neu-control flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--accent-primary)]">
            <KeyRound className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Pair a PRISMIX Device
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Enter the single-use pairing code displayed by PRISMIX Studio. Codes expire after 10
              minutes. HCU surfaces connect through their local PRISMIX Studio host and never hold
              Cloud credentials directly.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <NeumorphicInput
                type="text"
                value={pairingCode}
                onChange={(e) => setPairingCode(e.target.value.toUpperCase())}
                placeholder="XXXX-XXXX"
                aria-label="Device pairing code"
                className="w-48 font-mono tracking-wider"
              />
              <NeumorphicButton
                variant="primary"
                disabled={pairingBusy || !pairingCode.trim()}
                onClick={() => void handlePairingDecision("approve")}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve Pairing
              </NeumorphicButton>
              <NeumorphicButton
                variant="secondary"
                disabled={pairingBusy || !pairingCode.trim()}
                onClick={() => void handlePairingDecision("deny")}
                className="text-[var(--status-red)]"
              >
                <XCircle className="h-3.5 w-3.5" />
                Deny
              </NeumorphicButton>
            </div>
          </div>
        </div>
      </RaisedPanel>

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Registered Devices
        </h2>
        {loading ? (
          <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-secondary)]">
            Loading devices...
          </RaisedPanel>
        ) : devices.length === 0 ? (
          <EmptyState
            icon={<Radio className="h-4 w-4" />}
            title="No paired devices"
            description="Request a pairing session from PRISMIX Studio and approve the pairing code above."
          />
        ) : (
          <RaisedPanel padding="none" className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                  <th className="px-3 py-2.5 font-medium">Device</th>
                  <th className="px-3 py-2.5 font-medium">Type</th>
                  <th className="px-3 py-2.5 font-medium">Versions</th>
                  <th className="px-3 py-2.5 font-medium">Token Prefix</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Last Sync</th>
                  <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {devices.map((d) => (
                  <tr key={d.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-[var(--text-primary)]">{d.device_name}</div>
                      {d.hardware_id ? (
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">
                          HW: {d.hardware_id}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-primary)]">{d.device_type}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                      SW {d.software_version || "—"} · FW {d.firmware_version || "—"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                      {d.token_prefix}…
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                          d.status === "active"
                            ? "bg-[var(--status-green-bg)] text-[var(--status-green)]"
                            : d.status === "revoked"
                              ? "bg-[var(--status-red-bg)] text-[var(--status-red)]"
                              : "neu-inset text-[var(--text-secondary)]"
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-secondary)]">
                      {formatRelativeDate(d.last_sync_at)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRenameDevice(d);
                            setRenameValue(d.device_name);
                          }}
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                          title="Rename device"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {d.status !== "revoked" ? (
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(d)}
                            className="inline-flex items-center gap-1 rounded border border-[var(--status-red)]/40 bg-[var(--status-red-bg)] px-2 py-1 text-[11px] text-[var(--status-red)]"
                          >
                            <ShieldAlert className="h-3 w-3" />
                            Revoke
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </RaisedPanel>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Synchronization Status &amp; Conflicts
        </h2>
        {syncRecords.length === 0 ? (
          <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-muted)]">
            No synchronization records reported by paired devices yet.
          </RaisedPanel>
        ) : (
          <RaisedPanel padding="none" className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                  <th className="px-3 py-2.5 font-medium">Resource</th>
                  <th className="px-3 py-2.5 font-medium">Device</th>
                  <th className="px-3 py-2.5 font-medium">Versions (Local / Cloud)</th>
                  <th className="px-3 py-2.5 font-medium">State</th>
                  <th className="px-3 py-2.5 font-medium">Updated</th>
                  <th className="px-3 py-2.5 text-right font-medium">Resolution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {syncRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-3 py-2.5">
                      <span className="uppercase text-[var(--accent-primary)]">
                        {rec.resource_type}
                      </span>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">
                        {rec.resource_id}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-primary)]">
                      {rec.devices?.device_name || rec.device_id}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text-primary)]">
                      v{rec.local_version} / v{rec.cloud_version}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                          rec.sync_state === "synced"
                            ? "bg-[var(--status-green-bg)] text-[var(--status-green)]"
                            : rec.sync_state === "both_modified" || rec.sync_state === "failed"
                              ? "bg-[var(--status-red-bg)] text-[var(--status-red)]"
                              : "bg-[var(--status-amber-bg)] text-[var(--status-amber)]"
                        }`}
                      >
                        {rec.sync_state.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-secondary)]">
                      {formatRelativeDate(rec.last_attempt_at)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {rec.sync_state !== "synced" ? (
                        <div className="inline-flex gap-1">
                          <NeumorphicButton
                            size="sm"
                            onClick={() => void handleResolveConflict(rec, "keep_local")}
                          >
                            Keep Local
                          </NeumorphicButton>
                          <NeumorphicButton
                            size="sm"
                            onClick={() => void handleResolveConflict(rec, "keep_cloud")}
                          >
                            Keep Cloud
                          </NeumorphicButton>
                          <NeumorphicButton
                            size="sm"
                            variant="primary"
                            onClick={() => void handleResolveConflict(rec, "keep_both")}
                          >
                            Keep Both
                          </NeumorphicButton>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {rec.conflict_resolution || "Up to date"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </RaisedPanel>
        )}
      </section>

      <Modal
        open={Boolean(renameDevice)}
        onClose={() => setRenameDevice(null)}
        title="Rename Device"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <NeumorphicInput
            type="text"
            required
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <NeumorphicButton variant="secondary" onClick={() => setRenameDevice(null)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busy}>
              Save
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke Device Credentials"
        message={`Immediately revoke access for "${revokeTarget?.device_name}"? That device will no longer be able to sync until re-paired.`}
        confirmLabel="Revoke Token"
        destructive
        busy={busy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => void handleRevoke()}
      />
    </div>
  );
}
