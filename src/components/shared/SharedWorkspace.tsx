"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Trash2, Users } from "lucide-react";
import { RaisedPanel } from "@/components/ui/NeumorphicSurface";
import { EmptyState, StatusBanner, formatBytes, formatRelativeDate } from "@/components/ui/Primitives";

interface ShareItem {
  id: string;
  file_id: string;
  shared_with_email: string;
  permission: string;
  created_at: string;
  file_metadata?: {
    id: string;
    name: string;
    item_type: string;
    size_bytes: number;
    updated_at: string;
  } | null;
}

export function SharedWorkspace() {
  const [sharedWithMe, setSharedWithMe] = useState<ShareItem[]>([]);
  const [sharedByMe, setSharedByMe] = useState<ShareItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadShares = useCallback(async () => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/v1/shares");
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Failed to load shared items.");
        setSharedWithMe(data.shared_with_me ?? []);
        setSharedByMe(data.shared_by_me ?? []);
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load shared items.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const handleDownload = async (fileId: string) => {
    try {
      const res = await fetch(`/api/v1/files/${fileId}/download`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Download failed.");
      if (data.url) window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  };

  const handleRevoke = async (shareId: string) => {
    try {
      const res = await fetch(`/api/v1/shares/${shareId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to revoke share.");
      }
      setStatusMsg("Share access revoked.");
      await loadShares();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke share.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-3">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Shared</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Explicitly shared files received from collaborators and outbound shares you control.
        </p>
      </div>

      {error ? <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} /> : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Shared With Me
        </h2>
        {loading ? (
          <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-secondary)]">
            Loading shares...
          </RaisedPanel>
        ) : sharedWithMe.length === 0 ? (
          <EmptyState
            icon={<Users className="h-4 w-4" />}
            title="Nothing shared with you"
            description="Files shared directly with your PRISMIX Cloud Recall account will appear here."
          />
        ) : (
          <RaisedPanel padding="none" className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                  <th className="px-3 py-2.5 font-medium">File</th>
                  <th className="px-3 py-2.5 font-medium">Type</th>
                  <th className="px-3 py-2.5 font-medium">Size</th>
                  <th className="px-3 py-2.5 font-medium">Permission</th>
                  <th className="px-3 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {sharedWithMe.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                      {s.file_metadata?.name ?? s.file_id}
                    </td>
                    <td className="px-3 py-2.5 uppercase text-[var(--text-secondary)]">
                      {s.file_metadata?.item_type ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)]">
                      {formatBytes(s.file_metadata?.size_bytes ?? 0)}
                    </td>
                    <td className="px-3 py-2.5 uppercase text-[var(--accent-primary)]">
                      {s.permission}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {s.permission === "download" || s.permission === "edit" ? (
                        <button
                          type="button"
                          onClick={() => void handleDownload(s.file_id)}
                          className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </button>
                      ) : (
                        <span className="text-[var(--text-muted)]">View only</span>
                      )}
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
          Shared By Me
        </h2>
        {sharedByMe.length === 0 ? (
          <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-muted)]">
            You have not shared any private files. Share individual items from My Library.
          </RaisedPanel>
        ) : (
          <RaisedPanel padding="none" className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                  <th className="px-3 py-2.5 font-medium">File</th>
                  <th className="px-3 py-2.5 font-medium">Recipient</th>
                  <th className="px-3 py-2.5 font-medium">Permission</th>
                  <th className="px-3 py-2.5 font-medium">Shared On</th>
                  <th className="px-3 py-2.5 text-right font-medium">Revoke</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {sharedByMe.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--surface-hover)]">
                    <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                      {s.file_metadata?.name ?? s.file_id}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-primary)]">{s.shared_with_email}</td>
                    <td className="px-3 py-2.5 uppercase text-[var(--accent-primary)]">
                      {s.permission}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-secondary)]">
                      {formatRelativeDate(s.created_at)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleRevoke(s.id)}
                        className="rounded p-1 text-[var(--status-red)] hover:bg-[var(--surface-2)]"
                        title="Revoke share"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </RaisedPanel>
        )}
      </section>
    </div>
  );
}
