"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * A submit button that asks "Are you sure?" inside the page before submitting.
 *
 * Deliberately not window.confirm(): browsers let people tick "don't allow this
 * page to create more dialogs" after a few prompts, after which confirm()
 * silently returns false — and because the admin navigates without full page
 * loads, every later confirm button quietly did nothing.
 */
export default function ConfirmButton({
  children,
  message = "Are you sure?",
  className = "btn-link",
  name,
  value,
}: {
  children: React.ReactNode;
  message?: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  const [asking, setAsking] = useState(false);
  const { pending } = useFormStatus();

  if (pending) {
    return (
      <button type="button" className={className} disabled>
        Working…
      </button>
    );
  }

  if (!asking) {
    return (
      <button type="button" className={className} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  }

  return (
    <span className="confirm-inline" role="group" aria-label={message}>
      <span className="confirm-inline__q">{message}</span>
      <button type="submit" name={name} value={value} className="btn btn--primary btn--sm" autoFocus>
        Yes
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
