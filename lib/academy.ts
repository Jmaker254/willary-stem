/** Pure helpers for the Academy pages. */

export type Faq = { q: string; a: string };

/** "Question | Answer" lines → FAQ items (blank / malformed lines skipped). */
export function parseFaq(text: string): Faq[] {
  return (text || "")
    .split(/\r?\n/)
    .map((line) => {
      const i = line.indexOf("|");
      if (i < 0) return null;
      const q = line.slice(0, i).trim();
      const a = line.slice(i + 1).trim();
      return q && a ? { q, a } : null;
    })
    .filter((f): f is Faq => f !== null);
}

export const CALL_INTERESTS = [
  "Coding class (Scratch / PictoBlocks)",
  "Robotics class",
  "Electronics",
  "Holiday bootcamp",
  "Competition coaching (WRC)",
  "A program for my school",
  "Not sure yet — need advice",
] as const;

export const CALL_TIMES = [
  "Morning (9am – 12pm)",
  "Afternoon (12pm – 3pm)",
  "Late afternoon (3pm – 6pm)",
  "Evening (6pm – 8pm)",
] as const;

export const CALL_MODES = {
  ZOOM: { label: "Zoom video call", icon: "🎥" },
  PHONE: { label: "Phone call", icon: "📞" },
  WHATSAPP: { label: "WhatsApp call", icon: "💬" },
} as const;
export type CallModeKey = keyof typeof CALL_MODES;

/** Nairobi time (EAT, UTC+3, no daylight saving). */
export const TZ = "Africa/Nairobi";

/** "2026-12-15T10:30" typed in Nairobi time → Date. */
export function fromNairobiLocal(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00+03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date → "2026-12-15T10:30" in Nairobi time (for datetime-local inputs). */
export function toNairobiLocal(d: Date): string {
  return new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 16);
}

export function formatNairobi(d: Date, withTime = true): string {
  return d.toLocaleString("en-KE", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}
