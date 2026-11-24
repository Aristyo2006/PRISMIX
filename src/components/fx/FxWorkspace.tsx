"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { FxParameterEditor } from "@/components/editors/FxParameterEditor";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput, NeumorphicSelect } from "@/components/ui/NeumorphicInput";
import { RaisedPanel } from "@/components/ui/NeumorphicSurface";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  StatusBanner,
} from "@/components/ui/Primitives";
import type { BuiltinFxDefinition } from "@/lib/prismix/builtin-fx";
import type { FxAssetRecord } from "@/types/database";

export function FxWorkspace() {
  const [builtins, setBuiltins] = useState<BuiltinFxDefinition[]>([]);
  const [userFx, setUserFx] = useState<FxAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editingFx, setEditingFx] = useState<FxAssetRecord | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newUri, setNewUri] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("LV2 / Effect");
  const [newAuthor, setNewAuthor] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [busy, setBusy] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FxAssetRecord | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadFx = useCallback(async () => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/v1/fx");
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Failed to load FX library.");
        setBuiltins(data.builtin_catalog ?? []);
        setUserFx(data.user_fx_assets ?? []);
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load FX library.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    builtins.forEach((b) => s.add(b.category));
    userFx.forEach((u) => s.add(u.category));
    return Array.from(s).sort();
  }, [builtins, userFx]);

  const filteredBuiltins = useMemo(() => {
    return builtins.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (
        search.trim() &&
        !`${item.name} ${item.category} ${item.uri}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [builtins, categoryFilter, search]);

  const filteredUserFx = useMemo(() => {
    return userFx.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (
        search.trim() &&
        !`${item.name} ${item.category} ${item.uri}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [userFx, categoryFilter, search]);

  const handleSaveBuiltinAsUserPreset = async (b: BuiltinFxDefinition) => {
    setError(null);
    const values: Record<string, number> = {};
    b.parameters.forEach((p) => {
      values[p.id] = p.default_val;
    });
    try {
      const res = await fetch("/api/v1/fx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uri: b.uri,
          name: `${b.name} Custom`,
          category: b.category,
          author: b.author,
          description: b.description,
          source_type: b.source_type,
          is_live_dsp: b.is_live_dsp,
          supports_mono: b.supports_mono,
          supports_stereo: b.supports_stereo,
          parameter_schema: b.parameters,
          parameters_values: values,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to clone FX metadata.");
      setStatusMsg(`Created custom FX configuration "${data.fx_asset.name}".`);
      setEditingFx(data.fx_asset);
      await loadFx();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create FX configuration.");
    }
  };

  const handleRegisterExternal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/fx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uri: newUri.trim(),
          name: newName.trim(),
          category: newCategory.trim(),
          author: newAuthor.trim(),
          description: newDesc.trim(),
          source_type: "external",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register FX.");
      setNewUri("");
      setNewName("");
      setNewDesc("");
      setCreateOpen(false);
      setStatusMsg(`Registered "${data.fx_asset.name}".`);
      await loadFx();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register FX.");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("item_type", "fx");
      const res = await fetch("/api/v1/files", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "FX package upload failed.");
      setUploadFile(null);
      setUploadOpen(false);
      setStatusMsg(`Uploaded "${data.file.name}" to My Library.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "FX package upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/fx/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Delete failed.");
      }
      if (editingFx?.id === deleteTarget.id) setEditingFx(null);
      setDeleteTarget(null);
      setStatusMsg("FX entry removed.");
      await loadFx();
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
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">FX Library</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Official PRISMIX AudioCore DSP catalog and user-imported LV2 / external FX parameter metadata.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <NeumorphicButton variant="secondary" onClick={() => setUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Upload LV2 / TTL
          </NeumorphicButton>
          <NeumorphicButton variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Register FX Metadata
          </NeumorphicButton>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <NeumorphicInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search FX by name, category, or URI..."
          className="h-8 min-w-[220px] flex-1"
        />
        <NeumorphicSelect
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </NeumorphicSelect>
      </div>

      {error ? <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} /> : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      {editingFx ? (
        <FxParameterEditor
          key={`${editingFx.id}-${editingFx.updated_at}`}
          asset={editingFx}
          onCancel={() => setEditingFx(null)}
          onSaved={async (updated) => {
            setStatusMsg(`Saved FX parameters for "${updated.name}".`);
            setEditingFx(null);
            await loadFx();
          }}
        />
      ) : null}

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Your Custom &amp; Imported FX Configurations
        </h2>
        {loading ? (
          <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-secondary)]">
            Loading FX assets...
          </RaisedPanel>
        ) : filteredUserFx.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-4 w-4" />}
            title="No custom FX configurations yet"
            description="Clone parameters from a built-in PRISMIX processor below or register/upload an external LV2 package."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredUserFx.map((fx) => (
              <RaisedPanel key={fx.id} padding="md" className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">{fx.name}</h3>
                    <span className="neu-inset rounded px-1.5 py-0.5 text-[10px] uppercase text-[var(--text-secondary)]">
                      {fx.source_type}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--accent-primary)]">{fx.category}</p>
                  <p className="mt-1 break-all font-mono text-[10px] text-[var(--text-muted)]">
                    {fx.uri}
                  </p>
                  {fx.description ? (
                    <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                      {fx.description}
                    </p>
                  ) : null}
                </div>
                <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-[var(--border-subtle)] pt-2">
                  <NeumorphicButton size="sm" onClick={() => setEditingFx(fx)}>
                    <Pencil className="h-3 w-3" /> Edit Parameters
                  </NeumorphicButton>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(fx)}
                    className="rounded p-1 text-[var(--status-red)] hover:bg-[var(--surface-2)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </RaisedPanel>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2 pt-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          PRISMIX Studio Built-in &amp; Bundled FX Schemas
        </h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredBuiltins.map((b) => (
            <RaisedPanel key={b.uri} padding="md" className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">{b.name}</h3>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      b.is_live_dsp
                        ? "bg-[var(--status-green-bg)] text-[var(--status-green)]"
                        : "neu-inset text-[var(--text-secondary)]"
                    }`}
                  >
                    {b.is_live_dsp ? "Live DSP" : "Catalog"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--accent-primary)]">{b.category}</p>
                <p className="mt-1 break-all font-mono text-[10px] text-[var(--text-muted)]">
                  {b.uri}
                </p>
                {b.description ? (
                  <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">{b.description}</p>
                ) : null}
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                  {b.parameters.length} parameter(s) documented
                </p>
              </div>
              <div className="mt-3 flex justify-end border-t border-[var(--border-subtle)] pt-2">
                <NeumorphicButton size="sm" onClick={() => void handleSaveBuiltinAsUserPreset(b)}>
                  Save Custom Parameter Set
                </NeumorphicButton>
              </div>
            </RaisedPanel>
          ))}
        </div>
      </section>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register External FX Metadata">
        <form onSubmit={handleRegisterExternal} className="space-y-3">
          <NeumorphicInput
            label="Plugin URI"
            type="text"
            required
            value={newUri}
            onChange={(e) => setNewUri(e.target.value)}
            placeholder="http://example.org/lv2/compressor"
          />
          <NeumorphicInput
            label="Name"
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <NeumorphicInput
            label="Category"
            type="text"
            required
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
          />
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
              Register
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload LV2 Bundle (.zip / .ttl)">
        <form onSubmit={handleUploadPackage} className="space-y-4">
          <input
            type="file"
            accept=".zip,.ttl,.json"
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
        title="Remove FX Configuration"
        message={`Remove "${deleteTarget?.name}" from your FX Library?`}
        confirmLabel="Remove"
        destructive
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
