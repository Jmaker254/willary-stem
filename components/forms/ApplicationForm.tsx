"use client";

import { startTransition, useActionState, useState } from "react";
import HumanCheck from "./HumanCheck";
import FormMessage from "./FormMessage";
import FormTimer from "./FormTimer";
import { applyForOpening } from "@/actions/applications";
import { IDLE } from "@/lib/form";
import { STAGES, FILE_ACCEPT, FILE_MAX_BYTES } from "@/lib/join";

/**
 * Application for one opening. Submitted by hand (not as a form action) so a
 * long form keeps everything typed if something needs fixing.
 */
export default function ApplicationForm({
  openingId,
  title,
  certification,
  certNote,
  askCv,
}: {
  openingId: string;
  title: string;
  certification: "NONE" | "OPTIONAL" | "REQUIRED";
  certNote: string | null;
  askCv: boolean;
}) {
  const [state, action, pending] = useActionState(applyForOpening, IDLE);
  const [fileError, setFileError] = useState<Record<string, string>>({});
  const fe = { ...(state.status === "error" ? state.fieldErrors ?? {} : {}), ...fileError };

  if (state.status === "ok") {
    return (
      <div className="form-card">
        <h2 style={{ fontSize: "1.3rem" }}>Application sent ✅</h2>
        <FormMessage state={state} />
      </div>
    );
  }

  const checkFile = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setFileError((prev) => {
      const next = { ...prev };
      delete next[key];
      if (f && f.size > FILE_MAX_BYTES) next[key] = "That file is over 3 MB. Please choose a smaller copy.";
      return next;
    });
  };

  return (
    <form
      className="form-card"
      encType="multipart/form-data"
      onSubmit={(e) => {
        e.preventDefault();
        if (Object.keys(fileError).length) return;
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <h2 style={{ fontSize: "1.3rem" }}>Apply: {title}</h2>
      <input type="hidden" name="openingId" value={openingId} />
      <FormTimer />
      <div className="hp-field" aria-hidden>
        <label>
          Leave this empty
          <input type="text" name="hp_token" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="wrc-form__group">
        <legend>About you</legend>
        <div className="field">
          <label htmlFor="a-name">Full name</label>
          <input id="a-name" name="name" required autoComplete="name" />
          {fe.name && <p className="field-error">{fe.name}</p>}
        </div>
        <div className="wrc-form__row">
          <div className="field">
            <label htmlFor="a-email">Email</label>
            <input id="a-email" name="email" type="email" required autoComplete="email" />
            {fe.email && <p className="field-error">{fe.email}</p>}
          </div>
          <div className="field">
            <label htmlFor="a-phone">Phone / WhatsApp</label>
            <input id="a-phone" name="phone" type="tel" required autoComplete="tel" placeholder="e.g. 0712 345 678" />
            {fe.phone && <p className="field-error">{fe.phone}</p>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="a-stage">Where are you now?</label>
          <select id="a-stage" name="stage" defaultValue="" required>
            <option value="" disabled>Choose one</option>
            {STAGES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          {fe.stage && <p className="field-error">{fe.stage}</p>}
        </div>
        <div className="wrc-form__row">
          <div className="field">
            <label htmlFor="a-inst">School, university or employer</label>
            <input id="a-inst" name="institution" placeholder="e.g. University of Nairobi" />
          </div>
          <div className="field">
            <label htmlFor="a-field">Course or profession</label>
            <input id="a-field" name="field" placeholder="e.g. BCom, Accounting" />
          </div>
        </div>
      </fieldset>

      <fieldset className="wrc-form__group">
        <legend>What you can offer</legend>
        <div className="field">
          <label htmlFor="a-skills">Your skills and experience</label>
          <textarea
            id="a-skills"
            name="skills"
            rows={4}
            required
            placeholder="What can you do, and where have you done it before?"
          />
          {fe.skills && <p className="field-error">{fe.skills}</p>}
        </div>
        <div className="field">
          <label htmlFor="a-msg">Why this role? (optional)</label>
          <textarea id="a-msg" name="message" rows={3} />
          {fe.message && <p className="field-error">{fe.message}</p>}
        </div>
        <div className="wrc-form__row">
          <div className="field">
            <label htmlFor="a-avail">When are you available?</label>
            <input id="a-avail" name="availability" placeholder="e.g. Weekdays, from January" />
          </div>
          <div className="field">
            <label htmlFor="a-link">LinkedIn or portfolio (optional)</label>
            <input id="a-link" name="link" type="url" placeholder="https://" />
            {fe.link && <p className="field-error">{fe.link}</p>}
          </div>
        </div>
      </fieldset>

      {(certification !== "NONE" || askCv) && (
        <fieldset className="wrc-form__group">
          <legend>Documents</legend>
          {certification !== "NONE" && (
            <div className="field">
              <label htmlFor="a-cert">
                Certificate {certification === "REQUIRED" ? "(required)" : "(optional)"}
                {certNote ? `: ${certNote}` : ""}
              </label>
              <input
                id="a-cert"
                name="certificate"
                type="file"
                accept={FILE_ACCEPT}
                required={certification === "REQUIRED"}
                onChange={checkFile("certificate")}
              />
              {fe.certificate && <p className="field-error">{fe.certificate}</p>}
            </div>
          )}
          {askCv && (
            <div className="field">
              <label htmlFor="a-cv">CV (optional)</label>
              <input id="a-cv" name="cv" type="file" accept={FILE_ACCEPT} onChange={checkFile("cv")} />
              {fe.cv && <p className="field-error">{fe.cv}</p>}
            </div>
          )}
          <p className="hint">PDF, Word or a clear photo (JPG/PNG), up to 3 MB each.</p>
        </fieldset>
      )}

      <HumanCheck resetOn={state} />
      <button className="btn btn--primary btn--block" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send my application"}
      </button>
      <FormMessage state={state} />
      <p className="hint" style={{ marginTop: 10 }}>
        We only use your details to review this application and contact you about it.
      </p>
    </form>
  );
}
