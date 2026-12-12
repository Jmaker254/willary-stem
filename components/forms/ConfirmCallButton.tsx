"use client";

import { useActionState } from "react";
import { confirmCall, type ConfirmState } from "@/actions/calls";

const START: ConfirmState = { status: "idle", message: "" };

export default function ConfirmCallButton({ token }: { token: string }) {
  const [state, action, pending] = useActionState(confirmCall.bind(null, token), START);
  if (state.status === "ok" || state.status === "taken") {
    return (
      <p className={`form-feedback ${state.status === "ok" ? "is-ok" : "is-error"}`} role="status">
        {state.status === "ok" ? "✅ " : "⚠️ "}
        {state.message}
      </p>
    );
  }
  return (
    <form action={action}>
      <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={pending}>
        {pending ? "Confirming…" : "Yes, confirm my call"}
      </button>
      {state.status === "error" && (
        <p className="form-feedback is-error" role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
