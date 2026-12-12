"use client";

import HumanCheck from "./HumanCheck";
import { startTransition, useActionState, useMemo, useState, useSyncExternalStore } from "react";
import { requestCall } from "@/actions/calls";
import { IDLE } from "@/lib/form";
import { CALL_INTERESTS, CALL_MODES, type CallModeKey } from "@/lib/academy";
import {
  COMMON_COUNTRIES,
  COUNTRY_CODES,
  NAIROBI,
  countryName,
  feeFor,
  formatDay,
  formatSlot,
  formatTime,
  guessCountry,
  isValidTimeZone,
  tzAbbr,
  tzCity,
} from "@/lib/call-slots";
import { FEE_ANSWERS, START_WHEN, type FeeAnswer, type StartWhen } from "@/lib/lead-score";
import FormMessage from "./FormMessage";

const noop = () => () => {};
const browserTz = () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return tz && isValidTimeZone(tz) ? tz : NAIROBI;
};
const browserLang = () => navigator.language || "";

function allTimeZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone");
  } catch {
    return [NAIROBI, "Africa/Kampala", "Africa/Lagos", "Europe/London", "America/New_York", "America/Chicago", "America/Los_Angeles", "Asia/Dubai"];
  }
}

export default function CallBookingForm({
  defaultInterest = "",
  slots,
  feeKes,
  feeUsd,
  renderedAt,
  hours,
}: {
  defaultInterest?: string;
  /** Open slot start times (ISO, UTC). */
  slots: string[];
  feeKes: string;
  feeUsd: string;
  /** Server time the page was rendered (ms), to time how long the form took. */
  renderedAt: number;
  /** Readable call hours in Nairobi time. */
  hours: string[];
}) {
  const [state, action, pending] = useActionState(requestCall, IDLE);
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};

  // Visitor's zone / language: Nairobi on the server, the real one in the browser.
  // Times and country names depend on the browser (zone + ICU), so the form is
  // drawn in the browser only; the server sends a light placeholder.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const detectedTz = useSyncExternalStore(noop, browserTz, () => NAIROBI);
  const lang = useSyncExternalStore(noop, browserLang, () => "");
  const [tzChoice, setTzChoice] = useState<string | null>(null);
  const [countryChoice, setCountryChoice] = useState<string | null>(null);
  const [showTz, setShowTz] = useState(false);
  const tz = tzChoice ?? detectedTz;
  const country = countryChoice ?? guessCountry(detectedTz, lang);

  const [mode, setMode] = useState<CallModeKey>("ZOOM");
  const [slot, setSlot] = useState("");
  const [dayChoice, setDayChoice] = useState<string | null>(null);
  const [fee, setFee] = useState<FeeAnswer | "">("");
  const [start, setStart] = useState<StartWhen | "">("");

  // Group open slots by day *in the visitor's zone*.
  const days = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const iso of slots) {
      const key = formatDay(new Date(iso), tz);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(iso);
    }
    return [...map.entries()];
  }, [slots, tz]);
  const slotDay = slot ? formatDay(new Date(slot), tz) : null;
  const activeDay = days.find(([k]) => k === (dayChoice ?? slotDay))?.[0] ?? days[0]?.[0] ?? null;
  const daySlots = days.find(([k]) => k === activeDay)?.[1] ?? [];

  const zones = useMemo(() => (showTz ? allTimeZones() : []), [showTz]);
  const countries = useMemo(() => {
    const named = COUNTRY_CODES.map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name));
    return { common: COMMON_COUNTRIES.map((c) => ({ code: c, name: countryName(c) })), all: named };
  }, []);
  const price = feeFor(country, feeKes, feeUsd);
  const now = new Date(renderedAt);
  const sameZone = formatSlot(now, tz) === formatSlot(now, NAIROBI);

  if (!ready) {
    return (
      <div className="form-card call-form call-loading" aria-busy="true">
        <p>Loading available times…</p>
      </div>
    );
  }

  if (state.status === "ok") {
    return (
      <div className="form-card call-done" role="status">
        <div className="call-done__icon" aria-hidden>
          📧
        </div>
        <h2>Check your email</h2>
        <p>{state.message}</p>
        <p className="call-done__small">
          Can&apos;t find it? Look in your spam or promotions folder. The link works for 48 hours.
        </p>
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
      <input type="hidden" name="t" value={renderedAt} />
      <input type="hidden" name="timeZone" value={tz} />
      <input type="hidden" name="slotAt" value={slot} />

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">1</span> Where are you?
        </legend>
        <div className="field">
          <label htmlFor="cb-country">Country</label>
          <select id="cb-country" name="country" required value={country} onChange={(e) => setCountryChoice(e.target.value)}>
            <option value="" disabled>
              Choose your country…
            </option>
            <optgroup label="Common">
              {countries.common.map((c) => (
                <option key={`c-${c.code}`} value={c.code}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="All countries">
              {countries.all.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          </select>
          {fe.country && <p className="field-error">{fe.country}</p>}
        </div>
        <p className="call-tz">
          🕒 Times below are in <strong>{tzCity(tz)}</strong> time
          {tzAbbr(now, tz) ? ` (${tzAbbr(now, tz)})` : ""}.{" "}
          <button type="button" className="btn-link" onClick={() => setShowTz((v) => !v)}>
            {showTz ? "Done" : "Change time zone"}
          </button>
        </p>
        {showTz && (
          <div className="field">
            <label htmlFor="cb-tz">Your time zone</label>
            <select id="cb-tz" value={tz} onChange={(e) => setTzChoice(e.target.value)}>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
        )}
        {fe.timeZone && <p className="field-error">{fe.timeZone}</p>}
      </fieldset>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">2</span> Pick a time
        </legend>
        {days.length === 0 ? (
          <p className="form-note">
            All our call times for the next three weeks are booked. Please message us on WhatsApp and we&apos;ll
            find a time.
          </p>
        ) : (
          <>
            <div className="slot-days" aria-label="Day">
              {days.map(([key]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === activeDay}
                  className={`slot-day${key === activeDay ? " is-on" : ""}`}
                  onClick={() => setDayChoice(key)}
                >
                  {key}
                </button>
              ))}
            </div>
            <div className="slot-grid" role="radiogroup" aria-label="Time">
              {daySlots.map((iso) => (
                <label key={iso} className={`slot${slot === iso ? " is-on" : ""}`}>
                  <input type="radio" name="slotPick" value={iso} checked={slot === iso} onChange={() => setSlot(iso)} />
                  {formatTime(new Date(iso), tz)}
                </label>
              ))}
            </div>
            {slot ? (
              <p className="slot-summary" aria-live="polite">
                ✅ <strong>{formatSlot(new Date(slot), tz)}</strong>
                {sameZone ? " (Nairobi time)" : <> your time = <strong>{formatSlot(new Date(slot), NAIROBI)}</strong> in Nairobi (EAT)</>}
              </p>
            ) : (
              <p className="form-note">Calls take about 30 minutes. Our hours, Nairobi time: {hours.join(" · ")}.</p>
            )}
          </>
        )}
        {fe.slotAt && <p className="field-error">{fe.slotAt}</p>}
      </fieldset>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">3</span> How should we call you?
        </legend>
        <div className="call-modes" role="radiogroup">
          {(Object.keys(CALL_MODES) as CallModeKey[]).map((k) => (
            <label key={k} className={`call-mode${mode === k ? " is-on" : ""}`}>
              <input type="radio" name="mode" value={k} checked={mode === k} onChange={() => setMode(k)} />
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
          <span className="call-step__n">4</span> About you
        </legend>
        <div className="field">
          <label htmlFor="cb-interest">What would you like to talk about?</label>
          <select id="cb-interest" name="interest" required defaultValue={defaultInterest}>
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
            <input id="cb-name" name="name" required autoComplete="name" />
            {fe.name && <p className="field-error">{fe.name}</p>}
          </div>
          <div className="field">
            <label htmlFor="cb-phone">Phone / WhatsApp</label>
            <input id="cb-phone" name="phone" type="tel" required autoComplete="tel" placeholder="0712 345 678 or +1…" />
            {fe.phone && <p className="field-error">{fe.phone}</p>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="cb-email">Email</label>
          <input id="cb-email" name="email" type="email" required autoComplete="email" />
          <p className="form-note">We&apos;ll email you a link to confirm the call.</p>
          {fe.email && <p className="field-error">{fe.email}</p>}
        </div>
        <div className="grid grid--2 call-row">
          <div className="field">
            <label htmlFor="cb-learner">
              Child&apos;s name <span className="optional">(optional)</span>
            </label>
            <input id="cb-learner" name="learnerName" />
          </div>
          <div className="field">
            <label htmlFor="cb-age">
              Child&apos;s age <span className="optional">(optional)</span>
            </label>
            <input id="cb-age" name="learnerAge" inputMode="numeric" placeholder="e.g. 10" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="cb-notes">
            Anything we should know? <span className="optional">(optional)</span>
          </label>
          <textarea id="cb-notes" name="notes" rows={3} placeholder="Experience so far, questions, goals…" />
          {fe.notes && <p className="field-error">{fe.notes}</p>}
        </div>
      </fieldset>

      <fieldset className="call-step">
        <legend>
          <span className="call-step__n">5</span> Two quick questions
        </legend>
        <div className="field">
          <p className="call-q">
            {price ? (
              <>
                Our classes are <strong>{price.label}</strong> per child per cohort. Does that work for you?
              </>
            ) : (
              <>Choose your country above to see the class fee. Does it work for you?</>
            )}
          </p>
          <div className="call-choices" role="radiogroup">
            {(Object.keys(FEE_ANSWERS) as FeeAnswer[]).map((k) => (
              <label key={k} className={`call-choice${fee === k ? " is-on" : ""}`}>
                <input type="radio" name="feeAnswer" value={k} checked={fee === k} onChange={() => setFee(k)} />
                {FEE_ANSWERS[k]}
              </label>
            ))}
          </div>
          {fee === "no" && (
            <p className="form-note call-soft">
              Thanks for being honest. You can still book, and we&apos;re happy to point you to free resources and
              community events too.
            </p>
          )}
          {fe.feeAnswer && <p className="field-error">{fe.feeAnswer}</p>}
        </div>
        <div className="field">
          <p className="call-q">When would you like your child to start?</p>
          <div className="call-choices" role="radiogroup">
            {(Object.keys(START_WHEN) as StartWhen[]).map((k) => (
              <label key={k} className={`call-choice${start === k ? " is-on" : ""}`}>
                <input type="radio" name="startWhen" value={k} checked={start === k} onChange={() => setStart(k)} />
                {START_WHEN[k]}
              </label>
            ))}
          </div>
          {fe.startWhen && <p className="field-error">{fe.startWhen}</p>}
        </div>
      </fieldset>

      <HumanCheck resetOn={state} />
      <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={pending || days.length === 0}>
        {pending ? "Sending…" : "Book my free call"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
