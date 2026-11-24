"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Pencil, Plus, Sliders, Trash2 } from "lucide-react";
import { DynamicsPresetEditor } from "@/components/editors/DynamicsPresetEditor";
import { EqPresetEditor } from "@/components/editors/EqPresetEditor";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput, NeumorphicSelect, NeumorphicTextarea } from "@/components/ui/NeumorphicInput";
import { RaisedPanel } from "@/components/ui/NeumorphicSurface";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  StatusBanner,
  formatRelativeDate,
} from "@/components/ui/Primitives";
import type { PresetRecord, PresetType } from "@/types/database";

const PRESET_TABS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All Presets" },
  { value: "channel", label: "Channel" },
  { value: "eq", label: "EQ" },
  { value: "geq", label: "GEQ (31-Band)" },
  { value: "compressor", label: "Compressor" },
  { value: "gate", label: "Gate" },
  { value: "limiter", label: "Limiter" },
  { value: "dynamics", label: "Dynamics" },
  { value: "pedalboard", label: "Pedalboard" },
];

function defaultParametersForType(type: PresetType): Record<string, unknown> {
  switch (type) {
    case "eq":
      return {
        eq_bypass: false,
        bands: [
          { freq: 80, gain: 0, q: 0.7, enabled: true, filter_type: 0 },
          { freq: 350, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
          { freq: 2500, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
          { freq: 10000, gain: 0, q: 0.7, enabled: true, filter_type: 2 },
        ],
      };
    case "geq":
      return { geq_bypass: false, gains: Array(31).fill(0) };
    case "dynamics":
      return {
        compressor: { bypass: false, threshold: -18, ratio: 4, attack: 10, release: 80, knee: 6, makeup: 0 },
        gate: { on: true, threshold: -48, range: -60, attack: 5, hold: 50, release: 120, key_source: 0 },
        limiter: { enabled: false, ceiling_db: -0.1, release_ms: 50 },
      };
    case "compressor":
      return { bypass: false, threshold: -18, ratio: 4, attack: 10, release: 80, knee: 6, makeup: 0 };
    case "gate":
      return { on: true, threshold: -48, range: -60, attack: 5, hold: 50, release: 120, key_source: 0 };
    case "limiter":
      return { enabled: true, ceiling_db: -0.5, release_ms: 50 };
    default:
      return { schema_version: 1, slots: [] };
  }
}

export function PresetsWorkspace({ initialOpenId }: { initialOpenId?: string }) {
  const [presets, setPresets] = useState<PresetRecord[]>([]);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [editingPreset, setEditingPreset] = useState<PresetRecord | null>(null);
  const [jsonDraft, setJsonDraft] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<PresetType>("eq");
  const [newAuthor, setNewAuthor] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PresetRecord | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadPresets = useCallback(async () => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const qs = activeTab !== "all" ? `?preset_type=${activeTab}` : "";
        const res = await fetch(`/api/v1/presets${qs}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Failed to load presets.");
        const list = (data.presets ?? []) as PresetRecord[];
        setPresets(list);
        setError(null);

        if (initialOpenId) {
          const found = list.find((p) => p.id === initialOpenId);
          if (found) {
            setEditingPreset(found);
            setJsonDraft(JSON.stringify(found.parameters_json ?? {}, null, 2));
          }
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load presets.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeTab, initialOpenId, refreshKey]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          preset_type: newType,
          author: newAuthor.trim(),
          description: newDesc.trim(),
          parameters_json: defaultParametersForType(newType),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create preset.");
      setNewName("");
      setNewDesc("");
      setCreateOpen(false);
      setStatusMsg(`Created "${data.preset.name}".`);
      setEditingPreset(data.preset);
      setJsonDraft(JSON.stringify(data.preset.parameters_json ?? {}, null, 2));
      await loadPresets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create preset.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGenericJson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPreset) return;
    setError(null);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(jsonDraft);
    } catch {
      setError("Invalid JSON in preset parameters.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/v1/presets/${editingPreset.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parameters_json: parsed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save preset.");
      setStatusMsg(`Saved "${data.preset.name}" (v${data.preset.version}).`);
      setEditingPreset(null);
      await loadPresets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preset.");
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = (p: PresetRecord) => {
    const blob = new Blob([JSON.stringify(p.parameters_json ?? {}, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${p.name.replace(/[^a-zA-Z0-9._-]/g, "_")}.${p.preset_type}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/presets/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Delete failed.");
      }
      if (editingPreset?.id === deleteTarget.id) setEditingPreset(null);
      setDeleteTarget(null);
      setStatusMsg("Preset moved to Trash.");
      await loadPresets();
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
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Presets</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Structured Channel, EQ, 31-Band GEQ, Compressor, Gate, Limiter, Dynamics, and Pedalboard presets.
          </p>
        </div>

        <NeumorphicButton variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Preset
        </NeumorphicButton>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESET_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveTab(tab.value)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.value
                ? "neu-inset border-[var(--accent-primary)]/40 text-[var(--accent-primary)]"
                : "neu-control text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} /> : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      {editingPreset ? (
        editingPreset.preset_type === "eq" || editingPreset.preset_type === "geq" ? (
          <EqPresetEditor
            key={`${editingPreset.id}-${editingPreset.version}`}
            preset={editingPreset}
            onCancel={() => setEditingPreset(null)}
            onSaved={async (updated) => {
              setStatusMsg(`Saved "${updated.name}".`);
              setEditingPreset(null);
              await loadPresets();
            }}
          />
        ) : editingPreset.preset_type === "dynamics" ? (
          <DynamicsPresetEditor
            key={`${editingPreset.id}-${editingPreset.version}`}
            preset={editingPreset}
            onCancel={() => setEditingPreset(null)}
            onSaved={async (updated) => {
              setStatusMsg(`Saved "${updated.name}".`);
              setEditingPreset(null);
              await loadPresets();
            }}
          />
        ) : (
          <RaisedPanel padding="md">
            <form onSubmit={handleSaveGenericJson} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Edit {editingPreset.preset_type.toUpperCase()} Preset: {editingPreset.name}
                </h2>
                <div className="flex gap-2">
                  <NeumorphicButton variant="secondary" onClick={() => setEditingPreset(null)}>
                    Cancel
                  </NeumorphicButton>
                  <NeumorphicButton type="submit" variant="primary" disabled={busy}>
                    Save
                  </NeumorphicButton>
                </div>
              </div>
              <NeumorphicTextarea
                value={jsonDraft}
                onChange={(e) => setJsonDraft(e.target.value)}
                rows={10}
              />
            </form>
          </RaisedPanel>
        )
      ) : null}

      {loading ? (
        <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-secondary)]">
          Loading presets...
        </RaisedPanel>
      ) : presets.length === 0 ? (
        <EmptyState
          icon={<Sliders className="h-4 w-4" />}
          title="No presets found"
          description="Create an EQ, 31-band GEQ, Dynamics, Compressor, Gate, Limiter, Channel, or Pedalboard preset."
        />
      ) : (
        <RaisedPanel padding="none" className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                <th className="px-3 py-2.5 font-medium">Name</th>
                <th className="px-3 py-2.5 font-medium">Module</th>
                <th className="px-3 py-2.5 font-medium">Author</th>
                <th className="px-3 py-2.5 font-medium">Version</th>
                <th className="px-3 py-2.5 font-medium">Updated</th>
                <th className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {presets.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--surface-hover)]">
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPreset(p);
                        setJsonDraft(JSON.stringify(p.parameters_json ?? {}, null, 2));
                      }}
                      className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      {p.name}
                    </button>
                    {p.description ? (
                      <p className="text-[11px] text-[var(--text-secondary)]">{p.description}</p>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5 uppercase text-[var(--text-secondary)]">
                    {p.preset_type}
                  </td>
                  <td className="px-3 py-2.5 text-[var(--text-primary)]">{p.author || "—"}</td>
                  <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)]">
                    v{p.version}
                  </td>
                  <td className="px-3 py-2.5 text-[var(--text-secondary)]">
                    {formatRelativeDate(p.updated_at)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPreset(p);
                          setJsonDraft(JSON.stringify(p.parameters_json ?? {}, null, 2));
                        }}
                        title="Edit preset"
                        className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(p)}
                        title="Download JSON"
                        className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Preset">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <NeumorphicInput
            label="Preset Name"
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Lead Vocal EQ"
          />
          <NeumorphicSelect
            label="Module Type"
            value={newType}
            onChange={(e) => setNewType(e.target.value as PresetType)}
            className="w-full"
          >
            <option value="eq">Parametric EQ</option>
            <option value="geq">31-Band Graphic EQ</option>
            <option value="dynamics">Full Dynamics (Comp + Gate + Limiter)</option>
            <option value="compressor">Compressor</option>
            <option value="gate">Gate</option>
            <option value="limiter">Limiter</option>
            <option value="channel">Channel Strip</option>
            <option value="pedalboard">Pedalboard</option>
          </NeumorphicSelect>
          <NeumorphicInput
            label="Author"
            type="text"
            value={newAuthor}
            onChange={(e) => setNewAuthor(e.target.value)}
          />
          <NeumorphicInput
            label="Description"
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <NeumorphicButton variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busy}>
              {busy ? "Creating..." : "Create Preset"}
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Move Preset to Trash"
        message={`Move "${deleteTarget?.name}" to Trash?`}
        confirmLabel="Move to Trash"
        destructive
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
