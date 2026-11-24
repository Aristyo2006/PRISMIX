import { describe, expect, it } from "vitest";
import {
  buildStorageObjectPath,
  sanitizeFilename,
  validateUploadBuffer,
} from "@/lib/security/file-validation";

describe("File Upload Validation & Path Isolation", () => {
  it("sanitizes path traversal attempts in filenames", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFilename("C:\\Users\\test\\scene<1>.json")).toBe("scene_1_.json");
  });

  it("rejects unsupported extensions such as .exe or .sh", () => {
    const bytes = new TextEncoder().encode("#!/bin/sh\nrm -rf /");
    const res = validateUploadBuffer("exploit.sh", bytes);
    expect(res.ok).toBe(false);
  });

  it("rejects spoofed PNG files that do not start with PNG magic bytes", () => {
    const fakePng = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const res = validateUploadBuffer("cover.png", fakePng, "artwork");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("PNG signature");
    }
  });

  it("accepts valid PNG magic bytes and assigns canonical image/png MIME", () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const res = validateUploadBuffer("cover.png", validPng, "artwork");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.canonicalMime).toBe("image/png");
      expect(res.data.itemType).toBe("artwork");
    }
  });

  it("rejects malformed .nam JSON uploads and mismatches", () => {
    const badJson = new TextEncoder().encode("{not valid json");
    expect(validateUploadBuffer("amp.nam", badJson, "nam").ok).toBe(false);

    const validJson = new TextEncoder().encode('{"architecture":"Linear","weights":[1]}');
    expect(validateUploadBuffer("amp.nam", validJson, "scene").ok).toBe(false);
    expect(validateUploadBuffer("amp.nam", validJson, "nam").ok).toBe(true);
  });

  it("builds owner-prefixed private storage paths", () => {
    const path = buildStorageObjectPath("user-123", "nam", "asset-456", "../my amp.nam");
    expect(path).toBe("user-123/nam/asset-456/my amp.nam");
  });
});
