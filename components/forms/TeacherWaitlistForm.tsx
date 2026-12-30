"use client";

import { startTransition, useActionState } from "react";
import HumanCheck from "./HumanCheck";
import FormMessage from "./FormMessage";
import FormTimer from "./FormTimer";
import { joinTeacherWaitlist } from "@/actions/waitlist";
import { IDLE } from "@/lib/form";

/**
 * Teachers' waitlist for WRC 2027. Submitted by hand (not as a form action)
 * so the form keeps what was typed if a field needs fixing.
 */
export default function TeacherWaitlistForm() {
  const [state, action, pending] = useActionState(joinTeacherWaitlist, IDLE);
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};

  if (state.status === "ok") {
    return (
      <div className="form-card">
        <h2 style={{ fontSize: "1.3rem" }}>You&apos;re on the list ✅</h2>
        <FormMessage state={state} />
      </div>
    );
  }

  return (
    <form
      className="form-card"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <h2 style={{ fontSize: "1.3rem" }}>Join the teachers&apos; waitlist</h2>
      <FormTimer />
      <div className="hp-field" aria-hidden>
        <label>
          Leave this empty
          <input type="text" name="hp_token" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="field">
        <label htmlFor="t-name">Your full name</label>
        <input id="t-name" name="name" required autoComplete="name" />
        {fe.name && <p className="field-error">{fe.name}</p>}
      </div>
      <div className="field">
        <label htmlFor="t-school">School name</label>
        <input id="t-school" name="school" required autoComplete="organization" placeholder="The full name of your school" />
        {fe.school && <p className="field-error">{fe.school}</p>}
      </div>
      <div className="wrc-form__row">
        <div className="field">
          <label htmlFor="t-location">Town / county</label>
          <input id="t-location" name="location" placeholder="e.g. Kasarani, Nairobi" />
        </div>
        <div className="field">
          <label htmlFor="t-role">Your role (optional)</label>
          <input id="t-role" name="role" placeholder="e.g. Science teacher" />
        </div>
      </div>
      <div className="wrc-form__row">
        <div className="field">
          <label htmlFor="t-phone">Phone / WhatsApp</label>
          <input id="t-phone" name="phone" type="tel" required autoComplete="tel" placeholder="e.g. 0712 345 678" />
          {fe.phone && <p className="field-error">{fe.phone}</p>}
        </div>
        <div className="field">
          <label htmlFor="t-email">Email</label>
          <input id="t-email" name="email" type="email" required autoComplete="email" />
          {fe.email && <p className="field-error">{fe.email}</p>}
        </div>
      </div>
      <div className="field">
        <label htmlFor="t-learners">About how many learners might you bring? (optional)</label>
        <input id="t-learners" name="learners" inputMode="numeric" pattern="[0-9]*" placeholder="e.g. 20" />
        {fe.learners && <p className="field-error">{fe.learners}</p>}
      </div>
      <div className="field">
        <label htmlFor="t-msg">Anything we should know? (optional)</label>
        <textarea id="t-msg" name="message" rows={3} />
        {fe.message && <p className="field-error">{fe.message}</p>}
      </div>

      <HumanCheck resetOn={state} />
      <button className="btn btn--primary btn--block" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Join the waitlist"}
      </button>
      <FormMessage state={state} />
      <p className="hint" style={{ marginTop: 10 }}>
        We use your details only to check and confirm your place at WRC 2027. We&apos;ll call the number you give us.
      </p>
    </form>
  );
}
