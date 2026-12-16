import "server-only";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/svg+xml"];
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/ogg"];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_VIDEO_BYTES = 64 * 1024 * 1024; // 64 MB (local dev; see README for prod limits)
/** Videos uploaded straight from the browser to Blob (admin/media/direct). */
export const MAX_DIRECT_VIDEO_BYTES = 200 * 1024 * 1024;

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/ogg": "ogv",
};

export interface StoredFile {
  url: string;
  storage: "local" | "blob";
  filename: string;
  mimeType: string;
  size: number;
  type: "IMAGE" | "VIDEO";
}

export function classify(mime: string): "IMAGE" | "VIDEO" | null {
  if (IMAGE_TYPES.includes(mime)) return "IMAGE";
  if (VIDEO_TYPES.includes(mime)) return "VIDEO";
  return null;
}

export function validate(file: File): { ok: true; kind: "IMAGE" | "VIDEO" } | { ok: false; error: string } {
  const kind = classify(file.type);
  if (!kind) return { ok: false, error: `Unsupported file type: ${file.type || "unknown"}` };
  const max = kind === "IMAGE" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
  if (file.size > max) {
    return { ok: false, error: `File is too large (${(file.size / 1e6).toFixed(1)} MB). Max ${(max / 1e6).toFixed(0)} MB.` };
  }
  return { ok: true, kind };
}

/**
 * Check the file really is what the browser says (by its first bytes), so a
 * renamed script/HTML file can't be stored as an "image". SVGs are text, so
 * we reject ones that carry scripts or event handlers.
 */
export function contentMatches(mime: string, buf: Buffer): true | string {
  const head = buf.subarray(0, 16);
  const hex = head.toString("hex");
  const ascii = head.toString("latin1");
  const ok = (() => {
    switch (mime) {
      case "image/jpeg": return hex.startsWith("ffd8ff");
      case "image/png": return hex.startsWith("89504e470d0a1a0a");
      case "image/gif": return ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a");
      case "image/webp": return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
      case "image/avif": return ascii.slice(4, 8) === "ftyp" && /avi[fs]/.test(buf.subarray(8, 32).toString("latin1"));
      case "video/mp4":
      case "video/quicktime": return ascii.slice(4, 8) === "ftyp" || ["moov", "mdat", "wide", "free"].includes(ascii.slice(4, 8));
      case "video/webm": return hex.startsWith("1a45dfa3");
      case "video/ogg": return ascii.startsWith("OggS");
      case "image/svg+xml": {
        const text = buf.toString("utf8");
        if (!/<svg[\s>]/i.test(text)) return false;
        if (/<script|<foreignObject|\son[a-z]+\s*=|javascript:|<!ENTITY/i.test(text)) return "unsafe";
        return true;
      }
      default: return false;
    }
  })();
  if (ok === "unsafe") return "That SVG contains scripts or event handlers, which aren't allowed. Export it again as a plain SVG or PNG.";
  if (!ok) return "That file doesn't look like a real " + (EXT[mime] ?? "image/video").toUpperCase() + " — it may be renamed or damaged.";
  return true;
}

/**
 * Persist an uploaded file. Uses Vercel Blob when BLOB_READ_WRITE_TOKEN is set,
 * otherwise writes to /public/uploads (works in local dev only — serverless
 * filesystems are read-only, so production needs the Blob token).
 */
export async function store(file: File): Promise<StoredFile> {
  const v = validate(file);
  if (!v.ok) throw new Error(v.error);

  const ext = EXT[file.type] ?? "bin";
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const sniff = contentMatches(file.type, buffer);
  if (sniff !== true) throw new Error(sniff);

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`uploads/${name}`, buffer, {
      access: "public",
      contentType: file.type,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return {
      url: blob.url,
      storage: "blob",
      filename: file.name || name,
      mimeType: file.type,
      size: file.size,
      type: v.kind,
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "File storage is not configured. Set BLOB_READ_WRITE_TOKEN to enable uploads in production.",
    );
  }

  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buffer);
  return {
    url: `/uploads/${name}`,
    storage: "local",
    filename: file.name || name,
    mimeType: file.type,
    size: file.size,
    type: v.kind,
  };
}

export { isVideoUrl } from "./media";
