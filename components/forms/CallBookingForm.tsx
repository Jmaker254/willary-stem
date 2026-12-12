"use client";

import HumanCheck from "./HumanCheck";
import { startTransition, useActionState, useState } from "react";
import { requestCall } from "@/actions/calls";
import { IDLE } from "@/lib/form";
import { CALL_INTERESTS, CALL_MODES, CALL_TIMES, type CallModeKey } from "@/lib/academy";
import FormMessage from "./FormMessage";

type Values = Record<string, string>;

export default function CallBookingForm({
  defaultInterest = "",
  minDate,
}: {
  defaultInterest?: string;
  /** Today in Nairobi, "YYYY-MM-DD". */
  minDate: string;
}) {
  const [state, action, pending] = useActionState(requestCall, IDLE);
  const [mode, setMode] = useState<CallModeKey>("ZOOM");
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};
  const initial: Values = { interest: defaultInterest };
  const v = (k: string) => initial[k] ?? "";

  if (state.status === "ok") {
    return (
      <div className="form-card call-done" role="status">
        <div className="call-done__icon" aria-hidden>
          ✅
        </div>
        <h2>You&apos;re booked in!</h2>
        <p>{state.message}</p>
        <p className="call-done__small">Check your email (and spam folder) for a confirmation.</p>
      </div>
    );
  }

  return (
    <form
      className="form-card call-form"
      // Submitted by hand (not via the form's action prop) so React doesn't
      // reset the fields — a validation error keeps everything that was typed.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <div className="hp-field" aria-hidden>
        <label>
          Leave this empty
          <input type="text" name="hp_token" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">1</span> How should we call you?
        </legend>
        <div className="call-modes" role="radiogroup">
          {(Object.keys(CALL_MODES) as CallModeKey[]).map((k) => (
            <label key={k} className={`call-mode${mode === k ? " is-on" : ""}`}>
              <input
                type="radio"
                name="mode"
                value={k}
                checked={mode === k}
                onChange={() => setMode(k)}
              />
              <span className="call-mode__icon" aria-hidden>
                {CALL_MODES[k].icon}
              </span>
              {CALL_MODES[k].label}
            </label>
          ))}
        </div>
        {fe.mode && <p className="field-error">{fe.mode}</p>}
      </fieldset>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">2</span> When suits you?
        </legend>
        <div className="grid grid--2 call-row">
          <div className="field">
            <label htmlFor="cb-date">Preferred day</label>
            <input id="cb-date" type="date" name="preferredDate" min={minDate} defaultValue={v("preferredDate")} />
            {fe.preferredDate && <p className="field-error">{fe.preferredDate}</p>}
          </div>
          <div className="field">
            <label htmlFor="cb-time">Preferred time (Nairobi)</label>
            <select id="cb-time" name="preferredTime" defaultValue={v("preferredTime")}>
              <option value="">Any time</option>
              {CALL_TIMES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">3</span> About you
        </legend>
        <div className="field">
          <label htmlFor="cb-interest">What would you like to talk about?</label>
          <select id="cb-interest" name="interest" required defaultValue={v("interest")}>
            <option value="" disabled>
              Choose one…
            </option>
            {CALL_INTERESTS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {fe.interest && <p className="field-error">{fe.interest}</p>}
        </div>
        <div className="grid grid--2 call-row">
          <div className="field">
            <label htmlFor="cb-name">Your name</label>
            <input id="cb-name" name="name" required autoComplete="name" defaultValue={v("name")} />
            {fe.name && <p className="field-error">{fe.name}</p>}
          </div>
          <div className="field">
            <label htmlFor="cb-phone">Phone / WhatsApp</label>
            <input
              id="cb-phone"
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="0712 345 678 or +44…"
              defaultValue={v("phone")}
            />
            {fe.phone && <p className="field-error">{fe.phone}</p>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="cb-email">Email</label>
          <input id="cb-email" name="email" type="email" required autoComplete="email" defaultValue={v("email")} />
          {fe.email && <p className="field-error">{fe.email}</p>}
        </div>
        <div className="grid grid--2 call-row">
          <div className="field">
            <label htmlFor="cb-learner">Child&apos;s name <span className="optional">(optional)</span></label>
            <input id="cb-learner" name="learnerName" defaultValue={v("learnerName")} />
          </div>
          <div className="field">
            <label htmlFor="cb-age">Child&apos;s age <span className="optional">(optional)</span></label>
            <input id="cb-age" name="learnerAge" inputMode="numeric" placeholder="e.g. 10" defaultValue={v("learnerAge")} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="cb-notes">Anything we should know? <span className="optional">(optional)</span></label>
          <textarea
            id="cb-notes"
            name="notes"
            rows={3}
            placeholder="Experience so far, questions, best days…"
            defaultValue={v("notes")}
          />
          {fe.notes && <p className="field-error">{fe.notes}</p>}
        </div>
      </fieldset>

      <HumanCheck resetOn={state} />
      <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={pending}>
        {pending ? "Sending…" : "Book my free call"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
