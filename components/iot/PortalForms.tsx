"use client";

import HumanCheck from "@/components/forms/HumanCheck";
import { startTransition, useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { portalForgot, portalSetPassword, portalSignIn, setMetricLimits } from "@/actions/iot-portal";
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

export function PortalLoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(portalSignIn, IDLE);
  return (
    <form className="form-card account-card" onSubmit={useManualSubmit(action)}>
      <h1>Client login</h1>
      <p className="form-note">See your devices&apos; live readings, history and alerts.</p>
      {next && <input type="hidden" name="next" value={next} />}
      <div className="field">
        <label htmlFor="pl-email">Email</label>
        <input id="pl-email" name="email" type="email" required autoComplete="username" />
      </div>
      <div className="field">
        <label htmlFor="pl-pw">Password</label>
        <input id="pl-pw" name="password" type="password" required autoComplete="current-password" />
      </div>
      <button className="btn btn--primary btn--block" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <FormMessage state={state} />
      <p className="account-alt">
        <Link href="/forgot">Forgot your password?</Link>
      </p>
      <p className="account-alt">
        No account? Your login is created by Willary STEM when your devices are installed.{" "}
        <Link href="/quote">Ask about monitoring</Link>
      </p>
    </form>
  );
}

export function PortalForgotForm() {
  const [state, action, pending] = useActionState(portalForgot, IDLE);
  return (
    <form className="form-card account-card" onSubmit={useManualSubmit(action)}>
      <h1>Reset your password</h1>
      <p className="form-note">Enter your dashboard email and we&apos;ll send you a link to set a new password.</p>
      <div className="field">
        <label htmlFor="pf-email">Email</label>
        <input id="pf-email" name="email" type="email" required autoComplete="email" />
        {err(state, "email") && <p className="field-error">{err(state, "email")}</p>}
      </div>
      <HumanCheck resetOn={state} />
      <button className="btn btn--primary btn--block" disabled={pending}>
        {pending ? "Sending…" : "Send link"}
      </button>
      <FormMessage state={state} />
      <p className="account-alt">
        <Link href="/login">Back to log in</Link>
      </p>
    </form>
  );
}

export function PortalSetPasswordForm({ token, email }: { token: string; email?: string }) {
  const [state, action, pending] = useActionState(portalSetPassword, IDLE);
  return (
    <form className="form-card account-card" onSubmit={useManualSubmit(action)}>
      <h1>Set your password</h1>
      {email && <p className="form-note">For {email}</p>}
      <input type="hidden" name="token" value={token} />
      {/* lets password managers save the right username */}
      {email && <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />}
      <div className="field">
        <label htmlFor="ps-pw">New password</label>
        <input id="ps-pw" name="password" type="password" required minLength={8} autoComplete="new-password" />
        {err(state, "password") ? (
          <p className="field-error">{err(state, "password")}</p>
        ) : (
          <p className="form-note">At least 8 characters.</p>
        )}
      </div>
      <button className="btn btn--primary btn--block" disabled={pending}>
        {pending ? "Saving…" : "Save & open my dashboard"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

export function MetricLimitsForm({
  metricId,
  unit,
  alertMin,
  alertMax,
}: {
  metricId: number;
  unit: string;
  alertMin: number | null;
  alertMax: number | null;
}) {
  const [state, action, pending] = useActionState(setMetricLimits.bind(null, metricId), IDLE);
  return (
    <form className="iot-limits" onSubmit={useManualSubmit(action)}>
      <label>
        Alert below
        <input name="alertMin" type="number" step="any" defaultValue={alertMin ?? ""} placeholder="none" />
      </label>
      <label>
        Alert above
        <input name="alertMax" type="number" step="any" defaultValue={alertMax ?? ""} placeholder="none" />
      </label>
      {unit && <span className="iot-limits__unit">{unit}</span>}
      <button className="btn btn--ghost btn--sm" disabled={pending}>
        {pending ? "Saving…" : "Save limits"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

/** Re-fetch the server-rendered dashboard every minute while the tab is visible. */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
