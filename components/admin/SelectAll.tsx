"use client";

/**
 * Header checkbox that ticks every name="ids" box belonging to the same form,
 * including boxes outside it that join with form="…".
 */
export default function SelectAll({ label = "Select all", form }: { label?: string; form?: string }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      form={form}
      onChange={(e) => {
        const f = e.currentTarget.form;
        if (!f) return;
        const on = e.currentTarget.checked;
        for (const el of Array.from(f.elements)) {
          if (el instanceof HTMLInputElement && el.name === "ids") el.checked = on;
        }
      }}
    />
  );
}
