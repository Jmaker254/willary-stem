"use client";

import HumanCheck from "./HumanCheck";
import { startTransition, useActionState } from "react";
import { requestProject } from "@/actions/projects";
import { IDLE } from "@/lib/form";
import { PROJECT_BUDGETS, PROJECT_KINDS, PROJECT_TIMELINES } from "@/lib/iot";
import FormMessage from "./FormMessage";
import FormTimer from "@/components/forms/FormTimer";

export default function ProjectEnquiryForm({ defaultKind = "" }: { defaultKind?: string }) {
  const [state, action, pending] = useActionState(requestProject, IDLE);
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};

  if (state.status === "ok") {
    return (
      <div className="form-card call-done" role="status">
        <div className="call-done__icon" aria-hidden>
          🛠️
        </div>
        <h2>Enquiry received</h2>
        <p>{state.message}</p>
      </div>
    );
  }

  return (
    <form
      className="form-card call-form"
      // Submitted by hand so React doesn't reset the fields on a validation error.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <FormTimer />
      <div className="hp-field" aria-hidden>
        <label>
          Leave this empty
          <input type="text" name="hp_token" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">1</span> Your project
        </legend>
        <div className="field">
          <label htmlFor="pq-kind">What do you need built?</label>
          <select id="pq-kind" name="kind" required defaultValue={defaultKind}>
            <option value="" disabled>
              Choose one…
            </option>
            {PROJECT_KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          {fe.kind && <p className="field-error">{fe.kind}</p>}
        </div>
        <div className="field">
          <label htmlFor="pq-msg">Describe it</label>
          <textarea
            id="pq-msg"
            name="message"
            rows={5}
            required
            placeholder="What should it measure or do? Where will it run (farm, school, building…)? How many units? Power / internet available?"
          />
          {fe.message && <p className="field-error">{fe.message}</p>}
        </div>
        <div className="grid grid--2 call-row">
          <div className="field">
            <label htmlFor="pq-budget">
              Budget <span className="optional">(optional)</span>
            </label>
            <select id="pq-budget" name="budget" defaultValue="">
              <option value="">Prefer not to say</option>
              {PROJECT_BUDGETS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pq-time">
              Timeline <span className="optional">(optional)</span>
            </label>
            <select id="pq-time" name="timeline" defaultValue="">
              <option value="">Not sure</option>
              {PROJECT_TIMELINES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">2</span> About you
        </legend>
        <div className="grid grid--2 call-row">
          <div className="field">
            <label htmlFor="pq-name">Your name</label>
            <input id="pq-name" name="name" required autoComplete="name" />
            {fe.name && <p className="field-error">{fe.name}</p>}
          </div>
          <div className="field">
            <label htmlFor="pq-org">
              Organisation <span className="optional">(optional)</span>
            </label>
            <input id="pq-org" name="organisation" autoComplete="organization" placeholder="School, farm, company…" />
          </div>
        </div>
        <div className="grid grid--2 call-row">
          <div className="field">
            <label htmlFor="pq-email">Email</label>
            <input id="pq-email" name="email" type="email" required autoComplete="email" />
            {fe.email && <p className="field-error">{fe.email}</p>}
          </div>
          <div className="field">
            <label htmlFor="pq-phone">
              Phone / WhatsApp <span className="optional">(optional)</span>
            </label>
            <input id="pq-phone" name="phone" type="tel" autoComplete="tel" placeholder="0712 345 678" />
            {fe.phone && <p className="field-error">{fe.phone}</p>}
          </div>
        </div>
      </fieldset>

      <HumanCheck resetOn={state} />
      <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={pending}>
        {pending ? "Sending…" : "Send my enquiry"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
