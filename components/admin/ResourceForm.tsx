"use client";

import { startTransition, useActionState, useState } from "react";
import { saveResource } from "@/actions/admin/resources";
import { IDLE, type FormState } from "@/lib/form";
import FormMessage from "@/components/forms/FormMessage";

type Kind = "FILE" | "LINK" | "VIDEO" | "GITHUB";
type Store = "private" | "public" | "local";

export interface ResourceFormValues {
  id: string | null;
  title: string;
  description: string;
  kind: Kind;
  url: string;
  githubRepo: string;
  order: number;
  published: boolean;
  watermark: boolean;
  fileName: string | null;
  fileSize: number | null;
  cohortIds: string[];
}

interface Uploaded {
  fileKey: string;
  fileStore: Store;
  fileName: string;
  fileType: string;
  fileSize: number;
}

const KIND_LABEL: Record<Kind, string> = {
  FILE: "File (PDF, ZIP, code…)",
  LINK: "Link",
  VIDEO: "Video link",
  GITHUB: "Private GitHub repo",
};

const ACCEPT = ".pdf,.zip,.docx,.xlsx,.pptx,.txt,.csv,.md,.ino,.py,.c,.cpp,.h,.json,.stl,.step,.stp,.hex,.bin,.png,.jpg,.jpeg,.webp,.gif";

const err = (s: FormState, k: string) => (s.status === "error" ? s.fieldErrors?.[k] : undefined);

