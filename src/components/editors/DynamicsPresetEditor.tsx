"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Save, X } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { StatusBanner } from "@/components/ui/Primitives";
import { dynamicsPresetParamsSchema } from "@/lib/prismix/schemas";
import type { PresetRecord } from "@/types/database";

interface DynamicsPresetEditorProps {
  preset: PresetRecord;
  onSaved: (updated: PresetRecord) => Promise<void> | void;
  onCancel: () => void;
}

const DEFAULT_DYNAMICS = {
  compressor: {
    bypass: false,
    threshold: -18,
    ratio: 4,
    attack: 10,
    release: 80,
    knee: 6,
    makeup: 0,
  },
  gate: {
    on: true,
    threshold: -48,
    range: -60,
    attack: 5,
    hold: 50,
    release: 120,
    key_source: 0,
  },
  limiter: {
    enabled: false,
    ceiling_db: -0.1,
    release_ms: 50,
  },
};

export function DynamicsPresetEditor({
  preset,
  onSaved,
  onCancel,
}: DynamicsPresetEditorProps) {
  const initialState = useMemo(() => {
    const parsed = dynamicsPresetParamsSchema.safeParse(preset.parameters_json);
    return parsed.success ? parsed.data : DEFAULT_DYNAMICS;
  }, [preset.parameters_json]);

  const [name, setName] = useState(preset.name);
  const [description, setDescription] = useState(preset.description);
  const [comp, setComp] = useState(initialState.compressor);
  const [gate, setGate] = useState(initialState.gate);
  const [limiter, setLimiter] = useState(initialState.limiter);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = useMemo(() => {
    return (
      name !== preset.name ||
      description !== preset.description ||
      JSON.stringify({ compressor: comp, gate, limiter }) !== JSON.stringify(initialState)
    );
  }, [name, description, preset.name, preset.description, comp, gate, limiter, initialState]);

  const handleReset = () => {
    setName(preset.name);
    setDescription(preset.description);
    setComp(initialState.compressor);
    setGate(initialState.gate);
    setLimiter(initialState.limiter);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validated = dynamicsPresetParamsSchema.safeParse({
      compressor: comp,
      gate,
      limiter,
    });
    if (!validated.success) {
      setError(validated.error.issues[0]?.message || "Invalid dynamics values.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/v1/presets/${preset.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description,
          parameters_json: validated.data,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save preset.");
      await onSaved(data.preset);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preset.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <RaisedPanel padding="md">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Dynamics Preset Editor
            </h2>
            {isDirty ? (
              <span className="rounded bg-[var(--status-amber-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-amber)]">
                Unsaved changes
              </span>
            ) : null}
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
              {saving ? "Saving..." : "Save Preset"}
            </NeumorphicButton>
          </div>
        </div>

        {error ? <StatusBanner kind="error" message={error} /> : null}

        <div className="grid gap-3 md:grid-cols-2">
          <NeumorphicInput
            label="Preset Name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-8"
          />
          <NeumorphicInput
            label="Description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="h-8"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <InsetPanel padding="sm" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--text-primary)]">Compressor</h3>
              <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={comp.bypass}
                  onChange={(e) => setComp({ ...comp, bypass: e.target.checked })}
                />
                Bypass
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="text-[var(--text-secondary)]">
                Threshold (dB)
                <input
                  type="number"
                  min={-60}
                  max={0}
                  step={0.5}
                  value={comp.threshold}
                  onChange={(e) => setComp({ ...comp, threshold: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Ratio (:1)
                <input
                  type="number"
                  min={1}
                  max={100}
                  step={0.5}
                  value={comp.ratio}
                  onChange={(e) => setComp({ ...comp, ratio: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Attack (ms)
                <input
                  type="number"
                  min={0.1}
                  max={500}
                  step={0.5}
                  value={comp.attack}
                  onChange={(e) => setComp({ ...comp, attack: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Release (ms)
                <input
                  type="number"
                  min={1}
                  max={3000}
                  step={5}
                  value={comp.release}
                  onChange={(e) => setComp({ ...comp, release: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Knee (dB)
                <input
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  value={comp.knee}
                  onChange={(e) => setComp({ ...comp, knee: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Makeup (dB)
                <input
                  type="number"
                  min={-24}
                  max={24}
                  step={0.5}
                  value={comp.makeup}
                  onChange={(e) => setComp({ ...comp, makeup: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          </InsetPanel>

          <InsetPanel padding="sm" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--text-primary)]">Expander / Gate</h3>
              <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={gate.on}
                  onChange={(e) => setGate({ ...gate, on: e.target.checked })}
                />
                Enabled
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="text-[var(--text-secondary)]">
                Threshold (dB)
                <input
                  type="number"
                  min={-80}
                  max={0}
                  step={0.5}
                  value={gate.threshold}
                  onChange={(e) => setGate({ ...gate, threshold: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Range (dB)
                <input
                  type="number"
                  min={-80}
                  max={0}
                  step={1}
                  value={gate.range}
                  onChange={(e) => setGate({ ...gate, range: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Attack (ms)
                <input
                  type="number"
                  min={0.1}
                  max={500}
                  step={0.5}
                  value={gate.attack}
                  onChange={(e) => setGate({ ...gate, attack: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Hold (ms)
                <input
                  type="number"
                  min={0}
                  max={2000}
                  step={5}
                  value={gate.hold}
                  onChange={(e) => setGate({ ...gate, hold: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Release (ms)
                <input
                  type="number"
                  min={1}
                  max={3000}
                  step={5}
                  value={gate.release}
                  onChange={(e) => setGate({ ...gate, release: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          </InsetPanel>

          <InsetPanel padding="sm" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--text-primary)]">Brickwall Limiter</h3>
              <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={limiter.enabled}
                  onChange={(e) => setLimiter({ ...limiter, enabled: e.target.checked })}
                />
                Enabled
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="text-[var(--text-secondary)]">
                Ceiling (dB)
                <input
                  type="number"
                  min={-24}
                  max={0}
                  step={0.1}
                  value={limiter.ceiling_db}
                  onChange={(e) => setLimiter({ ...limiter, ceiling_db: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="text-[var(--text-secondary)]">
                Release (ms)
                <input
                  type="number"
                  min={1}
                  max={2000}
                  step={5}
                  value={limiter.release_ms}
                  onChange={(e) => setLimiter({ ...limiter, release_ms: Number(e.target.value) })}
                  className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          </InsetPanel>
        </div>
      </form>
    </RaisedPanel>
  );
}
