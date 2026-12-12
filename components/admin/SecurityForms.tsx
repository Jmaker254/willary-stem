"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  enableTwoFactor,
  disableTwoFactor,
  regenerateRecoveryCodes,
  changeOwnPassword,
  type SecurityState,
} from "@/actions/admin/security";
import FormMessage from "@/components/forms/FormMessage";

const START: SecurityState = { status: "idle" };

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone?: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");
  return (
    <div className="recovery-codes">
      <p>
        <strong>Save these recovery codes</strong> somewhere safe (a password manager, or printed
        and kept at home). Each one works once if you lose your phone. They will not be shown again.
      </p>
      <ol>
        {codes.map((c) => (
          <li key={c}><code>{c}</code></li>
        ))}
      </ol>
      <div className="inline-actions">
        <button
          type="button"
          className="btn btn--sm btn--ghost"
          onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
        >
          {copied ? "Copied ✓" : "Copy codes"}
        </button>
        <a
          className="btn btn--sm btn--ghost"
          download="willary-admin-recovery-codes.txt"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(`Willary STEM admin — recovery codes\n\n${text}\n`)}`}
        >
          Download .txt
        </a>
        {onDone && (
          <button type="button" className="btn btn--sm btn--primary" onClick={onDone}>
            I&apos;ve saved them — continue
          </button>
        )}
      </div>
    </div>
  );
}

export function EnableTwoFactorForm({ sealed }: { sealed: string }) {
  const [state, action, pending] = useActionState(enableTwoFactor, START);
  const router = useRouter();
  if (state.status === "ok") {
    return (
      <>
        <FormMessage state={state} />
        {state.codes && <RecoveryCodes codes={state.codes} onDone={() => router.refresh()} />}
      </>
    );
  }
  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="sealed" value={sealed} />
      <div className="field" style={{ maxWidth: 220 }}>
        <label htmlFor="tf-code">6-digit code from the app</label>
        <input id="tf-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required className="otp-input" placeholder="123456" />
      </div>
      <button className="btn btn--primary btn--sm" type="submit" disabled={pending}>
        {pending ? "Checking…" : "Turn on 2-step login"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

export function DisableTwoFactorForm() {
  const [state, action, pending] = useActionState(disableTwoFactor, START);
  return (
    <form action={action} className="admin-form">
      <div className="field" style={{ maxWidth: 320 }}>
        <label htmlFor="tf-pw">Your password</label>
        <input id="tf-pw" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className="btn btn--sm btn--ghost" type="submit" disabled={pending}>
        {pending ? "…" : "Turn off 2-step login"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

export function RegenerateCodesForm() {
  const [state, action, pending] = useActionState(regenerateRecoveryCodes, START);
  return (
    <form action={action} className="admin-form">
      <div className="field" style={{ maxWidth: 220 }}>
        <label htmlFor="rc-code">Current 6-digit code</label>
        <input id="rc-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required className="otp-input" />
      </div>
      <button className="btn btn--sm btn--ghost" type="submit" disabled={pending}>
        {pending ? "…" : "Make new recovery codes"}
      </button>
      <FormMessage state={state} />
      {state.status === "ok" && state.codes && <RecoveryCodes codes={state.codes} />}
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changeOwnPassword, START);
  return (
    <form action={action} className="admin-form">
      <input type="text" name="username" autoComplete="username" hidden readOnly />
      <div className="field" style={{ maxWidth: 320 }}>
        <label htmlFor="cp-cur">Current password</label>
        <input id="cp-cur" name="current" type="password" autoComplete="current-password" required />
      </div>
      <div className="row">
        <div className="field">
          <label htmlFor="cp-new">New password (12+ characters)</label>
          <input id="cp-new" name="password" type="password" autoComplete="new-password" minLength={12} required />
        </div>
        <div className="field">
          <label htmlFor="cp-conf">Type it again</label>
          <input id="cp-conf" name="confirm" type="password" autoComplete="new-password" minLength={12} required />
        </div>
      </div>
      <button className="btn btn--primary btn--sm" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
