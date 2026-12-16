/** Public event documents (WRC downloads): allowed types, size, checks. */

export const DOC_MAX_BYTES = 25 * 1024 * 1024; // 25 MB
export const DOC_EXT = ["pdf", "docx", "doc", "pptx", "xlsx"] as const;
export const DOC_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

export function docExt(name: string): string | null {
  const m = name.toLowerCase().match(/\.([a-z]{3,4})$/);
  return m && (DOC_EXT as readonly string[]).includes(m[1]) ? m[1] : null;
}

/** Does the start of the file match its extension? (Stops renamed HTML/scripts.) */
export function docBytesMatch(ext: string, head: Uint8Array): boolean {
  const hex = Array.from(head.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  if (ext === "pdf") return hex.startsWith("25504446"); // %PDF
  if (ext === "doc") return hex.startsWith("d0cf11e0");
  return hex.startsWith("504b0304"); // docx/pptx/xlsx are zip files
}

/** "PDF · 240 KB" */
export function docLabel(fileName: string | null | undefined, size: number | null | undefined): string {
  const ext = fileName ? docExt(fileName)?.toUpperCase() ?? "File" : "File";
  if (!size) return ext;
  const kb = size / 1024;
  return `${ext} · ${kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toFixed(1)} MB`}`;
}

/** A stored document URL must be ours: local /uploads/docs/ or our public Blob store's docs/ folder. */
export function isOurDocUrl(url: string): boolean {
  if (url.startsWith("/uploads/docs/") && !url.includes("..")) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com") && u.pathname.startsWith("/docs/");
  } catch {
    return false;
  }
}
