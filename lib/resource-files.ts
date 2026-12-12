import "server-only";
import { readFile, writeFile, mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

/**
 * Storage for paid class materials. Files never get a public link on the site:
 * learners download them through /learn/r/<id>, which checks access first.
 *
 * Where the bytes live, best first:
 *  - "private": a private Vercel Blob store (PRIVATE_BLOB_READ_WRITE_TOKEN).
 *    Its files can't be opened without the token, even if a URL leaks.
 *  - "public":  the site's normal (public) Blob store, under a long random
 *    name that is never shown to anyone. Safe in practice, but a leaked URL
 *    would work — connect a private store to close that.
 *  - "local":   .data/resources on disk (local development only).
 */
export type FileStore = "private" | "public" | "local";

export const MAX_RESOURCE_BYTES = 100 * 1024 * 1024; // 100 MB
/** Larger PDFs are served as-is (stamping loads the whole file into memory). */
export const MAX_WATERMARK_BYTES = 40 * 1024 * 1024;

const LOCAL_DIR = path.join(process.cwd(), ".data", "resources");

/** Extension → how we serve it. Anything else is a plain download. */
const TYPES: Record<string, { type: string; inline?: boolean }> = {
  pdf: { type: "application/pdf", inline: true },
  png: { type: "image/png", inline: true },
  jpg: { type: "image/jpeg", inline: true },
  jpeg: { type: "image/jpeg", inline: true },
  webp: { type: "image/webp", inline: true },
  gif: { type: "image/gif", inline: true },
  zip: { type: "application/zip" },
  docx: { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  xlsx: { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  pptx: { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  txt: { type: "text/plain; charset=utf-8" },
  csv: { type: "text/csv; charset=utf-8" },
  md: { type: "text/plain; charset=utf-8" },
  ino: { type: "text/plain; charset=utf-8" },
  py: { type: "text/plain; charset=utf-8" },
  c: { type: "text/plain; charset=utf-8" },
  cpp: { type: "text/plain; charset=utf-8" },
  h: { type: "text/plain; charset=utf-8" },
  json: { type: "application/json" },
  stl: { type: "model/stl" },
  step: { type: "application/octet-stream" },
  stp: { type: "application/octet-stream" },
  hex: { type: "application/octet-stream" },
  bin: { type: "application/octet-stream" },
};

export const ALLOWED_EXTENSIONS = Object.keys(TYPES);

/** Content types the browser may declare for a direct upload. */
export const UPLOAD_CONTENT_TYPES = [
  ...new Set(Object.values(TYPES).map((t) => t.type.split(";")[0])),
  "text/x-c",
  "text/x-python",
  "text/markdown",
  "application/x-zip-compressed",
  "application/octet-stream",
];

export function extOf(name: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name.trim());
  return m ? m[1].toLowerCase() : "";
}

export function allowedFileName(name: string): boolean {
  return ALLOWED_EXTENSIONS.includes(extOf(name));
}

/** How to serve a stored file, decided by its extension (never the uploader's claim). */
export function serveAs(fileName: string): { type: string; inline: boolean } {
  const t = TYPES[extOf(fileName)];
  return t ? { type: t.type, inline: !!t.inline } : { type: "application/octet-stream", inline: false };
}

export function privateToken(): string | undefined {
  return process.env.PRIVATE_BLOB_READ_WRITE_TOKEN || undefined;
}

/** Where new uploads go right now. */
export function uploadStore(): FileStore {
  if (privateToken()) return "private";
  if (process.env.BLOB_READ_WRITE_TOKEN) return "public";
  return "local";
}

export function tokenFor(store: FileStore): string | undefined {
  return store === "private" ? privateToken() : process.env.BLOB_READ_WRITE_TOKEN;
}

/** Only accept file references that point into our own Blob stores. */
export function isOurBlobUrl(url: string, store: FileStore): boolean {
  if (store === "local") return false;
  try {
    const u = new URL(url);
    // Blob store hosts look like <store-id>.<access>.blob.vercel-storage.com.
    return u.protocol === "https:" && u.hostname.endsWith(".blob.vercel-storage.com") && u.pathname.startsWith("/resources/");
  } catch {
    return false;
  }
}

export function isLocalKey(key: string): boolean {
  return /^[0-9]+-[a-f0-9]{16}\.[a-z0-9]{1,8}$/.test(key);
}

/** Local development only: keep the file outside /public. */
export async function saveLocal(file: File): Promise<string> {
  // Vercel's filesystem is read-only and not shared between requests.
  if (process.env.VERCEL) {
    throw new Error("File storage isn't set up. Connect a Vercel Blob store to upload class materials.");
  }
  const key = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${extOf(file.name) || "bin"}`;
  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_DIR, key), Buffer.from(await file.arrayBuffer()));
  return key;
}

/** Open a stored file as a stream (null if it's gone). */
export async function openFile(store: FileStore, key: string): Promise<ReadableStream<Uint8Array> | null> {
  if (store === "local") {
    if (!isLocalKey(key)) return null;
    try {
      const buf = await readFile(path.join(LOCAL_DIR, key));
      return new Response(buf).body;
    } catch {
      return null;
    }
  }
  if (!isOurBlobUrl(key, store)) return null;
  const { get } = await import("@vercel/blob");
  const res = await get(key, { access: store, token: tokenFor(store) });
  return res && res.statusCode === 200 ? res.stream : null;
}

export async function readWhole(store: FileStore, key: string): Promise<Buffer | null> {
  const s = await openFile(store, key);
  return s ? Buffer.from(await new Response(s).arrayBuffer()) : null;
}

export async function deleteFile(store: string | null, key: string | null): Promise<void> {
  if (!store || !key) return;
  try {
    if (store === "local") {
      if (isLocalKey(key)) await unlink(path.join(LOCAL_DIR, key));
      return;
    }
    if (store !== "private" && store !== "public") return;
    if (!isOurBlobUrl(key, store)) return;
    const { del } = await import("@vercel/blob");
    await del(key, { token: tokenFor(store) });
  } catch (e) {
    console.error("[resource-files] delete failed", e);
  }
}

/** Plain-ASCII version of a name for the PDF stamp (standard PDF fonts can't draw everything). */
function stampText(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7E]/g, "?")
    .slice(0, 120);
}

/**
 * Stamp "Licensed to <name> · <email>" along the bottom of every page, plus a
 * faint diagonal mark. Returns null if the PDF can't be edited (e.g. encrypted),
 * so the caller can fall back to the original.
 */
export async function watermarkPdf(pdf: Buffer, name: string, email: string): Promise<Uint8Array | null> {
  try {
    const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
    const doc = await PDFDocument.load(pdf, { ignoreEncryption: true, updateMetadata: false });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const who = stampText(`${name} <${email}>`);
    const footer = `Licensed to ${who} - Willary STEM Academy - please don't share`;
    const diag = stampText(name);
    for (const page of doc.getPages()) {
      const { width, height } = page.getSize();
      const size = Math.max(6, Math.min(8, width / 80));
      page.drawText(footer, {
        x: 24,
        y: 12,
        size,
        font,
        color: rgb(0.45, 0.45, 0.5),
        opacity: 0.85,
      });
      const big = Math.min(48, (width * 0.9) / Math.max(1, diag.length * 0.55));
      page.drawText(diag, {
        x: width * 0.18,
        y: height * 0.3,
        size: big,
        font,
        color: rgb(0.5, 0.5, 0.6),
        opacity: 0.07,
        rotate: degrees(35),
      });
    }
    return await doc.save();
  } catch (e) {
    console.error("[resource-files] watermark failed", e);
    return null;
  }
}

export function formatBytes(n: number | null | undefined): string {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}