function size(n: number | null | undefined) {
  if (!n) return "";
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export default function ResourceForm({
  initial,
  cohorts,
  store,
}: {
  initial: ResourceFormValues;
  cohorts: { id: string; title: string; status: string }[];
  store: Store;
}) {
  const [state, action, pending] = useActionState(saveResource.bind(null, initial.id), IDLE);
  const [kind, setKind] = useState<Kind>(initial.kind);
  const [uploaded, setUploaded] = useState<Uploaded | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setUploadError("");
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      setUploadError("That file is over 100 MB.");
      return;
    }
    setProgress(0);
    try {
      let result: Uploaded;
      if (store === "local") {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/admin/resources/upload", { method: "POST", body: fd });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || "Upload failed");
        result = { fileKey: j.fileKey, fileStore: "local", fileName: file.name, fileType: file.type, fileSize: file.size };
      } else {
        const { upload } = await import("@vercel/blob/client");
        const safe = file.name.replace(/[^\w.\-]+/g, "-").slice(-120);
        const blob = await upload(`resources/${safe}`, file, {
          access: store,
          handleUploadUrl: "/admin/resources/upload",
          multipart: file.size > 8 * 1024 * 1024,
          onUploadProgress: (p) => setProgress(Math.round(p.percentage)),
        });
        result = { fileKey: blob.url, fileStore: store, fileName: file.name, fileType: file.type, fileSize: file.size };
      }
      setUploaded(result);
      setProgress(100);
    } catch (ex) {
      setUploadError((ex as Error).message || "Upload failed — please try again.");
      setProgress(null);
      e.target.value = "";
    }
  }

  const uploading = progress !== null && progress < 100 && !uploaded;
  const fileName = uploaded?.fileName ?? initial.fileName;
  const isPdf = /\.pdf$/i.test(fileName ?? "");

  return (
    <form
      className="admin-form"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <div className="field">
        <label htmlFor="r-title">Title</label>
        <input id="r-title" name="title" required maxLength={140} defaultValue={initial.title} placeholder="e.g. Week 1 notes — Meet the Arduino" />
        {err(state, "title") && <p className="field-error">{err(state, "title")}</p>}
      </div>
      <div className="field">
        <label htmlFor="r-desc">Short description (optional)</label>
        <textarea id="r-desc" name="description" rows={2} maxLength={1000} defaultValue={initial.description} />
      </div>

      <fieldset className="field res-kinds">
        <legend>What is it?</legend>
        {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
          <label key={k} className={`res-kind${kind === k ? " is-on" : ""}`}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
            {KIND_LABEL[k]}
          </label>
        ))}
      </fieldset>

      {kind === "FILE" && (
        <div className="field">
          <label htmlFor="r-file">File</label>
          {fileName && (
            <p className="res-current">
              {uploaded ? "Uploaded: " : "Current file: "}
              <strong>{fileName}</strong> {size(uploaded?.fileSize ?? initial.fileSize)}
            </p>
          )}
          <input id="r-file" type="file" accept={ACCEPT} onChange={onFile} disabled={uploading} />
          {progress !== null && !uploadError && (
            <div className="res-progress" aria-live="polite">
              <span style={{ width: `${progress}%` }} />
              <em>{uploaded ? "Upload complete — now press Save." : `Uploading… ${progress}%`}</em>
            </div>
          )}
          {(uploadError || err(state, "file")) && <p className="field-error">{uploadError || err(state, "file")}</p>}
          <p className="form-note">
            PDF, ZIP, Word/Excel/PowerPoint, images, text or code files, up to 100 MB.{" "}
            {store === "private"
              ? "Stored privately."
              : store === "public"
                ? "Stored under a secret name (connect a private Blob store for full protection)."
                : "Stored on this computer (development)."}
          </p>
          {uploaded && (
            <>
              <input type="hidden" name="fileKey" value={uploaded.fileKey} />
              <input type="hidden" name="fileStore" value={uploaded.fileStore} />
              <input type="hidden" name="fileName" value={uploaded.fileName} />
              <input type="hidden" name="fileType" value={uploaded.fileType} />
              <input type="hidden" name="fileSize" value={uploaded.fileSize} />
            </>
          )}
          {(isPdf || !fileName) && (
            <label className="checkbox">
              <input type="checkbox" name="watermark" defaultChecked={initial.watermark} /> Stamp each learner&apos;s name and email on every page (PDFs)
            </label>
          )}
        </div>
      )}

      {(kind === "LINK" || kind === "VIDEO") && (
        <div className="field">
          <label htmlFor="r-url">{kind === "VIDEO" ? "Video link (YouTube unlisted, Vimeo, Google Drive…)" : "Link"}</label>
          <input id="r-url" name="url" type="url" required defaultValue={initial.url} placeholder="https://" />
          {err(state, "url") && <p className="field-error">{err(state, "url")}</p>}
          <p className="form-note">Learners only see this link after logging in, but anyone they share it with could open it — use private/unlisted links.</p>
        </div>
      )}

      {kind === "GITHUB" && (
        <div className="field">
          <label htmlFor="r-gh">Private repository</label>
          <input id="r-gh" name="githubRepo" required defaultValue={initial.githubRepo} placeholder="willarystem/robotics-cohort-2 or https://github.com/…" />
          {err(state, "githubRepo") && <p className="field-error">{err(state, "githubRepo")}</p>}
          <p className="form-note">Learners enter their GitHub username and get read-only access. Keep the repository private on GitHub.</p>
        </div>
      )}

      <fieldset className="field">
        <legend>Which classes get it?</legend>
        {cohorts.length === 0 ? (
          <p className="form-note">No classes yet — add one under Content → Class cohorts.</p>
        ) : (
          <div className="res-cohorts">
            {cohorts.map((c) => (
              <label key={c.id} className="checkbox">
                <input type="checkbox" name="cohorts" value={c.id} defaultChecked={initial.cohortIds.includes(c.id)} /> {c.title}
                <span className="muted"> · {c.status.toLowerCase()}</span>
              </label>
            ))}
          </div>
        )}
        <p className="form-note">Only learners with a confirmed booking in a ticked class can open it.</p>
      </fieldset>

      <div className="grid grid--2">
        <div className="field">
          <label htmlFor="r-order">Order</label>
          <input id="r-order" name="order" type="number" defaultValue={initial.order} />
          <p className="form-note">Lower numbers show first (e.g. week number).</p>
        </div>
        <div className="field">
          <span className="label">Visibility</span>
          <label className="checkbox">
            <input type="checkbox" name="published" defaultChecked={initial.published} /> Visible to learners
          </label>
        </div>
      </div>

      <button className="btn btn--primary" disabled={pending || uploading}>
        {pending ? "Saving…" : uploading ? "Wait for the upload…" : "Save"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
