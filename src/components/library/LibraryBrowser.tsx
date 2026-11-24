"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Folder as FolderIcon,
  FolderPlus,
  Grid,
  List,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { FileBrowserItem } from "@/components/ui/FileBrowserItem";
import { NeumorphicButton } from "@/components/ui/NeumorphicButton";
import { NeumorphicInput, NeumorphicSelect } from "@/components/ui/NeumorphicInput";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  StatusBanner,
  formatBytes,
  formatRelativeDate,
} from "@/components/ui/Primitives";
import type { FileMetadata, Folder, ItemType } from "@/types/database";

interface LibraryBrowserProps {
  mode: "library" | "trash";
  initialQuery?: string;
}

export function LibraryBrowser({ mode, initialQuery = "" }: LibraryBrowserProps) {
  const isTrash = mode === "trash";

  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderTrail, setFolderTrail] = useState<Array<{ id: string | null; name: string }>>([
    { id: null, name: isTrash ? "Trash" : "My Library" },
  ]);

  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [search, setSearch] = useState(initialQuery);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [compatFilter, setCompatFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<"name" | "updated_at" | "created_at" | "item_type">(
    "updated_at",
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [detailFile, setDetailFile] = useState<FileMetadata | null>(null);
  const [menuTargetId, setMenuTargetId] = useState<string | null>(null);

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadType, setUploadType] = useState<ItemType>("scene");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [renameTarget, setRenameTarget] = useState<{
    kind: "file" | "folder";
    id: string;
    name: string;
  } | null>(null);
  const [moveTarget, setMoveTarget] = useState<FileMetadata | null>(null);
  const [moveFolderId, setMoveFolderId] = useState<string>("");
  const [shareTarget, setShareTarget] = useState<FileMetadata | null>(null);
  const [shareEmail, setShareEmail] = useState("");
  const [sharePerm, setSharePerm] = useState<"view" | "download" | "edit">("download");

  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = useCallback(async () => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const fileParams = new URLSearchParams();
      fileParams.set("trashed", String(isTrash));
      if (!isTrash && !search.trim()) {
        fileParams.set("folder_id", currentFolderId ?? "root");
      }
      if (typeFilter !== "all") fileParams.set("item_type", typeFilter);
      if (categoryFilter !== "all") fileParams.set("category", categoryFilter);
      if (compatFilter !== "all") fileParams.set("compatibility", compatFilter);
      if (search.trim()) fileParams.set("q", search.trim());
      fileParams.set("sort", sortField);
      fileParams.set("order", sortOrder);

      if (dateFilter === "7d") {
        fileParams.set(
          "date_from",
          new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        );
      } else if (dateFilter === "30d") {
        fileParams.set(
          "date_from",
          new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        );
      }

      const folderParams = new URLSearchParams();
      folderParams.set("trashed", String(isTrash));
      if (!isTrash && !search.trim()) {
        folderParams.set("parent_id", currentFolderId ?? "root");
      }

      try {
        const [foldersRes, filesRes] = await Promise.all([
          fetch(`/api/v1/folders?${folderParams.toString()}`),
          fetch(`/api/v1/files?${fileParams.toString()}`),
        ]);

        const [fData, fileData] = await Promise.all([foldersRes.json(), filesRes.json()]);
        if (!active) return;
        if (!foldersRes.ok) throw new Error(fData.error || "Failed to load folders.");
        if (!filesRes.ok) throw new Error(fileData.error || "Failed to load files.");

        setFolders(fData.folders ?? []);
        setFiles(fileData.files ?? []);
        setSelectedIds(new Set());
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load library.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [
    isTrash,
    currentFolderId,
    search,
    typeFilter,
    categoryFilter,
    compatFilter,
    dateFilter,
    sortField,
    sortOrder,
    refreshKey,
  ]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    files.forEach((f) => set.add(f.category));
    return Array.from(set).sort();
  }, [files]);

  const openFolder = (folder: Folder) => {
    setCurrentFolderId(folder.id);
    setFolderTrail((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const navigateTrail = (index: number) => {
    const target = folderTrail[index];
    if (!target) return;
    setCurrentFolderId(target.id);
    setFolderTrail(folderTrail.slice(0, index + 1));
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setBusyAction(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newFolderName.trim(),
          parent_id: currentFolderId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create folder.");
      setNewFolderName("");
      setNewFolderOpen(false);
      setStatusMsg(`Folder "${data.folder.name}" created.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create folder failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    setError(null);

    try {
      const form = new FormData();
      form.append("file", uploadFile);
      form.append("item_type", uploadType);
      if (currentFolderId) form.append("folder_id", currentFolderId);

      const res = await fetch("/api/v1/files", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed.");

      setUploadFile(null);
      setUploadOpen(false);
      setStatusMsg(`Uploaded "${data.file.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (file: FileMetadata) => {
    setError(null);
    try {
      const res = await fetch(`/api/v1/files/${file.id}/download`);
      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Download failed.");
      }

      if (contentType.includes("application/json") && !file.storage_path) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }

      const data = await res.json();
      if (data.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameTarget.name.trim()) return;
    setBusyAction(true);
    setError(null);
    try {
      const endpoint =
        renameTarget.kind === "folder"
          ? `/api/v1/folders/${renameTarget.id}`
          : `/api/v1/files/${renameTarget.id}`;
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: renameTarget.name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Rename failed.");
      setRenameTarget(null);
      setStatusMsg("Renamed successfully.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rename failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleMoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    setBusyAction(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/files/${moveTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder_id: moveFolderId || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Move failed.");
      setMoveTarget(null);
      setStatusMsg(`Moved "${moveTarget.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Move failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDuplicate = async (file: FileMetadata) => {
    setError(null);
    try {
      const res = await fetch(`/api/v1/files/${file.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "duplicate" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Copy failed.");
      setStatusMsg(`Created "${data.file.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duplicate failed.");
    }
  };

  const handleShareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareTarget || !shareEmail.trim()) return;
    setBusyAction(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_id: shareTarget.id,
          shared_with_email: shareEmail.trim(),
          permission: sharePerm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Share failed.");
      setShareTarget(null);
      setShareEmail("");
      setStatusMsg(`Shared "${shareTarget.name}" with ${data.share.shared_with_email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Share failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const setFileTrashState = async (fileIds: string[], trashState: boolean) => {
    setBusyAction(true);
    setError(null);
    try {
      await Promise.all(
        fileIds.map(async (id) => {
          const res = await fetch(`/api/v1/files/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ is_trashed: trashState }),
          });
          if (!res.ok) {
            const d = await res.json();
            throw new Error(d.error || "Action failed.");
          }
        }),
      );
      setStatusMsg(
        trashState
          ? `Moved ${fileIds.length} item(s) to Trash.`
          : `Restored ${fileIds.length} item(s).`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trash action failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const permanentlyDeleteFiles = async (fileIds: string[]) => {
    setBusyAction(true);
    setError(null);
    try {
      await Promise.all(
        fileIds.map(async (id) => {
          const res = await fetch(`/api/v1/files/${id}`, { method: "DELETE" });
          if (!res.ok) {
            const d = await res.json();
            throw new Error(d.error || "Delete failed.");
          }
        }),
      );
      setConfirmDelete(null);
      setStatusMsg(`Permanently deleted ${fileIds.length} item(s).`);
      if (detailFile && fileIds.includes(detailFile.id)) setDetailFile(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === files.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(files.map((f) => f.id)));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            {isTrash ? "Trash" : "My Library"}
          </h1>
          <nav
            aria-label="Folder breadcrumbs"
            className="mt-1 flex items-center gap-1 text-xs text-[var(--text-secondary)]"
          >
            {folderTrail.map((crumb, idx) => (
              <React.Fragment key={crumb.id ?? "root"}>
                {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" /> : null}
                <button
                  type="button"
                  onClick={() => navigateTrail(idx)}
                  className={`rounded px-1.5 py-0.5 hover:bg-[var(--surface-hover)] ${
                    idx === folderTrail.length - 1
                      ? "font-medium text-[var(--text-primary)]"
                      : ""
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isTrash ? (
            <>
              <NeumorphicButton variant="secondary" onClick={() => setNewFolderOpen(true)}>
                <FolderPlus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                New Folder
              </NeumorphicButton>
              <NeumorphicButton variant="primary" onClick={() => setUploadOpen(true)}>
                <Upload className="h-3.5 w-3.5" />
                Upload File
              </NeumorphicButton>
            </>
          ) : null}

          <InsetPanel padding="none" className="inline-flex rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`rounded p-1.5 ${
                viewMode === "list"
                  ? "neu-control text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`rounded p-1.5 ${
                viewMode === "grid"
                  ? "neu-control text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
            </button>
          </InsetPanel>
        </div>
      </div>

      {/* Filter & Sort Toolbar */}
      <RaisedPanel padding="sm" className="flex flex-wrap items-center gap-2 text-xs">
        <NeumorphicInput
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by filename..."
          aria-label="Filter library by filename"
          className="h-8 min-w-[180px] flex-1"
        />

        <NeumorphicSelect
          aria-label="Filter by file type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-8"
        >
          <option value="all">All Types</option>
          <option value="scene">Scenes</option>
          <option value="preset">Presets</option>
          <option value="fx">FX Assets</option>
          <option value="nam">NAM Models</option>
          <option value="artwork">Artwork</option>
          <option value="other">Other</option>
        </NeumorphicSelect>

        <NeumorphicSelect
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </NeumorphicSelect>

        <NeumorphicSelect
          aria-label="Filter by date modified"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-8"
        >
          <option value="all">Any Time</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </NeumorphicSelect>

        <NeumorphicSelect
          aria-label="Filter by device compatibility"
          value={compatFilter}
          onChange={(e) => setCompatFilter(e.target.value)}
          className="h-8"
        >
          <option value="all">All Devices</option>
          <option value="PRISMIX Studio">PRISMIX Studio</option>
          <option value="PRISMIX-HCU">PRISMIX-HCU</option>
        </NeumorphicSelect>

        <NeumorphicSelect
          aria-label="Sort field"
          value={sortField}
          onChange={(e) =>
            setSortField(e.target.value as "name" | "updated_at" | "created_at" | "item_type")
          }
          className="h-8"
        >
          <option value="updated_at">Sort: Last modified</option>
          <option value="name">Sort: Name</option>
          <option value="created_at">Sort: Date created</option>
          <option value="item_type">Sort: Type</option>
        </NeumorphicSelect>

        <NeumorphicButton
          size="sm"
          variant="secondary"
          className="h-8"
          onClick={() => setSortOrder((o) => (o === "asc" ? "desc" : "asc"))}
        >
          {sortOrder === "asc" ? "Asc" : "Desc"}
        </NeumorphicButton>
      </RaisedPanel>

      {error ? (
        <StatusBanner kind="error" message={error} onDismiss={() => setError(null)} />
      ) : null}
      {statusMsg ? (
        <StatusBanner kind="success" message={statusMsg} onDismiss={() => setStatusMsg(null)} />
      ) : null}

      {selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-primary-muted)] px-3 py-2 text-xs">
          <span className="font-medium text-[var(--text-primary)]">
            {selectedIds.size} item(s) selected
          </span>
          <div className="flex items-center gap-2">
            {isTrash ? (
              <>
                <NeumorphicButton
                  size="sm"
                  onClick={() => void setFileTrashState(Array.from(selectedIds), false)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </NeumorphicButton>
                <NeumorphicButton
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    setConfirmDelete({
                      title: "Delete Selected Files Permanently",
                      message: `Permanently delete ${selectedIds.size} file(s) and their stored assets? This cannot be undone.`,
                      onConfirm: () => permanentlyDeleteFiles(Array.from(selectedIds)),
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Permanently
                </NeumorphicButton>
              </>
            ) : (
              <NeumorphicButton
                size="sm"
                variant="danger"
                onClick={() => void setFileTrashState(Array.from(selectedIds), true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Move to Trash
              </NeumorphicButton>
            )}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-4">
        <div className={detailFile ? "lg:col-span-3" : "lg:col-span-4"}>
          {loading ? (
            <RaisedPanel padding="lg" className="text-center text-xs text-[var(--text-secondary)]">
              Loading library items...
            </RaisedPanel>
          ) : folders.length === 0 && files.length === 0 ? (
            <EmptyState
              icon={<FolderIcon className="h-4 w-4" />}
              title={isTrash ? "Trash is empty" : "No files or folders here"}
              description={
                isTrash
                  ? "Files you move to Trash will appear here until restored or permanently deleted."
                  : "Create a folder or upload a PRISMIX scene, preset, FX package, or .nam model."
              }
            />
          ) : viewMode === "list" ? (
            <RaisedPanel padding="none" className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)]">
                    <th className="w-8 px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label="Select all files"
                        checked={files.length > 0 && selectedIds.size === files.length}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th className="py-2.5 pr-3 font-medium">Name</th>
                    <th className="py-2.5 pr-3 font-medium">Type</th>
                    <th className="py-2.5 pr-3 font-medium">Category</th>
                    <th className="py-2.5 pr-3 font-medium">Size</th>
                    <th className="py-2.5 pr-3 font-medium">Modified</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {folders.map((folder) => (
                    <tr key={folder.id} className="hover:bg-[var(--surface-hover)]">
                      <td className="px-3 py-2" />
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          onClick={() => (isTrash ? undefined : openFolder(folder))}
                          className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                        >
                          <FolderIcon className="h-4 w-4 text-[var(--accent-primary)]" />
                          {folder.name}
                        </button>
                      </td>
                      <td className="py-2 pr-3 text-[var(--text-secondary)]">Folder</td>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">—</td>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">—</td>
                      <td className="py-2 pr-3 text-[var(--text-secondary)]">
                        {formatRelativeDate(folder.updated_at)}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setRenameTarget({
                              kind: "folder",
                              id: folder.id,
                              name: folder.name,
                            })
                          }
                          aria-label={`Rename ${folder.name}`}
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {files.map((file) => (
                    <FileBrowserItem
                      key={file.id}
                      file={file}
                      viewMode="list"
                      selected={selectedIds.has(file.id)}
                      isActiveDetail={detailFile?.id === file.id}
                      isTrash={isTrash}
                      menuOpen={menuTargetId === file.id}
                      onToggleSelect={() => toggleSelect(file.id)}
                      onInspect={() => {
                        setDetailFile(file);
                        setMenuTargetId(null);
                      }}
                      onDownload={() => void handleDownload(file)}
                      onRestore={() => void setFileTrashState([file.id], false)}
                      onToggleMenu={() =>
                        setMenuTargetId((cur) => (cur === file.id ? null : file.id))
                      }
                      onRename={() => {
                        setRenameTarget({ kind: "file", id: file.id, name: file.name });
                        setMenuTargetId(null);
                      }}
                      onMove={() => {
                        setMoveTarget(file);
                        setMoveFolderId(file.folder_id || "");
                        setMenuTargetId(null);
                      }}
                      onDuplicate={() => {
                        void handleDuplicate(file);
                        setMenuTargetId(null);
                      }}
                      onShare={() => {
                        setShareTarget(file);
                        setMenuTargetId(null);
                      }}
                      onTrash={() => {
                        void setFileTrashState([file.id], true);
                        setMenuTargetId(null);
                      }}
                      onPermanentDelete={() => {
                        setMenuTargetId(null);
                        setConfirmDelete({
                          title: "Delete Permanently",
                          message: `Permanently delete "${file.name}"? This cannot be undone.`,
                          onConfirm: () => permanentlyDeleteFiles([file.id]),
                        });
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </RaisedPanel>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => (isTrash ? undefined : openFolder(folder))}
                  className="neu-panel flex items-center gap-2.5 rounded-lg p-3 text-left hover:bg-[var(--surface-hover)]"
                >
                  <FolderIcon className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {folder.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Folder</div>
                  </div>
                </button>
              ))}

              {files.map((file) => (
                <FileBrowserItem
                  key={file.id}
                  file={file}
                  viewMode="grid"
                  selected={selectedIds.has(file.id)}
                  isActiveDetail={detailFile?.id === file.id}
                  isTrash={isTrash}
                  menuOpen={false}
                  onToggleSelect={() => toggleSelect(file.id)}
                  onInspect={() => setDetailFile(file)}
                  onDownload={() => void handleDownload(file)}
                  onRestore={() => void setFileTrashState([file.id], false)}
                  onToggleMenu={() => {}}
                  onRename={() => {}}
                  onMove={() => {}}
                  onDuplicate={() => {}}
                  onShare={() => {}}
                  onTrash={() => {}}
                  onPermanentDelete={() => {}}
                />
              ))}
            </div>
          )}
        </div>

        {/* File Details Inspector */}
        {detailFile ? (
          <RaisedPanel padding="md" className="text-xs">
            <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="min-w-0">
                <h2 className="truncate font-semibold text-[var(--text-primary)]">
                  {detailFile.name}
                </h2>
                <p className="mt-0.5 uppercase text-[11px] text-[var(--text-secondary)]">
                  {detailFile.item_type} · {detailFile.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailFile(null)}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Close
              </button>
            </div>

            <dl className="mt-3 space-y-2 text-[11px]">
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Size</dt>
                <dd className="font-mono text-[var(--text-primary)]">
                  {formatBytes(detailFile.size_bytes)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">MIME</dt>
                <dd className="font-mono text-[var(--text-primary)]">{detailFile.mime_type}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Version</dt>
                <dd className="font-mono text-[var(--text-primary)]">
                  v{detailFile.version} (schema v{detailFile.schema_version})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Updated</dt>
                <dd className="text-[var(--text-primary)]">
                  {formatRelativeDate(detailFile.updated_at)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-secondary)]">Compatibility</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  {(detailFile.device_compatibility ?? []).map((c) => (
                    <span
                      key={c}
                      className="neu-inset rounded px-1.5 py-0.5 text-[10px] text-[var(--text-primary)]"
                    >
                      {c}
                    </span>
                  ))}
                </dd>
              </div>
              {detailFile.sha256 ? (
                <div>
                  <dt className="text-[var(--text-secondary)]">SHA-256</dt>
                  <dd className="mt-0.5 break-all font-mono text-[10px] text-[var(--text-muted)]">
                    {detailFile.sha256}
                  </dd>
                </div>
              ) : null}
            </dl>
          </RaisedPanel>
        ) : null}
      </div>

      {/* Create Folder Modal */}
      <Modal
        open={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        title="Create Folder"
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          <NeumorphicInput
            id="folder-name"
            label="Folder Name"
            type="text"
            required
            maxLength={120}
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="e.g. Live Tour 2026"
          />
          <div className="flex justify-end gap-2">
            <NeumorphicButton variant="secondary" onClick={() => setNewFolderOpen(false)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busyAction}>
              {busyAction ? "Creating..." : "Create"}
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      {/* Upload File Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Asset"
        subtitle="Supported: .json (Scene/Preset), .cfg (PRISMIX v1 scene), .prxp, .nam, .ttl, .zip (LV2), .png/.jpg/.webp"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <NeumorphicSelect
            id="upload-type"
            label="Asset Type"
            value={uploadType}
            onChange={(e) => setUploadType(e.target.value as ItemType)}
            className="w-full"
          >
            <option value="scene">Scene (.json / .cfg)</option>
            <option value="preset">Preset (.json / .prxp)</option>
            <option value="fx">FX / LV2 Package (.ttl / .zip / .json)</option>
            <option value="nam">NAM Model (.nam)</option>
            <option value="artwork">Artwork (.png / .jpg / .webp)</option>
          </NeumorphicSelect>

          <div>
            <label htmlFor="upload-file" className="block text-xs font-medium text-[var(--text-secondary)]">
              Select File
            </label>
            <input
              id="upload-file"
              type="file"
              required
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-xs text-[var(--text-primary)] file:mr-3 file:rounded-md file:border file:border-[var(--border-subtle)] file:bg-[var(--surface-2)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <NeumorphicButton variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={uploading || !uploadFile}>
              {uploading ? "Uploading..." : "Upload"}
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title={`Rename ${renameTarget?.kind === "folder" ? "Folder" : "File"}`}
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <NeumorphicInput
            type="text"
            required
            value={renameTarget?.name ?? ""}
            onChange={(e) =>
              setRenameTarget((prev) => (prev ? { ...prev, name: e.target.value } : null))
            }
          />
          <div className="flex justify-end gap-2">
            <NeumorphicButton variant="secondary" onClick={() => setRenameTarget(null)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busyAction}>
              Save
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      {/* Move Modal */}
      <Modal
        open={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        title="Move File"
        subtitle={moveTarget?.name}
      >
        <form onSubmit={handleMoveSubmit} className="space-y-4">
          <NeumorphicSelect
            value={moveFolderId}
            onChange={(e) => setMoveFolderId(e.target.value)}
            className="w-full"
          >
            <option value="">My Library (Root)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </NeumorphicSelect>
          <div className="flex justify-end gap-2">
            <NeumorphicButton variant="secondary" onClick={() => setMoveTarget(null)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busyAction}>
              Move
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      {/* Share Modal */}
      <Modal
        open={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        title="Share File"
        subtitle={shareTarget?.name}
      >
        <form onSubmit={handleShareSubmit} className="space-y-4">
          <NeumorphicInput
            id="share-email"
            label="Recipient Email"
            type="email"
            required
            value={shareEmail}
            onChange={(e) => setShareEmail(e.target.value)}
            placeholder="colleague@studio.com"
          />
          <NeumorphicSelect
            id="share-perm"
            label="Permission"
            value={sharePerm}
            onChange={(e) => setSharePerm(e.target.value as "view" | "download" | "edit")}
            className="w-full"
          >
            <option value="view">View metadata</option>
            <option value="download">View &amp; Download</option>
            <option value="edit">Edit</option>
          </NeumorphicSelect>
          <div className="flex justify-end gap-2">
            <NeumorphicButton variant="secondary" onClick={() => setShareTarget(null)}>
              Cancel
            </NeumorphicButton>
            <NeumorphicButton type="submit" variant="primary" disabled={busyAction}>
              Share
            </NeumorphicButton>
          </div>
        </form>
      </Modal>

      {/* Permanent Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={confirmDelete?.title ?? "Confirm Delete"}
        message={confirmDelete?.message ?? ""}
        confirmLabel="Delete Permanently"
        destructive
        busy={busyAction}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) void confirmDelete.onConfirm();
        }}
      />
    </div>
  );
}
