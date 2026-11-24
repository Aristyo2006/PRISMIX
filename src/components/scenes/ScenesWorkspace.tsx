"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Copy, Download, Layers, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { SceneEditor } from "@/components/editors/SceneEditor";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput, NeumorphicSelect } from "@/components/ui/NeumorphicInput";
import { RaisedPanel } from "@/components/ui/NeumorphicSurface";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  StatusBanner,
  formatRelativeDate,
} from "@/components/ui/Primitives";
import type { SceneRecord, SceneVersionRecord } from "@/types/database";

export function ScenesWorkspace({ initialOpenId }: { initialOpenId?: string }) {
  const [scenes, setScenes] = useState<SceneRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [activeScene, setActiveScene] = useState<SceneRecord | null>(null);
  const [activeVersions, setActiveVersions] = useState<SceneVersionRecord[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newChannels, setNewChannels] = useState(4);
  const [newSampleRate, setNewSampleRate] = useState<44100 | 48000 | 88200 | 96000>(48000);
  const [busy, setBusy] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SceneRecord | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const openSceneEditor = useCallback(async (sceneId: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/v1/scenes/${sceneId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load scene details.");
      setActiveScene(data.scene);
      setActiveVersions(data.versions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scene.");
    }
  }, []);

  const loadScenes = useCallback(async () => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/v1/scenes");
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Failed to load scenes.");
        const list = (data.scenes ?? []) as SceneRecord[];
        setScenes(list);
        setError(null);

        if (initialOpenId) {
          const found = list.find((s) => s.id === initialOpenId);
          if (found) await openSceneEditor(found.id);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load scenes.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialOpenId, openSceneEditor, refreshKey]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/scenes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          channel_count: newChannels,
          sample_rate: newSampleRate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create scene.");
      setNewName("");
      setNewDesc("");
      setCreateOpen(false);
      setStatusMsg(`Created scene "${data.scene.name}".`);
      await loadScenes();
      await openSceneEditor(data.scene.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create scene.");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadScene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("item_type", "scene");
      const res = await fetch("/api/v1/files", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scene upload failed.");
      setUploadFile(null);
      setUploadOpen(false);
      setStatusMsg(`Uploaded scene "${data.file.name}".`);
      await loadScenes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scene upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (scene: SceneRecord) => {
    setError(null);
    try {
      const res = await fetch("/api/v1/scenes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${scene.name} (Copy)`,
          description: scene.description,
          schema_version: scene.schema_version,
          sample_rate: scene.sample_rate,
          channel_count: scene.channel_count,
          aux_count: scene.aux_count,
          device_compatibility: scene.device_compatibility,
          config_json: scene.config_json,
          change_note: `Duplicated from ${scene.name} v${scene.current_version}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Duplicate failed.");
      setStatusMsg(`Duplicated "${scene.name}".`);
      await loadScenes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duplicate failed.");
    }
  };

  const handleDownload = (scene: SceneRecord) => {
    const content = JSON.stringify(scene.config_json ?? {}, null, 2);
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scene.name.replace(/[^a-zA-Z0-9._-]/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/scenes/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to delete scene.");
      }
      if (activeScene?.id === deleteTarget.id) setActiveScene(null);
      setDeleteTarget(null);
      setStatusMsg("Scene moved to Trash.");
      await loadScenes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Scenes</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Schema-versioned PRISMIX mixer configurations with strip editing and immutable version history.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <NeumorphicButton variant="secondary" onClick={() => setUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Upload Scene
          </NeumorphicButton>
          <NeumorphicButton variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Scene
          </NeumorphicButton>
        </div>
      </div>

      {error ? <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} /> : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      {activeScene ? (
        <SceneEditor
          key={`${activeScene.id}-${activeScene.current_version}`}
          scene={activeScene}
          versions={activeVersions}
          onCancel={() => setActiveScene(null)}
          onSaved={async (updated) => {
            setStatusMsg(`Saved "${updated.name}" (v${updated.current_version}).`);
            await loadScenes();
            await openSceneEditor(updated.id);
          }}
        />
      ) : null}

      {loading ? (
        <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-secondary)]">
          Loading scenes...
        </RaisedPanel>
      ) : scenes.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-4 w-4" />}
          title="No scenes yet"
          description="Create a PRISMIX v1 mixer scene or upload an existing .json / .cfg scene file."
        />
      ) : (
        <RaisedPanel padding="none" className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                <th className="px-3 py-2.5 font-medium">Scene Name</th>
                <th className="px-3 py-2.5 font-medium">Channels</th>
                <th className="px-3 py-2.5 font-medium">Sample Rate</th>
                <th className="px-3 py-2.5 font-medium">Revision</th>
                <th className="px-3 py-2.5 font-medium">Updated</th>
                <th className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {scenes.map((scene) => (
                <tr key={scene.id} className="hover:bg-[var(--surface-hover)]">
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => void openSceneEditor(scene.id)}
                      className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      {scene.name}
                    </button>
                    {scene.description ? (
                      <p className="text-[11px] text-[var(--text-secondary)]">{scene.description}</p>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[var(--text-primary)]">
                    {scene.channel_count} ch
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[var(--text-primary)]">
                    {scene.sample_rate} Hz
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)]">
                    v{scene.current_version} (schema {scene.schema_version})
                  </td>
                  <td className="px-3 py-2.5 text-[var(--text-secondary)]">
                    {formatRelativeDate(scene.updated_at)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void openSceneEditor(scene.id)}
                        title="Edit scene"
                        className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(scene)}
                        title="Download JSON"
                        className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(scene)}
                        title="Duplicate scene"
                        className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(scene)}
                        title="Move to Trash"
                        className="rounded p-1 text-[var(--status-red)] hover:bg-[var(--surface-2)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </RaisedPanel>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Scene">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <NeumorphicInput
            label="Scene Name"
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Friday Acoustic Set"
          />
          <NeumorphicInput
            label="Description"
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <NeumorphicInput
              label="Input Channels"
              type="number"
              min={0}
              max={32}
              value={newChannels}
              onChange={(e) => setNewChannels(Number(e.target.value))}
            />
            <NeumorphicSelect
              label="Sample Rate"
              value={newSampleRate}
              onChange={(e) =>
                setNewSampleRate(Number(e.target.value) as 44100 | 48000 | 88200 | 96000)
              }
              className="w-full"
            >
              <option value={44100}>44,100 Hz</option>
              <option value={48000}>48,000 Hz</option>
            </NeumorphicSelect>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <NeumorphicButton variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busy}>
              {busy ? "Creating..." : "Create Scene"}
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Scene File">
        <form onSubmit={handleUploadScene} className="space-y-4">
          <input
            type="file"
            accept=".json,.cfg"
            required
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-[var(--text-primary)] file:mr-3 file:rounded-md file:border file:border-[var(--border-subtle)] file:bg-[var(--surface-2)] file:px-3 file:py-1.5 file:text-xs"
          />
          <div className="flex justify-end gap-2">
            <NeumorphicButton variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busy || !uploadFile}>
              Upload
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Move Scene to Trash"
        message={`Move "${deleteTarget?.name}" to Trash? You can restore it from Trash later.`}
        confirmLabel="Move to Trash"
        destructive
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
