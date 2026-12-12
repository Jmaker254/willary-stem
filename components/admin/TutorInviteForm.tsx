"use client";

import { useActionState } from "react";
import { inviteTutor } from "@/actions/admin/tutors";
import { IDLE } from "@/lib/form";
import SubmitButton from "@/components/forms/SubmitButton";
import FormMessage from "@/components/forms/FormMessage";

export default function TutorInviteForm() {
  const [state, action] = useActionState(inviteTutor, IDLE);
  const fe = state.status === "error" ? state.fieldErrors ?? {} : {};
  return (
    <form action={action} className="admin-form" style={{ maxWidth: 520 }}>
      <div className="field">
        <label htmlFor="ti-email">Tutor&apos;s email</label>
        <input id="ti-email" name="email" type="email" required placeholder="tutor@example.com" />
        {fe.email && <p className="field-error">{fe.email}</p>}
      </div>
      <div className="field">
        <label htmlFor="ti-name">Name (optional, used in the email greeting)</label>
        <input id="ti-name" name="name" />
      </div>
      <SubmitButton className="btn btn--primary">Send invitation</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
