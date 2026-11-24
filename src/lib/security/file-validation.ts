import type { ItemType } from "@/types/database";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export interface AllowedExtensionRule {
  itemType: ItemType;
  category: string;
  canonicalMime: string;
  maxBytes: number;
  inspectContent: "json" | "text" | "png" | "jpeg" | "webp" | "archive" | "any";
}

export const ALLOWED_UPLOAD_RULES: Record<string, AllowedExtensionRule> = {
  ".json": {
    itemType: "scene",
    category: "scene",
    canonicalMime: "application/json",
    maxBytes: 10 * 1024 * 1024,
    inspectContent: "json",
  },
  ".cfg": {
    itemType: "scene",
    category: "scene_cfg",
    canonicalMime: "text/plain",
    maxBytes: 2 * 1024 * 1024,
    inspectContent: "text",
  },
  ".prxp": {
    itemType: "preset",
    category: "pedalboard",
    canonicalMime: "text/plain",
    maxBytes: 1024 * 1024,
    inspectContent: "text",
  },
  ".nam": {
    itemType: "nam",
    category: "amp_model",
    canonicalMime: "application/json",
    maxBytes: 25 * 1024 * 1024,
    inspectContent: "json",
  },
  ".ttl": {
    itemType: "fx",
    category: "lv2_manifest",
    canonicalMime: "text/turtle",
    maxBytes: 2 * 1024 * 1024,
    inspectContent: "text",
  },
  ".zip": {
    itemType: "fx",
    category: "lv2_bundle",
    canonicalMime: "application/zip",
    maxBytes: 50 * 1024 * 1024,
    inspectContent: "archive",
  },
  ".png": {
    itemType: "artwork",
    category: "artwork",
    canonicalMime: "image/png",
    maxBytes: 5 * 1024 * 1024,
    inspectContent: "png",
  },
  ".jpg": {
    itemType: "artwork",
    category: "artwork",
    canonicalMime: "image/jpeg",
    maxBytes: 5 * 1024 * 1024,
    inspectContent: "jpeg",
  },
  ".jpeg": {
    itemType: "artwork",
    category: "artwork",
    canonicalMime: "image/jpeg",
    maxBytes: 5 * 1024 * 1024,
    inspectContent: "jpeg",
  },
  ".webp": {
    itemType: "artwork",
    category: "artwork",
    canonicalMime: "image/webp",
    maxBytes: 5 * 1024 * 1024,
    inspectContent: "webp",
  },
};

export function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() || "untitled";
  const cleaned = base
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 140) : "untitled";
}

export function extractExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  if (idx <= 0 || idx === filename.length - 1) return "";
  return filename.slice(idx).toLowerCase();
}

function hasPrefix(buf: Uint8Array, prefix: number[]): boolean {
  if (buf.length < prefix.length) return false;
  return prefix.every((b, i) => buf[i] === b);
}

function validateMagicBytes(bytes: Uint8Array, kind: AllowedExtensionRule["inspectContent"]): string | null {
  if (bytes.length === 0) {
    return "Uploaded file is empty.";
  }

  switch (kind) {
    case "png":
      if (!hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
        return "File content does not match PNG signature.";
      }
      return null;
    case "jpeg":
      if (!hasPrefix(bytes, [0xff, 0xd8, 0xff])) {
        return "File content does not match JPEG signature.";
      }
      return null;
    case "webp":
      if (
        bytes.length < 12 ||
        !hasPrefix(bytes, [0x52, 0x49, 0x46, 0x46]) ||
        bytes[8] !== 0x57 ||
        bytes[9] !== 0x45 ||
        bytes[10] !== 0x42 ||
        bytes[11] !== 0x50
      ) {
        return "File content does not match WEBP signature.";
      }
      return null;
    case "archive":
      if (!hasPrefix(bytes, [0x50, 0x4b, 0x03, 0x04])) {
        return "File content does not match ZIP archive signature.";
      }
      return null;
    case "json": {
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 64)).trimStart();
      if (!text.startsWith("{") && !text.startsWith("[")) {
        return "JSON asset must begin with a valid JSON object or array.";
      }
      try {
        JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      } catch {
        return "File contains malformed UTF-8 or invalid JSON.";
      }
      return null;
    }
    case "text": {
      // Reject binary NUL bytes
      for (let i = 0; i < Math.min(bytes.length, 4096); i += 1) {
        if (bytes[i] === 0) {
          return "Text configuration file contains invalid binary NUL bytes.";
        }
      }
      return null;
    }
    default:
      return null;
  }
}

export interface ValidatedUpload {
  safeName: string;
  extension: string;
  itemType: ItemType;
  category: string;
  canonicalMime: string;
  sizeBytes: number;
}

export function validateUploadBuffer(
  rawFilename: string,
  bytes: Uint8Array,
  requestedType?: ItemType,
): { ok: true; data: ValidatedUpload } | { ok: false; error: string } {
  const safeName = sanitizeFilename(rawFilename);
  const extension = extractExtension(safeName);
  const rule = ALLOWED_UPLOAD_RULES[extension];

  if (!rule) {
    return {
      ok: false,
      error: `Unsupported file extension "${extension || "(none)"}". Allowed: ${Object.keys(ALLOWED_UPLOAD_RULES).join(", ")}.`,
    };
  }

  if (bytes.byteLength <= 0) {
    return { ok: false, error: "File cannot be empty." };
  }

  if (bytes.byteLength > rule.maxBytes || bytes.byteLength > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `File exceeds maximum allowed size (${Math.round(rule.maxBytes / (1024 * 1024))} MB for ${extension}).`,
    };
  }

  const magicErr = validateMagicBytes(bytes, rule.inspectContent);
  if (magicErr) {
    return { ok: false, error: magicErr };
  }

  let effectiveType = rule.itemType;
  let effectiveCategory = rule.category;

  if (requestedType && extension === ".json") {
    if (requestedType === "preset" || requestedType === "scene" || requestedType === "fx") {
      effectiveType = requestedType;
      effectiveCategory = requestedType;
    }
  } else if (requestedType && requestedType !== rule.itemType) {
    // Reject mismatched category claims (e.g. claiming a .png is a .nam model)
    if (!(requestedType === "other" && rule.itemType === "artwork")) {
      return {
        ok: false,
        error: `Extension ${extension} belongs to "${rule.itemType}", not "${requestedType}".`,
      };
    }
  }

  return {
    ok: true,
    data: {
      safeName,
      extension,
      itemType: effectiveType,
      category: effectiveCategory,
      canonicalMime: rule.canonicalMime,
      sizeBytes: bytes.byteLength,
    },
  };
}

export function buildStorageObjectPath(
  ownerId: string,
  itemType: ItemType,
  assetId: string,
  safeFilename: string,
): string {
  const folderMap: Record<ItemType, string> = {
    scene: "scenes",
    preset: "presets",
    fx: "fx",
    nam: "nam",
    artwork: "artwork",
    other: "other",
  };
  return `${ownerId}/${folderMap[itemType]}/${assetId}/${sanitizeFilename(safeFilename)}`;
}
