"use client";

import { useRef, useState } from "react";

export interface Uploaded {
  id: string;
  url: string;
  type: "IMAGE" | "VIDEO";
  filename: string;
}

export default function MediaUpload({
  accept = "image/*,video/*",
  label = "Upload file",
  multiple = false,
  onUploaded,
}: {
  accept?: string;
  label?: string;
  multiple?: boolean;
  onUploaded: (file: Uploaded) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [pct, setPct] = useState<number | null>(null);

  /**
   * Files over ~4 MB (videos) go straight from the browser to Blob storage:
   * the server only accepts ~4.5 MB per request on Vercel.
   */
  async function sendDirect(file: File): Promise<Uploaded> {
    const { upload } = await import("@vercel/blob/client");
    const ext = (file.name.match(/\.(\w{2,5})$/)?.[1] ?? "mp4").toLowerCase();
    const blob = await upload(`uploads/${Date.now()}.${ext}`, file, {
      access: "public",
      handleUploadUrl: "/admin/media/direct",
      multipart: file.size > 8 * 1024 * 1024,
      onUploadProgress: (p) => setPct(Math.round(p.percentage)),
    });
    const res = await fetch("/admin/media/direct", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ register: { url: blob.url, filename: file.name } }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? "Upload failed");
    return json as Uploaded;
  }

  async function send(files: FileList | File[]) {
    setError(null);
    setBusy(true);
    try {
      let direct: boolean | null = null;
      for (const file of Array.from(files)) {
        if (file.size > 4 * 1024 * 1024) {
          if (direct === null) {
            const r = await fetch("/admin/media/direct").then((x) => x.json()).catch(() => ({}));
            direct = !!r.direct;
          }
          if (direct) {
            onUploaded(await sendDirect(file));
            continue;
          }
        }
        const body = new FormData();
        body.append("file", file);
        const res = await fetch("/admin/media/upload", { method: "POST", body });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Upload failed");
        onUploaded(json as Uploaded);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      setPct(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <div
        className={`dropzone${drag ? " is-drag" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (e.dataTransfer.files.length) send(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          hidden
          onChange={(e) => e.target.files && e.target.files.length && send(e.target.files)}
        />
        {busy ? (pct !== null ? `Uploading… ${pct}%` : "Uploading…") : drag ? "Drop to upload" : `${label} — click or drag & drop`}
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
