"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Cpu, Download, ExternalLink, Plus, Trash2, Upload } from "lucide-react";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput, NeumorphicSelect } from "@/components/ui/NeumorphicInput";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  StatusBanner,
  formatRelativeDate,
} from "@/components/ui/Primitives";
import type { NamAssetRecord } from "@/types/database";

interface NamWithFile extends NamAssetRecord {
  file_metadata?: {
    id: string;
    size_bytes: number;
    is_trashed: boolean;
    storage_path: string | null;
  } | null;
}

export function NamWorkspace() {
  const [models, setModels] = useState<NamWithFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [archFilter, setArchFilter] = useState("all");
  const [budgetOnly, setBudgetOnly] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadAuthor, setUploadAuthor] = useState("");
  const [uploadLicense, setUploadLicense] = useState("CC-BY-4.0");
  const [uploadDesc, setUploadDesc] = useState("");

  const [toneOpen, setToneOpen] = useState(false);
  const [toneName, setToneName] = useState("");
  const [toneAuthor, setToneAuthor] = useState("");
  const [toneUrl, setToneUrl] = useState("");
  const [toneLicense, setToneLicense] = useState("CC-BY-4.0");
  const [toneAttribution, setToneAttribution] = useState("");
  const [toneArch, setToneArch] = useState<"Linear" | "LSTM" | "WaveNet" | "Unknown">("LSTM");

  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NamWithFile | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadModels = useCallback(async () => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/v1/nam");
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Failed to load NAM models.");
        setModels(data.nam_assets ?? []);
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load NAM library.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const filtered = useMemo(() => {
    return models.filter((m) => {
      if (m.file_metadata?.is_trashed) return false;
      if (archFilter !== "all" && m.architecture !== archFilter) return false;
      if (budgetOnly && !m.meets_realtime_budget) return false;
      if (
        search.trim() &&
        !`${m.name} ${m.author} ${m.description} ${m.source_name}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [models, archFilter, budgetOnly, search]);

  const handleUploadNam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("item_type", "nam");
      form.append("author", uploadAuthor);
      form.append("license_type", uploadLicense);
      form.append("description", uploadDesc);

      const res = await fetch("/api/v1/files", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed.");

      setUploadFile(null);
      setUploadAuthor("");
      setUploadDesc("");
      setUploadOpen(false);
      setStatusMsg(`Uploaded NAM model "${data.file.name}".`);
      await loadModels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "NAM upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterTone3000 = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/nam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: toneName.trim(),
          author: toneAuthor.trim(),
          source_name: "tone3000",
          source_url: toneUrl.trim() || null,
          license_type: toneLicense.trim(),
          attribution_text: toneAttribution.trim(),
          architecture: toneArch,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register Tone3000 entry.");
      setToneName("");
      setToneAuthor("");
      setToneUrl("");
      setToneAttribution("");
      setToneOpen(false);
      setStatusMsg(`Registered Tone3000 reference "${data.nam_asset.name}".`);
      await loadModels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register Tone3000 entry.");
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (m: NamWithFile) => {
    if (!m.file_metadata?.id) return;
    try {
      const res = await fetch(`/api/v1/files/${m.file_metadata.id}/download`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Download failed.");
      if (data.url) window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/nam/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Delete failed.");
      }
      setDeleteTarget(null);
      setStatusMsg("NAM asset removed.");
      await loadModels();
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
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">NAM Library</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Neural Amp Modeler (.nam) assets with S905X real-time budget inspection, source attribution, and licensing metadata.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <NeumorphicButton variant="secondary" onClick={() => setToneOpen(true)}>
            <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Log Tone3000 Attribution
          </NeumorphicButton>
          <NeumorphicButton variant="primary" onClick={() => setUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            Upload .nam Model
          </NeumorphicButton>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <NeumorphicInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search NAM models by name, author, or source..."
          className="h-8 min-w-[220px] flex-1"
        />
        <NeumorphicSelect
          value={archFilter}
          onChange={(e) => setArchFilter(e.target.value)}
          className="h-8"
        >
          <option value="all">All Architectures</option>
          <option value="Linear">Linear</option>
          <option value="LSTM">LSTM</option>
          <option value="WaveNet">WaveNet</option>
        </NeumorphicSelect>
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={budgetOnly}
            onChange={(e) => setBudgetOnly(e.target.checked)}
          />
          S905X Realtime Compatible Only
        </label>
      </div>

      {error ? <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} /> : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      {loading ? (
        <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-secondary)]">
          Loading NAM models...
        </RaisedPanel>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Cpu className="h-4 w-4" />}
          title="No NAM models yet"
          description="Upload a .nam file (Linear, Lite LSTM, or WaveNet) to automatically validate sample rate, MFLOPs, and PRISMIX hardware budget compatibility."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((m) => (
            <RaisedPanel key={m.id} padding="md" className="flex flex-col justify-between text-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{m.name}</h3>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      by {m.author || "Unspecified"} · Source: {m.source_name} · License:{" "}
                      {m.license_type}
                    </p>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      m.meets_realtime_budget
                        ? "bg-[var(--status-green-bg)] text-[var(--status-green)]"
                        : "bg-[var(--status-amber-bg)] text-[var(--status-amber)]"
                    }`}
                  >
                    {m.meets_realtime_budget ? "Realtime OK" : "Exceeds Budget"}
                  </span>
                </div>

                {m.description ? (
                  <p className="mt-2 text-[var(--text-primary)]">{m.description}</p>
                ) : null}
                {m.attribution_text ? (
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Attribution: {m.attribution_text}
                  </p>
                ) : null}
                {m.validation_error ? (
                  <p className="mt-1.5 text-[11px] text-[var(--status-red)]">{m.validation_error}</p>
                ) : null}

                <InsetPanel padding="sm" className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <div>
                    <dt className="text-[var(--text-muted)]">Arch</dt>
                    <dd className="text-[var(--text-primary)]">{m.architecture}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Rate</dt>
                    <dd className="text-[var(--text-primary)]">{m.sample_rate} Hz</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Est. Load</dt>
                    <dd className="text-[var(--text-primary)]">{m.estimated_mflops} MFLOPs</dd>
                  </div>
                </InsetPanel>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
                <span>{formatRelativeDate(m.updated_at)}</span>
                <div className="flex items-center gap-2">
                  {m.source_url ? (
                    <a
                      href={m.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {m.file_metadata?.storage_path ? (
                    <button
                      type="button"
                      onClick={() => void handleDownload(m)}
                      className="inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(m)}
                    className="rounded p-1 text-[var(--status-red)] hover:bg-[var(--surface-2)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </RaisedPanel>
          ))}
        </div>
      )}

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload .nam Model">
        <form onSubmit={handleUploadNam} className="space-y-3">
          <input
            type="file"
            accept=".nam"
            required
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-[var(--text-primary)] file:mr-3 file:rounded-md file:border file:border-[var(--border-subtle)] file:bg-[var(--surface-2)] file:px-3 file:py-1.5 file:text-xs"
          />
          <NeumorphicInput
            label="Author"
            type="text"
            value={uploadAuthor}
            onChange={(e) => setUploadAuthor(e.target.value)}
          />
          <NeumorphicInput
            label="License"
            type="text"
            value={uploadLicense}
            onChange={(e) => setUploadLicense(e.target.value)}
          />
          <NeumorphicInput
            label="Description"
            type="text"
            value={uploadDesc}
            onChange={(e) => setUploadDesc(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <NeumorphicButton variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busy || !uploadFile}>
              {busy ? "Uploading..." : "Upload .nam"}
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={toneOpen}
        onClose={() => setToneOpen(false)}
        title="Register Tone3000 Authorized Reference"
        subtitle="Preserves source attribution and licensing metadata without scraping private endpoints."
      >
        <form onSubmit={handleRegisterTone3000} className="space-y-3">
          <NeumorphicInput
            label="Model Name"
            type="text"
            required
            value={toneName}
            onChange={(e) => setToneName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <NeumorphicInput
              label="Author"
              type="text"
              required
              value={toneAuthor}
              onChange={(e) => setToneAuthor(e.target.value)}
            />
            <NeumorphicSelect
              label="Architecture"
              value={toneArch}
              onChange={(e) =>
                setToneArch(e.target.value as "Linear" | "LSTM" | "WaveNet" | "Unknown")
              }
              className="w-full"
            >
              <option value="LSTM">LSTM</option>
              <option value="Linear">Linear</option>
              <option value="WaveNet">WaveNet</option>
              <option value="Unknown">Unknown</option>
            </NeumorphicSelect>
          </div>
          <NeumorphicInput
            label="Tone3000 URL"
            type="url"
            value={toneUrl}
            onChange={(e) => setToneUrl(e.target.value)}
            placeholder="https://www.tone3000.com/tones/..."
          />
          <NeumorphicInput
            label="License"
            type="text"
            required
            value={toneLicense}
            onChange={(e) => setToneLicense(e.target.value)}
          />
          <NeumorphicInput
            label="Attribution"
            type="text"
            value={toneAttribution}
            onChange={(e) => setToneAttribution(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <NeumorphicButton variant="secondary" onClick={() => setToneOpen(false)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busy}>
              Save Reference
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove NAM Asset"
        message={`Remove "${deleteTarget?.name}" from your NAM Library?`}
        confirmLabel="Remove"
        destructive
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
