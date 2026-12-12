"use client";

import HumanCheck from "./HumanCheck";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  signUp,
  signIn,
  requestPasswordReset,
  resetPassword,
  acceptTutorInvite,
  updateTutorProfile,
} from "@/actions/members";
import { IDLE, type FormState } from "@/lib/form";
import SubmitButton from "./SubmitButton";
import FormMessage from "./FormMessage";

function errs(state: FormState): Record<string, string> {
  return state.status === "error" ? state.fieldErrors ?? {} : {};
}

function Field({
  id,
  label,
  error,
  hint,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} {...input} aria-invalid={error ? true : undefined} />
      {hint && !error && <p className="form-note">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

/**
 * React resets uncontrolled forms after every action, which would wipe what
 * the person typed when the server says "fix this". Remember the last
 * submission (minus passwords) and feed it back as default values.
 */
function useKeepValues() {
  const [vals, setVals] = useState<Record<string, string>>({});
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const next: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => {
      if (k !== "password" && typeof v === "string") next[k] = v;
    });
    setVals(next);
  };
  return { vals, onSubmit };
}

const nextQS = (next?: string) => (next ? `?next=${encodeURIComponent(next)}` : "");

export function SignUpForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signUp, IDLE);
  const keep = useKeepValues();
  const fe = errs(state);
  return (
    <form action={action} onSubmit={keep.onSubmit} className="form-card account-card">
      <h1>Create your account</h1>
      <p className="form-note">Enrol in classes, track your progress and pick up where you left off.</p>
      {next && <input type="hidden" name="next" value={next} />}
      <div className="hp-field" aria-hidden>
        <label>
          Leave this empty
          <input type="text" name="hp_token" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Field id="su-name" name="name" defaultValue={keep.vals.name} label="Full name" required autoComplete="name" error={fe.name} />
      <Field id="su-email" name="email" defaultValue={keep.vals.email} type="email" label="Email" required autoComplete="email" error={fe.email} />
      <Field id="su-phone" name="phone" defaultValue={keep.vals.phone} type="tel" label="Phone (optional)" autoComplete="tel" error={fe.phone} />
      <Field
        id="su-pw"
        name="password"
        type="password"
        label="Password"
        required
        minLength={8}
        autoComplete="new-password"
        hint="At least 8 characters."
        error={fe.password}
      />
      <HumanCheck resetOn={state} />
      <SubmitButton className="btn btn--primary btn--block" pendingText="Creating account…">
        Create account
      </SubmitButton>
      <FormMessage state={state} />
      <p className="account-alt">
        Already have an account? <Link href={`/account/login${nextQS(next)}`}>Log in</Link>
      </p>
    </form>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signIn, IDLE);
  const keep = useKeepValues();
  return (
    <form action={action} onSubmit={keep.onSubmit} className="form-card account-card">
      <h1>Log in</h1>
      <p className="form-note">Welcome back — log in to continue learning or teaching.</p>
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="si-email" name="email" defaultValue={keep.vals.email} type="email" label="Email" required autoComplete="username" />
      <Field id="si-pw" name="password" type="password" label="Password" required autoComplete="current-password" />
      <SubmitButton className="btn btn--primary btn--block" pendingText="Logging in…">
        Log in
      </SubmitButton>
      <FormMessage state={state} />
      <p className="account-alt">
        <Link href="/account/forgot">Forgot your password?</Link>
      </p>
      <p className="account-alt">
        New here? <Link href={`/account/signup${nextQS(next)}`}>Create an account</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordReset, IDLE);
  const keep = useKeepValues();
  return (
    <form action={action} onSubmit={keep.onSubmit} className="form-card account-card">
      <h1>Reset your password</h1>
      <p className="form-note">Enter your account email and we&apos;ll send you a link to choose a new password.</p>
      <Field id="fp-email" name="email" defaultValue={keep.vals.email} type="email" label="Email" required autoComplete="email" error={errs(state).email} />
      <HumanCheck resetOn={state} />
      <SubmitButton className="btn btn--primary btn--block">Send reset link</SubmitButton>
      <FormMessage state={state} />
      <p className="account-alt">
        <Link href="/account/login">Back to log in</Link>
      </p>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPassword, IDLE);
  return (
    <form action={action} className="form-card account-card">
      <h1>Choose a new password</h1>
      <input type="hidden" name="token" value={token} />
      <Field
        id="rp-pw"
        name="password"
        type="password"
        label="New password"
        required
        minLength={8}
        autoComplete="new-password"
        hint="At least 8 characters."
        error={errs(state).password}
      />
      <SubmitButton className="btn btn--primary btn--block" pendingText="Saving…">
        Save password
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function AcceptInviteForm({
  token,
  email,
  name,
  hasAccount,
}: {
  token: string;
  email: string;
  name: string;
  hasAccount: boolean;
}) {
  const [state, action] = useActionState(acceptTutorInvite, IDLE);
  const keep = useKeepValues();
  const fe = errs(state);
  return (
    <form action={action} onSubmit={keep.onSubmit} className="form-card account-card">
      <h1>Become a Willary STEM tutor</h1>
      <p className="form-note">
        Setting up the tutor account for <strong>{email}</strong>.
      </p>
      <input type="hidden" name="token" value={token} />
      {hasAccount ? (
        <Field
          id="ai-pw"
          name="password"
          type="password"
          label="Your current Willary STEM password"
          required
          autoComplete="current-password"
          hint="This email already has an account — confirm it's you and we'll add teaching to it."
          error={fe.password}
        />
      ) : (
        <>
          <Field id="ai-name" name="name" label="Your full name" required defaultValue={keep.vals.name ?? name} autoComplete="name" error={fe.name} />
          <Field
            id="ai-pw"
            name="password"
            type="password"
            label="Choose a password"
            required
            minLength={8}
            autoComplete="new-password"
            hint="At least 8 characters."
            error={fe.password}
          />
        </>
      )}
      <SubmitButton className="btn btn--primary btn--block" pendingText="Setting up…">
        Accept invitation
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function TutorProfileForm({
  initial,
}: {
  initial: { name: string; headline: string; bio: string; photoUrl: string; mpesaNumber: string };
}) {
  const [state, action] = useActionState(updateTutorProfile, IDLE);
  const keep = useKeepValues();
  const fe = errs(state);
  return (
    <form action={action} onSubmit={keep.onSubmit} className="form-card">
      <Field id="tp-name" name="name" label="Name shown to students" required defaultValue={keep.vals.name ?? initial.name} error={fe.name} />
      <Field
        id="tp-headline"
        name="headline"
        label="Headline"
        maxLength={120}
        defaultValue={keep.vals.headline ?? initial.headline}
        placeholder="e.g. Electronics engineer · Arduino & IoT instructor"
        error={fe.headline}
      />
      <div className="field">
        <label htmlFor="tp-bio">About you</label>
        <textarea id="tp-bio" name="bio" rows={6} maxLength={4000} defaultValue={keep.vals.bio ?? initial.bio}
          placeholder="Your experience, what you love building, and how you teach." />
        {fe.bio && <p className="field-error">{fe.bio}</p>}
      </div>
      <Field
        id="tp-photo"
        name="photoUrl"
        type="url"
        label="Photo link (optional)"
        defaultValue={keep.vals.photoUrl ?? initial.photoUrl}
        placeholder="https://…"
        error={fe.photoUrl}
      />
      <Field
        id="tp-mpesa"
        name="mpesaNumber"
        type="tel"
        label="M-Pesa number for your payouts"
        defaultValue={keep.vals.mpesaNumber ?? initial.mpesaNumber}
        hint="Private — only Willary STEM sees this."
        error={fe.mpesaNumber}
      />
      <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
