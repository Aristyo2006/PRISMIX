"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Save, X } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput, NeumorphicSelect, NeumorphicTextarea } from "@/components/ui/NeumorphicInput";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { StatusBanner, formatRelativeDate } from "@/components/ui/Primitives";
import { prismixSceneConfigSchema } from "@/lib/prismix/schemas";
import type { SceneRecord, SceneVersionRecord } from "@/types/database";

interface SceneEditorProps {
  scene: SceneRecord;
  versions: SceneVersionRecord[];
  onSaved: (updated: SceneRecord) => Promise<void> | void;
  onCancel: () => void;
}

interface ChannelDraft {
  id: number;
  name: string;
  fader: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  hpf_on: boolean;
  hpf_frequency: number;
}

export function SceneEditor({ scene, versions, onSaved, onCancel }: SceneEditorProps) {
  const [name, setName] = useState(scene.name);
  const [description, setDescription] = useState(scene.description);
  const [sampleRate, setSampleRate] = useState<44100 | 48000 | 88200 | 96000>(
    (scene.sample_rate as 44100 | 48000 | 88200 | 96000) || 48000,
  );
  const [changeNote, setChangeNote] = useState("Edited scene properties");
  const [rawJson, setRawJson] = useState(
    JSON.stringify(scene.config_json ?? {}, null, 2),
  );
  const [editMode, setEditMode] = useState<"structured" | "json">("structured");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedStructured = useMemo(() => {
    try {
      const obj = JSON.parse(rawJson);
      return prismixSceneConfigSchema.safeParse(obj);
    } catch {
      return null;
    }
  }, [rawJson]);

  const initialJson = useMemo(
    () => JSON.stringify(scene.config_json ?? {}, null, 2),
    [scene.config_json],
  );

  const isDirty =
    name !== scene.name ||
    description !== scene.description ||
    sampleRate !== scene.sample_rate ||
    rawJson !== initialJson;

  const updateChannel = (index: number, patch: Partial<ChannelDraft>) => {
    try {
      const obj = JSON.parse(rawJson) as Record<string, unknown>;
      if (!Array.isArray(obj.channels)) return;
      const updatedChannels = obj.channels.map((ch, i) =>
        i === index && typeof ch === "object" && ch !== null ? { ...ch, ...patch } : ch,
      );
      setRawJson(JSON.stringify({ ...obj, channels: updatedChannels }, null, 2));
    } catch {
      setError("Cannot edit channel while JSON container is malformed.");
    }
  };

  const handleReset = () => {
    setName(scene.name);
    setDescription(scene.description);
    setSampleRate((scene.sample_rate as 44100 | 48000 | 88200 | 96000) || 48000);
    setRawJson(initialJson);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Scene name cannot be empty.");
      return;
    }

    let parsedConfig: Record<string, unknown>;
    try {
      const candidate = JSON.parse(rawJson);
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        setError("Scene configuration must be a JSON object.");
        return;
      }
      parsedConfig = candidate as Record<string, unknown>;
    } catch {
      setError("Scene JSON configuration is invalid.");
      return;
    }

    if (parsedStructured && !parsedStructured.success) {
      setError(
        `PRISMIX Scene schema validation failed: ${parsedStructured.error.issues[0]?.message}`,
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/v1/scenes/${scene.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description,
          sample_rate: sampleRate,
          config_json: parsedConfig,
          change_note: changeNote.trim() || "Updated in Cloud Editor",
          expected_version: scene.current_version,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save scene.");
      await onSaved(data.scene);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save scene.");
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (versionNumber: number) => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/scenes/${scene.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restore_version: versionNumber }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to restore version.");
      await onSaved(data.scene);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore version.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <RaisedPanel padding="md">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Scene Editor</h2>
              <span className="neu-inset rounded px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                schema v{scene.schema_version} · rev v{scene.current_version}
              </span>
              {isDirty ? (
                <span className="rounded bg-[var(--status-amber-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-amber)]">
                  Unsaved changes
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Manages PRISMIX mixer configuration metadata and strip parameters (audio DSP executes on PRISMIX Studio / AudioCore).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <NeumorphicButton
              variant="secondary"
              size="sm"
              onClick={handleReset}
              disabled={!isDirty || saving}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Revert
            </NeumorphicButton>
            <NeumorphicButton variant="ghost" size="sm" onClick={onCancel}>
              <X className="h-3.5 w-3.5" />
              Cancel
            </NeumorphicButton>
            <NeumorphicButton
              type="submit"
              variant="primary"
              size="sm"
              disabled={saving || !isDirty}
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save New Version"}
            </NeumorphicButton>
          </div>
        </div>

        {error ? <StatusBanner kind="error" message={error} /> : null}

        <div className="grid gap-3 md:grid-cols-3">
          <NeumorphicInput
            label="Scene Name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-8"
          />
          <NeumorphicSelect
            label="Sample Rate"
            value={sampleRate}
            onChange={(e) =>
              setSampleRate(Number(e.target.value) as 44100 | 48000 | 88200 | 96000)
            }
            className="h-8 w-full"
          >
            <option value={44100}>44,100 Hz</option>
            <option value={48000}>48,000 Hz</option>
            <option value={88200}>88,200 Hz</option>
            <option value={96000}>96,000 Hz</option>
          </NeumorphicSelect>
          <NeumorphicInput
            label="Version Note"
            type="text"
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
            className="h-8"
          />
        </div>

        <NeumorphicInput
          label="Description"
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional venue, routing, or band notes"
          className="h-8"
        />

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
          <InsetPanel padding="none" className="inline-flex rounded-md p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setEditMode("structured")}
              className={`rounded px-2.5 py-1 ${
                editMode === "structured"
                  ? "neu-control text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Channel Strips
            </button>
            <button
              type="button"
              onClick={() => setEditMode("json")}
              className={`rounded px-2.5 py-1 ${
                editMode === "json"
                  ? "neu-control text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Versioned JSON Container
            </button>
          </InsetPanel>
        </div>

        {editMode === "structured" ? (
          parsedStructured?.success ? (
            <InsetPanel padding="none" className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                    <th className="px-3 py-2">CH</th>
                    <th className="px-3 py-2">Label</th>
                    <th className="px-3 py-2">Fader (0..1)</th>
                    <th className="px-3 py-2">Pan (0..1)</th>
                    <th className="px-3 py-2">HPF Hz</th>
                    <th className="px-3 py-2">Mute</th>
                    <th className="px-3 py-2">Solo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {parsedStructured.data.channels.map((ch, idx) => (
                    <tr key={ch.id}>
                      <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">#{ch.id}</td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          maxLength={31}
                          value={ch.name}
                          onChange={(e) => updateChannel(idx, { name: e.target.value })}
                          className="neu-inset h-7 w-28 rounded px-2 text-xs text-[var(--text-primary)]"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono">
                        <input
                          type="number"
                          min={0}
                          max={1}
                          step={0.01}
                          value={Number(ch.fader.toFixed(2))}
                          onChange={(e) =>
                            updateChannel(idx, {
                              fader: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                            })
                          }
                          className="neu-inset h-7 w-20 rounded px-2 text-xs text-[var(--text-primary)]"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono">
                        <input
                          type="number"
                          min={0}
                          max={1}
                          step={0.05}
                          value={Number(ch.pan.toFixed(2))}
                          onChange={(e) =>
                            updateChannel(idx, {
                              pan: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                            })
                          }
                          className="neu-inset h-7 w-20 rounded px-2 text-xs text-[var(--text-primary)]"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono">
                        <input
                          type="number"
                          min={20}
                          max={20000}
                          step={5}
                          value={ch.hpf_frequency}
                          onChange={(e) =>
                            updateChannel(idx, {
                              hpf_frequency: Math.max(
                                20,
                                Math.min(20000, Number(e.target.value) || 80),
                              ),
                            })
                          }
                          className="neu-inset h-7 w-20 rounded px-2 text-xs text-[var(--text-primary)]"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={ch.mute}
                          onChange={(e) => updateChannel(idx, { mute: e.target.checked })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={ch.solo}
                          onChange={(e) => updateChannel(idx, { solo: e.target.checked })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </InsetPanel>
          ) : (
            <StatusBanner
              kind="info"
              message="This scene uses a generic or external container format. Switch to Versioned JSON Container to inspect or edit raw fields."
            />
          )
        ) : (
          <NeumorphicTextarea
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            rows={14}
            spellCheck={false}
            aria-label="Scene JSON configuration"
          />
        )}

        <div className="border-t border-[var(--border-subtle)] pt-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Version History
          </h3>
          {versions.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              No version snapshots recorded yet.
            </p>
          ) : (
            <InsetPanel padding="none" className="mt-2 overflow-hidden">
              <ul className="divide-y divide-[var(--border-subtle)]">
                {versions.map((ver) => (
                  <li
                    key={ver.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-medium text-[var(--text-primary)]">
                        v{ver.version_number}
                      </span>
                      <span className="ml-2 text-[var(--text-primary)]">
                        {ver.change_note || "Snapshot"}
                      </span>
                      <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                        {formatRelativeDate(ver.created_at)}
                      </span>
                    </div>
                    {ver.version_number !== scene.current_version ? (
                      <NeumorphicButton
                        size="sm"
                        disabled={saving}
                        onClick={() => void handleRestoreVersion(ver.version_number)}
                      >
                        Restore v{ver.version_number}
                      </NeumorphicButton>
                    ) : (
                      <span className="text-[11px] font-medium text-[var(--status-green)]">
                        Current
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </InsetPanel>
          )}
        </div>
      </form>
    </RaisedPanel>
  );
}
