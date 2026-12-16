"use client";

import { startTransition, useActionState } from "react";
import HumanCheck from "./HumanCheck";
import FormMessage from "./FormMessage";
import FormTimer from "./FormTimer";
import { submitWrcSchool } from "@/actions/submissions";
import { IDLE } from "@/lib/form";

const CATEGORIES = ["Eco Balloon Combat", "Robo Missions", "Soccer Bots", "Sumo Bots", "Eco Challenge"];

/**
 * WRC 2027 online school registration. Submitted by hand (not as a form
 * action) so a long form keeps its answers if something needs fixing.
 */
export default function WrcSchoolForm() {
  const [state, action, pending] = useActionState(submitWrcSchool, IDLE);
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};

  if (state.status === "ok") {
    return (
      <div className="form-card">
        <h2 style={{ fontSize: "1.3rem" }}>You&apos;re registered 🎉</h2>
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
      <h2 style={{ fontSize: "1.3rem" }}>Register your school</h2>

      <FormTimer />
      <div className="hp-field" aria-hidden>
        <label>
          Leave this empty
          <input type="text" name="hp_token" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="wrc-form__group">
        <legend>Your school</legend>
        <div className="field">
          <label htmlFor="w-school">School name</label>
          <input id="w-school" name="organisation" required autoComplete="organization" />
          {fe.organisation && <p className="field-error">{fe.organisation}</p>}
        </div>
        <div className="field">
          <label htmlFor="w-location">Town / county</label>
          <input id="w-location" name="location" placeholder="e.g. Westlands, Nairobi" />
        </div>
        <div className="wrc-form__row">
          <div className="field">
            <label htmlFor="w-curriculum">Curriculum</label>
            <select id="w-curriculum" name="curriculum" defaultValue="CBC">
              <option value="CBC">CBC</option>
              <option value="International">International (IGCSE, IB, American…)</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="w-level">Level</label>
            <select id="w-level" name="level" defaultValue="Junior school">
              <option>Primary</option>
              <option>Junior school</option>
              <option>Senior school</option>
              <option>Mixed</option>
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="wrc-form__group">
        <legend>Teams</legend>
        <div className="wrc-form__row">
          <div className="field">
            <label htmlFor="w-teams">Number of teams</label>
            <input id="w-teams" name="teams" type="number" min={1} max={50} defaultValue={1} required />
            {fe.teams && <p className="field-error">{fe.teams}</p>}
          </div>
          <div className="field">
            <label htmlFor="w-learners">Number of learners</label>
            <input id="w-learners" name="learners" type="number" min={1} max={2000} required />
            {fe.learners && <p className="field-error">{fe.learners}</p>}
          </div>
        </div>
        <div className="field field-checks">
          <span className="field-checks__label">Categories you&apos;re interested in</span>
          {CATEGORIES.map((c) => (
            <label key={c}>
              <input type="checkbox" name="categories" value={c} /> {c}
            </label>
          ))}
          <p className="hint">Not sure yet? Leave these empty and we&apos;ll help you choose.</p>
        </div>
      </fieldset>

      <fieldset className="wrc-form__group">
        <legend>Contact person</legend>
        <div className="wrc-form__row">
          <div className="field">
            <label htmlFor="w-name">Full name</label>
            <input id="w-name" name="name" required autoComplete="name" />
            {fe.name && <p className="field-error">{fe.name}</p>}
          </div>
          <div className="field">
            <label htmlFor="w-role">Role</label>
            <input id="w-role" name="role" placeholder="e.g. STEM teacher, head teacher" />
          </div>
        </div>
        <div className="wrc-form__row">
          <div className="field">
            <label htmlFor="w-email">Email</label>
            <input id="w-email" name="email" type="email" required autoComplete="email" />
            {fe.email && <p className="field-error">{fe.email}</p>}
          </div>
          <div className="field">
            <label htmlFor="w-phone">Phone / WhatsApp</label>
            <input id="w-phone" name="phone" type="tel" required autoComplete="tel" placeholder="e.g. 0712 345 678" />
            {fe.phone && <p className="field-error">{fe.phone}</p>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="w-message">Anything else? (optional)</label>
          <textarea id="w-message" name="message" rows={3} placeholder="Questions, special needs, transport…" />
        </div>
      </fieldset>

      <HumanCheck resetOn={state} />
      <button className="btn btn--primary btn--block" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Register my school"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
