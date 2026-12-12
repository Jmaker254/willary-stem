"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { loginAction, verifyLoginCode, cancelLoginCode } from "@/actions/auth";
import { IDLE } from "@/lib/form";
import FormMessage from "./FormMessage";

export default function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, IDLE);
  // Submit manually so a failed attempt doesn't wipe the email field.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
  return (
    <form onSubmit={onSubmit} className="form-card login-card">
      <h1 style={{ fontSize: "1.4rem" }}>Willary STEM admin</h1>
      <p className="form-note" style={{ marginBottom: 18 }}>
        Sign in to manage leads and site content.
      </p>
      {next && <input type="hidden" name="next" value={next} />}
      <div className="field">
        <label htmlFor="l-email">Email</label>
        <input id="l-email" name="email" type="email" required autoComplete="username" />
      </div>
      <div className="field">
        <label htmlFor="l-pw">Password</label>
        <input id="l-pw" name="password" type="password" required autoComplete="current-password" />
      </div>
      <button className="btn btn--primary btn--block" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

export function VerifyCodeForm() {
  const [state, action, pending] = useActionState(verifyLoginCode, IDLE);
  return (
    <div className="form-card login-card">
      <form action={action}>
        <h1 style={{ fontSize: "1.4rem" }}>Enter your code</h1>
        <p className="form-note" style={{ marginBottom: 18 }}>
          Open your authenticator app and type the 6-digit code for Willary STEM.
          Lost your phone? Type one of your recovery codes instead.
        </p>
        <div className="field">
          <label htmlFor="l-code">Code</label>
          <input
            id="l-code"
            name="code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode="text"
            maxLength={20}
            placeholder="123 456"
            className="otp-input"
          />
        </div>
        <button className="btn btn--primary btn--block" type="submit" disabled={pending}>
          {pending ? "Checking…" : "Verify"}
        </button>
        <FormMessage state={state} />
      </form>
      <form action={cancelLoginCode} style={{ marginTop: 12, textAlign: "center" }}>
        <button className="btn-link" type="submit">Use a different account</button>
      </form>
    </div>
  );
}
