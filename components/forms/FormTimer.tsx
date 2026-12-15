"use client";

import { useEffect, useRef } from "react";

/**
 * Hidden "t" field: when the form appeared, set in the browser. Bots that post
 * directly (or within a couple of seconds) are caught on the server (lib/spam.ts).
 * Also re-added on every submit via the form's "formdata" event, because React
 * resets uncontrolled fields after a form action runs.
 */
export default function FormTimer() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = ref.current;
    const form = input?.form;
    if (!input || !form) return;
    const t0 = String(Date.now());
    input.value = t0;
    const onData = (e: FormDataEvent) => e.formData.set("t", t0);
    form.addEventListener("formdata", onData);
    return () => form.removeEventListener("formdata", onData);
  }, []);
  return <input ref={ref} type="hidden" name="t" defaultValue="" />;
}
