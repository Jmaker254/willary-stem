"use client";

import { useActionState } from "react";
import Link from "next/link";
import { IDLE, type FormState } from "@/lib/form";
import SubmitButton from "@/components/forms/SubmitButton";
import FormMessage from "@/components/forms/FormMessage";
import { MediaPicker, MediaListPicker } from "@/components/admin/MediaPicker";
import DocumentUpload from "@/components/admin/DocumentUpload";

export type Field =
  | { name: string; label: string; type: "text" | "url" | "number"; hint?: string; required?: boolean }
  | { name: string; label: string; type: "textarea"; hint?: string; required?: boolean; rows?: number }
  | {
      name: string;
      label: string;
      type: "select";
      options: Array<string | { value: string; label: string }>;
      hint?: string;
    }
  | { name: string; label: string; type: "checkbox"; hint?: string }
  | {
      name: string;
      label: string;
      type: "checks";
      options: ReadonlyArray<{ value: string; label: string }>;
      hint?: string;
    }
  | { name: string; label: string; type: "list"; hint?: string }
  | { name: string; label: string; type: "media" | "media-list"; hint?: string }
  /** Uploads one document; writes fileUrl / fileName / fileSize. */
  | { name: "fileUrl"; label: string; type: "document"; hint?: string };

type Values = Record<string, unknown>;

export default function ContentForm({
  action,
  fields,
  values = {},
  backHref,
  title,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  fields: Field[];
  values?: Values;
  backHref: string;
  title: string;
}) {
  const [state, formAction] = useActionState(action, IDLE);
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};
  const v = (name: string) => values[name];
  const asStr = (name: string) => {
    const val = v(name);
    if (Array.isArray(val)) return (val as string[]).join("\n");
    return val === undefined || val === null ? "" : String(val);
  };

  return (
    <form action={formAction} className="admin-form panel">
      <h2>{title}</h2>
      {fields.map((f) => {
        const err = fe[f.name];

        if (f.type === "checkbox") {
          return (
            <div className="field" key={f.name}>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="checkbox"
                  name={f.name}
                  defaultChecked={Boolean(v(f.name))}
                  style={{ width: "auto" }}
                />
                {f.label}
              </label>
              {f.hint && <p className="hint">{f.hint}</p>}
            </div>
          );
        }

        if (f.type === "document") {
          const url = asStr("fileUrl");
          return (
            <div className="field" key={f.name}>
              <label>{f.label}</label>
              <DocumentUpload
                initial={url ? { url, fileName: asStr("fileName") || url.split("/").pop()!, fileSize: Number(v("fileSize")) || 0 } : null}
              />
              {f.hint && <p className="hint">{f.hint}</p>}
              {err && <p className="field-error">{err}</p>}
            </div>
          );
        }

        if (f.type === "checks") {
          const on = new Set(Array.isArray(v(f.name)) ? (v(f.name) as string[]) : []);
          return (
            <fieldset className="field field-checks" key={f.name}>
              <legend>{f.label}</legend>
              {f.options.map((o) => (
                <label key={o.value}>
                  <input type="checkbox" name={f.name} value={o.value} defaultChecked={on.has(o.value)} />
                  {o.label}
                </label>
              ))}
              {f.hint && <p className="hint">{f.hint}</p>}
              {err && <p className="field-error">{err}</p>}
            </fieldset>
          );
        }

        if (f.type === "media" || f.type === "media-list") {
          return (
            <div className="field" key={f.name}>
              <label>{f.label}</label>
              {f.type === "media" ? (
                <MediaPicker name={f.name} defaultValue={asStr(f.name)} />
              ) : (
                <MediaListPicker name={f.name} defaultValue={asStr(f.name)} />
              )}
              {f.hint && <p className="hint">{f.hint}</p>}
              {err && <p className="field-error">{err}</p>}
            </div>
          );
        }

        return (
          <div className="field" key={f.name}>
            <label htmlFor={`f-${f.name}`}>{f.label}</label>
            {f.type === "textarea" || f.type === "list" ? (
              <textarea
                id={`f-${f.name}`}
                name={f.name}
                rows={f.type === "list" ? 3 : (f.type === "textarea" && f.rows) || 6}
                defaultValue={asStr(f.name)}
              />
            ) : f.type === "select" ? (
              (() => {
                const opts = f.options.map((o) =>
                  typeof o === "string" ? { value: o, label: o } : o,
                );
                return (
                  <select
                    id={`f-${f.name}`}
                    name={f.name}
                    defaultValue={(v(f.name) as string) ?? opts[0]?.value ?? ""}
                  >
                    {opts.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                );
              })()
            ) : (
              <input
                id={`f-${f.name}`}
                name={f.name}
                type={f.type === "number" ? "number" : "text"}
                defaultValue={asStr(f.name)}
              />
            )}
            {f.hint && <p className="hint">{f.hint}</p>}
            {err && <p className="field-error">{err}</p>}
          </div>
        );
      })}

      <div className="inline-actions" style={{ marginTop: 8 }}>
        <SubmitButton className="btn btn--primary">Save</SubmitButton>
        <Link className="btn btn--ghost" href={backHref}>
          Cancel
        </Link>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
