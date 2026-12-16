"use client";

import { useRef, useState } from "react";
import { DOC_MAX_BYTES, docExt, docLabel } from "@/lib/documents";

type Doc = { url: string; fileName: string; fileSize: number };

/**
 * Upload / replace / remove one public document (PDF, Word…). Writes hidden
 * fileUrl, fileName and fileSize inputs for the surrounding form; nothing is
 * saved until the admin presses Save.
 */
export default function DocumentUpload({ initial }: { initial: Doc | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [doc, setDoc] = useState<Doc | null>(initial);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File) {
    setError(null);
    const ext = docExt(file.name);
    if (!ext) return setError("Upload a PDF, Word, PowerPoint or Excel file.");
    if (file.size > DOC_MAX_BYTES) return setError("That file is over 25 MB.");
    setPct(0);
    try {
      const { direct } = await fetch("/admin/documents/upload").then((r) => r.json());
      let res: Response;
      if (direct) {
        const { upload } = await import("@vercel/blob/client");
        const safe = file.name.replace(/[^\w.-]+/g, "-").replace(/^-+/, "").slice(-100) || `document.${ext}`;
        const blob = await upload(`docs/${safe}`, file, {
          access: "public",
          handleUploadUrl: "/admin/documents/upload",
          multipart: file.size > 8 * 1024 * 1024,
          onUploadProgress: (p) => setPct(Math.round(p.percentage)),
        });
        res = await fetch("/admin/documents/upload", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ register: { url: blob.url, fileName: file.name } }),
        });
      } else {
        const fd = new FormData();
        fd.append("file", file);
        res = await fetch("/admin/documents/upload", { method: "POST", body: fd });
      }
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Upload failed");
      setDoc({ url: j.url, fileName: j.fileName, fileSize: j.fileSize });
    } catch (e) {
      setError((e as Error).message || "Upload failed — please try again.");
    } finally {
      setPct(null);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="doc-upload">
      <input type="hidden" name="fileUrl" value={doc?.url ?? ""} />
      <input type="hidden" name="fileName" value={doc?.fileName ?? ""} />
      <input type="hidden" name="fileSize" value={doc?.fileSize ?? ""} />
      <input
        ref={input}
        type="file"
        hidden
        accept=".pdf,.docx,.doc,.pptx,.xlsx"
        onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])}
      />
      {doc ? (
        <p className="doc-upload__current">
          <a href={doc.url} target="_blank" rel="noopener noreferrer">
            {doc.fileName}
          </a>{" "}
          <span className="hint">({docLabel(doc.fileName, doc.fileSize)})</span>
        </p>
      ) : (
        <p className="hint" style={{ margin: "0 0 8px" }}>
          No file yet: the website shows this document as &ldquo;coming soon&rdquo;.
        </p>
      )}
      <div className="inline-actions">
        <button type="button" className="btn btn--ghost btn--sm" disabled={pct !== null} onClick={() => input.current?.click()}>
          {pct !== null ? `Uploading… ${pct}%` : doc ? "Replace file" : "Upload file"}
        </button>
        {doc && pct === null && (
          <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={() => setDoc(null)}>
            Remove file
          </button>
        )}
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
