"use client";

import { useActionState } from "react";
import { IDLE, type FormState } from "@/lib/form";
import SubmitButton from "./SubmitButton";
import FormMessage from "./FormMessage";

export default function ConfirmEmailForm({
  action,
  fields,
  label,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  fields: Record<string, string>;
  label: string;
}) {
  const [state, run] = useActionState(action, IDLE);
  if (state.status === "ok") return <FormMessage state={state} />;
  return (
    <form action={run} className="confirm-email">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton className="btn btn--primary" pendingText="Confirming…">
        {label}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
