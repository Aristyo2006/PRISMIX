"use client";

import React from "react";
import {
  Copy,
  Download,
  FileAudio,
  Info,
  MoreVertical,
  MoveRight,
  Pencil,
  RotateCcw,
  Share2,
  Trash2,
} from "lucide-react";
import { formatBytes, formatRelativeDate } from "@/lib/format";
import type { FileMetadata } from "@/types/database";

interface FileBrowserItemProps {
  file: FileMetadata;
  viewMode: "list" | "grid";
  selected: boolean;
  isActiveDetail: boolean;
  isTrash: boolean;
  menuOpen: boolean;
  onToggleSelect: () => void;
  onInspect: () => void;
  onDownload: () => void;
  onRestore: () => void;
  onToggleMenu: () => void;
  onRename: () => void;
  onMove: () => void;
  onDuplicate: () => void;
  onShare: () => void;
  onTrash: () => void;
  onPermanentDelete: () => void;
}

export function FileBrowserItem({
  file,
  viewMode,
  selected,
  isActiveDetail,
  isTrash,
  menuOpen,
  onToggleSelect,
  onInspect,
  onDownload,
  onRestore,
  onToggleMenu,
  onRename,
  onMove,
  onDuplicate,
  onShare,
  onTrash,
  onPermanentDelete,
}: FileBrowserItemProps) {
  if (viewMode === "grid") {
    return (
      <div
        className={`neu-panel flex flex-col justify-between rounded-lg p-3 transition-colors ${
          isActiveDetail ? "border-[var(--accent-primary)]" : ""
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button type="button" onClick={onInspect} className="min-w-0 text-left">
            <div className="truncate text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]">
              {file.name}
            </div>
            <div className="mt-1 text-[11px] uppercase text-[var(--text-secondary)]">
              {file.item_type} · {formatBytes(file.size_bytes)}
            </div>
          </button>
          <input
            type="checkbox"
            aria-label={`Select ${file.name}`}
            checked={selected}
            onChange={onToggleSelect}
          />
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
          <span className="font-mono">v{file.version}</span>
          {!isTrash ? (
            <button
              type="button"
              onClick={onDownload}
              className="font-medium text-[var(--accent-primary)] hover:underline"
            >
              Download
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestore}
              className="font-medium text-[var(--status-green)] hover:underline"
            >
              Restore
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <tr
      className={`transition-colors hover:bg-[var(--surface-hover)] ${
        isActiveDetail ? "bg-[var(--surface-hover)]" : ""
      }`}
    >
      <td className="px-3 py-2">
        <input
          type="checkbox"
          aria-label={`Select ${file.name}`}
          checked={selected}
          onChange={onToggleSelect}
        />
      </td>
      <td className="py-2 pr-3">
        <button
          type="button"
          onClick={onInspect}
          className="inline-flex items-center gap-2 text-left font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
        >
          <FileAudio className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
          <span className="max-w-[140px] truncate sm:max-w-[260px]">{file.name}</span>
        </button>
      </td>
      <td className="py-2 pr-3 uppercase text-[var(--text-secondary)]">{file.item_type}</td>
      <td className="py-2 pr-3 text-[var(--text-secondary)]">{file.category}</td>
      <td className="py-2 pr-3 font-mono text-[var(--text-secondary)]">
        {formatBytes(file.size_bytes)}
      </td>
      <td className="py-2 pr-3 text-[var(--text-secondary)]">
        {formatRelativeDate(file.updated_at)}
      </td>
      <td className="relative py-2 pr-3 text-right">
        <div className="inline-flex items-center gap-1">
          {!isTrash ? (
            <button
              type="button"
              onClick={onDownload}
              title="Download"
              aria-label={`Download ${file.name}`}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestore}
              title="Restore"
              aria-label={`Restore ${file.name}`}
              className="rounded p-1 text-[var(--status-green)] hover:bg-[var(--surface-2)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMenu}
            aria-label={`More actions for ${file.name}`}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>
        </div>

        {menuOpen ? (
          <div className="neu-raised absolute right-3 top-8 z-20 w-44 rounded-md py-1 text-left">
            <button
              type="button"
              onClick={onInspect}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            >
              <Info className="h-3.5 w-3.5" /> Details
            </button>
            {!isTrash ? (
              <>
                <button
                  type="button"
                  onClick={onRename}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                >
                  <Pencil className="h-3.5 w-3.5" /> Rename
                </button>
                <button
                  type="button"
                  onClick={onMove}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                >
                  <MoveRight className="h-3.5 w-3.5" /> Move to folder
                </button>
                <button
                  type="button"
                  onClick={onDuplicate}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                >
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={onShare}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share
                </button>
                <button
                  type="button"
                  onClick={onTrash}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[var(--status-red)] hover:bg-[var(--surface-hover)]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Move to Trash
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onPermanentDelete}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-[var(--status-red)] hover:bg-[var(--surface-hover)]"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Permanently
              </button>
            )}
          </div>
        ) : null}
      </td>
    </tr>
  );
}
