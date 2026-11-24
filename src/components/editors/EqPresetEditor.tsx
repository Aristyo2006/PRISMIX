"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Save, X } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { StatusBanner } from "@/components/ui/Primitives";
import { GEQ_ISO_LABELS } from "@/lib/prismix/builtin-fx";
import { eqPresetParamsSchema, geqPresetParamsSchema } from "@/lib/prismix/schemas";
import type { PresetRecord } from "@/types/database";

interface EqBand {
  freq: number;
  gain: number;
  q: number;
  enabled: boolean;
  filter_type: number;
}

const DEFAULT_EQ_BANDS: EqBand[] = [
  { freq: 80, gain: 0, q: 0.7, enabled: true, filter_type: 0 },
  { freq: 350, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
  { freq: 2500, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
  { freq: 10000, gain: 0, q: 0.7, enabled: true, filter_type: 2 },
];

const FILTER_LABELS = ["Low Shelf", "Bell", "High Shelf", "HPF", "LPF"];

interface EqPresetEditorProps {
  preset: PresetRecord;
  onSaved: (updated: PresetRecord) => Promise<void> | void;
  onCancel: () => void;
}

export function EqPresetEditor({ preset, onSaved, onCancel }: EqPresetEditorProps) {
  const isGeq = preset.preset_type === "geq";

  const initialEq = useMemo(() => {
    const raw = preset.parameters_json ?? {};
    const bands =
      Array.isArray(raw.bands) && raw.bands.length === 4
        ? (raw.bands as EqBand[])
        : DEFAULT_EQ_BANDS;
    return {
      eq_bypass: Boolean(raw.eq_bypass),
      bands,
    };
  }, [preset.parameters_json]);

  const initialGeq = useMemo(() => {
    const raw = preset.parameters_json ?? {};
    const gains =
      Array.isArray(raw.gains) && raw.gains.length === 31
        ? (raw.gains as number[])
        : Array(31).fill(0);
    return {
      geq_bypass: Boolean(raw.geq_bypass),
      gains,
    };
  }, [preset.parameters_json]);

  const [name, setName] = useState(preset.name);
  const [description, setDescription] = useState(preset.description);
  const [eqBypass, setEqBypass] = useState(isGeq ? initialGeq.geq_bypass : initialEq.eq_bypass);
  const [bands, setBands] = useState<EqBand[]>(initialEq.bands);
  const [geqGains, setGeqGains] = useState<number[]>(initialGeq.gains);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = useMemo(() => {
    if (name !== preset.name || description !== preset.description) return true;
    if (isGeq) {
      return (
        eqBypass !== initialGeq.geq_bypass ||
        JSON.stringify(geqGains) !== JSON.stringify(initialGeq.gains)
      );
    }
    return (
      eqBypass !== initialEq.eq_bypass ||
      JSON.stringify(bands) !== JSON.stringify(initialEq.bands)
    );
  }, [
    name,
    description,
    preset.name,
    preset.description,
    isGeq,
    eqBypass,
    geqGains,
    initialGeq,
    bands,
    initialEq,
  ]);

  const handleReset = () => {
    setName(preset.name);
    setDescription(preset.description);
    if (isGeq) {
      setEqBypass(initialGeq.geq_bypass);
      setGeqGains(initialGeq.gains);
    } else {
      setEqBypass(initialEq.eq_bypass);
      setBands(initialEq.bands);
    }
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Preset name cannot be empty.");
      return;
    }

    const payloadParams = isGeq
      ? { geq_bypass: eqBypass, gains: geqGains }
      : { eq_bypass: eqBypass, bands };

    const check = isGeq
      ? geqPresetParamsSchema.safeParse(payloadParams)
      : eqPresetParamsSchema.safeParse(payloadParams);

    if (!check.success) {
      setError(check.error.issues[0]?.message || "Invalid EQ parameter values.");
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
          parameters_json: check.data,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save EQ preset.");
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
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {isGeq ? "31-Band Graphic EQ Preset Editor" : "4-Band Parametric EQ Preset Editor"}
              </h2>
              {isDirty ? (
                <span className="rounded bg-[var(--status-amber-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-amber)]">
                  Unsaved changes
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Configuration editor using PRISMIX Studio AudioCore parameter ranges.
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
              {saving ? "Saving..." : "Save Preset"}
            </NeumorphicButton>
          </div>
        </div>

        {error ? <StatusBanner kind="error" message={error} /> : null}

        <div className="grid gap-3 md:grid-cols-3">
          <NeumorphicInput
            label="Name"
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
          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={eqBypass}
                onChange={(e) => setEqBypass(e.target.checked)}
              />
              Bypass EQ
            </label>
          </div>
        </div>

        {isGeq ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">
                ISO 1/3-Octave Bands (-12.0 dB to +12.0 dB)
              </span>
              <NeumorphicButton size="sm" onClick={() => setGeqGains(Array(31).fill(0))}>
                Flatten All (0.0 dB)
              </NeumorphicButton>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-11">
              {GEQ_ISO_LABELS.map((label, idx) => (
                <InsetPanel key={label} padding="sm" className="p-2 text-center">
                  <div className="font-mono text-[10px] text-[var(--text-secondary)]">
                    {label} Hz
                  </div>
                  <input
                    type="number"
                    min={-12}
                    max={12}
                    step={0.5}
                    aria-label={`GEQ ${label} Hz gain`}
                    value={geqGains[idx]}
                    onChange={(e) => {
                      const val = Math.max(-12, Math.min(12, Number(e.target.value) || 0));
                      setGeqGains((prev) => prev.map((g, i) => (i === idx ? val : g)));
                    }}
                    className="neu-control mt-1 h-7 w-full rounded px-1 text-center font-mono text-[11px] text-[var(--text-primary)]"
                  />
                </InsetPanel>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-4">
            {bands.map((band, idx) => (
              <InsetPanel key={idx} padding="sm" className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Band {idx + 1}
                  </span>
                  <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={band.enabled}
                      onChange={(e) =>
                        setBands((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, enabled: e.target.checked } : b)),
                        )
                      }
                    />
                    On
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Filter Type
                  </label>
                  <select
                    value={band.filter_type}
                    onChange={(e) =>
                      setBands((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, filter_type: Number(e.target.value) } : b,
                        ),
                      )
                    }
                    className="neu-control mt-0.5 h-7 w-full rounded px-2 text-xs text-[var(--text-primary)]"
                  >
                    {FILTER_LABELS.map((lbl, fIdx) => (
                      <option key={lbl} value={fIdx}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Frequency (Hz)
                  </label>
                  <input
                    type="number"
                    min={20}
                    max={20000}
                    step={5}
                    value={band.freq}
                    onChange={(e) =>
                      setBands((prev) =>
                        prev.map((b, i) =>
                          i === idx
                            ? {
                                ...b,
                                freq: Math.max(20, Math.min(20000, Number(e.target.value) || 20)),
                              }
                            : b,
                        ),
                      )
                    }
                    className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">Gain (dB)</label>
                  <input
                    type="number"
                    min={-24}
                    max={24}
                    step={0.5}
                    value={band.gain}
                    onChange={(e) =>
                      setBands((prev) =>
                        prev.map((b, i) =>
                          i === idx
                            ? {
                                ...b,
                                gain: Math.max(-24, Math.min(24, Number(e.target.value) || 0)),
                              }
                            : b,
                        ),
                      )
                    }
                    className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)]">Q Factor</label>
                  <input
                    type="number"
                    min={0.1}
                    max={20}
                    step={0.1}
                    value={band.q}
                    onChange={(e) =>
                      setBands((prev) =>
                        prev.map((b, i) =>
                          i === idx
                            ? { ...b, q: Math.max(0.1, Math.min(20, Number(e.target.value) || 1)) }
                            : b,
                        ),
                      )
                    }
                    className="neu-control mt-0.5 h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                </div>
              </InsetPanel>
            ))}
          </div>
        )}
      </form>
    </RaisedPanel>
  );
}
