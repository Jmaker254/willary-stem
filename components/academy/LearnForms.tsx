"use client";

import HumanCheck from "@/components/forms/HumanCheck";
import { startTransition, useActionState } from "react";
import Link from "next/link";
import { learnForgot, learnSetPassword, learnSignIn, requestGithubAccess } from "@/actions/learn";
import { IDLE, type FormState } from "@/lib/form";
import FormMessage from "@/components/forms/FormMessage";

/** Submit by hand so a failed attempt doesn't wipe what was typed. */
function useManualSubmit(action: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}
const err = (s: FormState, k: string) => (s.status === "error" ? s.fieldErrors?.[k] : undefined);

export function LearnLoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(learnSignIn, IDLE);
  return (
    <form className="form-card account-card" onSubmit={useManualSubmit(action)}>
      <h1>Learner login</h1>
      <p className="form-note">Your class notes, files and code — for students with a confirmed place.</p>
      {next && <input type="hidden" name="next" value={next} />}
      <div className="field">
        <label htmlFor="ll-email">Email</label>
        <input id="ll-email" name="email" type="email" required autoComplete="username" />
      </div>
      <div className="field">
        <label htmlFor="ll-pw">Password</label>
        <input id="ll-pw" name="password" type="password" required autoComplete="current-password" />
      </div>
      <button className="btn btn--primary btn--block" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <FormMessage state={state} />
      <p className="account-alt">
        <Link href="/learn/forgot">Forgot your password, or never set one?</Link>
      </p>
      <p className="account-alt">
        No account yet? It&apos;s created for you when your class payment is confirmed — check the email we sent.{" "}
        <Link href="/#classes">See classes</Link>
      </p>
    </form>
  );
}

export function LearnForgotForm() {
  const [state, action, pending] = useActionState(learnForgot, IDLE);
  return (
    <form className="form-card account-card" onSubmit={useManualSubmit(action)}>
      <h1>Set a new password</h1>
      <p className="form-note">Enter the email you booked with and we&apos;ll send you a link.</p>
      <div className="field">
        <label htmlFor="lf-email">Email</label>
        <input id="lf-email" name="email" type="email" required autoComplete="email" />
        {err(state, "email") && <p className="field-error">{err(state, "email")}</p>}
      </div>
      <HumanCheck resetOn={state} />
      <button className="btn btn--primary btn--block" disabled={pending}>
        {pending ? "Sending…" : "Send link"}
      </button>
      <FormMessage state={state} />
      <p className="account-alt">
        <Link href="/learn/login">Back to log in</Link>
      </p>
    </form>
  );
}

export function LearnSetPasswordForm({ token, email }: { token: string; email?: string }) {
  const [state, action, pending] = useActionState(learnSetPassword, IDLE);
  return (
    <form className="form-card account-card" onSubmit={useManualSubmit(action)}>
      <h1>Set your password</h1>
      {email && <p className="form-note">For {email}</p>}
      <input type="hidden" name="token" value={token} />
      {/* lets password managers save the right username */}
      {email && <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />}
      <div className="field">
        <label htmlFor="lp-pw">New password</label>
        <input id="lp-pw" name="password" type="password" required minLength={8} autoComplete="new-password" />
        {err(state, "password") ? (
          <p className="field-error">{err(state, "password")}</p>
        ) : (
          <p className="form-note">At least 8 characters.</p>
        )}
      </div>
      <button className="btn btn--primary btn--block" disabled={pending}>
        {pending ? "Saving…" : "Save & open my classes"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

export function GithubAccessForm({ resourceId, current }: { resourceId: string; current?: string | null }) {
  const [state, action, pending] = useActionState(requestGithubAccess.bind(null, resourceId), IDLE);
  return (
    <form className="learn-gh" onSubmit={useManualSubmit(action)}>
      <label htmlFor={`gh-${resourceId}`}>Your GitHub username</label>
      <div className="learn-gh__row">
        <input
          id={`gh-${resourceId}`}
          name="username"
          defaultValue={current ?? ""}
          placeholder="e.g. jane-doe"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
        <button className="btn btn--primary btn--sm" disabled={pending}>
          {pending ? "Sending…" : "Get access"}
        </button>
      </div>
      {err(state, "username") && <p className="field-error">{err(state, "username")}</p>}
      <p className="form-note">
        No account? <a href="https://github.com/signup" target="_blank" rel="noopener noreferrer">Create one free on GitHub</a>, then come back.
      </p>
      <FormMessage state={state} />
    </form>
  );
}
