"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Save, X } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput } from "@/components/ui/NeumorphicInput";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { StatusBanner } from "@/components/ui/Primitives";
import type { FxParameterDescriptor } from "@/lib/prismix/builtin-fx";
import type { FxAssetRecord } from "@/types/database";

interface FxParameterEditorProps {
  asset: FxAssetRecord;
  onSaved: (updated: FxAssetRecord) => Promise<void> | void;
  onCancel: () => void;
}

export function FxParameterEditor({ asset, onSaved, onCancel }: FxParameterEditorProps) {
  const schema = useMemo(
    () =>
      Array.isArray(asset.parameter_schema)
        ? (asset.parameter_schema as FxParameterDescriptor[])
        : [],
    [asset.parameter_schema],
  );

  const [name, setName] = useState(asset.name);
  const [description, setDescription] = useState(asset.description);
  const [values, setValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const p of schema) {
      initial[p.id] =
        typeof asset.parameters_values?.[p.id] === "number"
          ? asset.parameters_values[p.id]
          : p.default_val;
    }
    return initial;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty =
    name !== asset.name ||
    description !== asset.description ||
    JSON.stringify(values) !== JSON.stringify(asset.parameters_values ?? {});

  const handleReset = () => {
    setName(asset.name);
    setDescription(asset.description);
    const initial: Record<string, number> = {};
    for (const p of schema) {
      initial[p.id] =
        typeof asset.parameters_values?.[p.id] === "number"
          ? asset.parameters_values[p.id]
          : p.default_val;
    }
    setValues(initial);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("FX asset name cannot be empty.");
      return;
    }

    for (const param of schema) {
      const val = values[param.id];
      if (typeof val !== "number" || !Number.isFinite(val)) {
        setError(`Parameter "${param.name}" must be a valid number.`);
        return;
      }
      if (val < param.min_val || val > param.max_val) {
        setError(
          `Parameter "${param.name}" must be between ${param.min_val} and ${param.max_val}.`,
        );
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/v1/fx/${asset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description,
          parameters_values: values,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save FX metadata.");
      await onSaved(data.fx_asset);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save FX metadata.");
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
                FX Parameter Metadata Editor
              </h2>
              {isDirty ? (
                <span className="rounded bg-[var(--status-amber-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-amber)]">
                  Unsaved changes
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
              {asset.uri}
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
              {saving ? "Saving..." : "Save FX"}
            </NeumorphicButton>
          </div>
        </div>

        {error ? <StatusBanner kind="error" message={error} /> : null}

        <div className="grid gap-3 md:grid-cols-2">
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
        </div>

        {schema.length === 0 ? (
          <StatusBanner
            kind="info"
            message="No parameter schema defined for this external FX package yet (PRISMIX Studio LV2 port discovery integration dependency)."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {schema.map((p) => (
              <InsetPanel key={p.id} padding="sm" className="text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--text-primary)]">{p.name}</span>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {p.unit || "raw"}
                  </span>
                </div>
                {p.is_toggle ? (
                  <label className="mt-2 inline-flex items-center gap-2 text-xs text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={(values[p.id] ?? p.default_val) >= 0.5}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [p.id]: e.target.checked ? 1 : 0 }))
                      }
                    />
                    Enabled
                  </label>
                ) : (
                  <input
                    type="number"
                    min={p.min_val}
                    max={p.max_val}
                    step={p.step}
                    value={values[p.id] ?? p.default_val}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        [p.id]: Number(e.target.value),
                      }))
                    }
                    className="neu-control mt-2 h-8 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                )}
                <div className="mt-1 font-mono text-[10px] text-[var(--text-muted)]">
                  Range: {p.min_val} .. {p.max_val}
                </div>
              </InsetPanel>
            ))}
          </div>
        )}
      </form>
    </RaisedPanel>
  );
}
