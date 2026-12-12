/**
 * Transparent lead scoring for call requests. Every point has a reason that
 * staff can see, so nobody is silently rejected — the score only orders the
 * queue (🔥 Hot → Warm → Cold).
 */

export const FEE_ANSWERS = {
  yes: "Yes, that works for us",
  discuss: "Maybe, I'd like to talk about options",
  no: "No, it's outside our budget",
} as const;
export type FeeAnswer = keyof typeof FEE_ANSWERS;

export const START_WHEN = {
  now: "As soon as possible",
  month: "Within a month",
  later: "In 1–3 months",
  exploring: "Just exploring for now",
} as const;
export type StartWhen = keyof typeof START_WHEN;

export type Tier = "HOT" | "WARM" | "COLD";
export interface Reason {
  label: string;
  points: number;
}
export interface ScoreResult {
  score: number;
  tier: Tier;
  reasons: Reason[];
}

export interface LeadInput {
  emailConfirmed: boolean;
  feeAnswer: string | null;
  startWhen: string | null;
  learnerName: string | null;
  learnerAge: string | null;
  notes: string | null;
  interest: string;
  email: string;
  fillSeconds: number | null;
  repeatRequests: number;
}

/** Throwaway-inbox providers (common ones; not exhaustive). */
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org",
  "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com",
  "maildrop.cc", "throwawaymail.com", "fakeinbox.com", "mintemail.com", "emailondeck.com",
  "moakt.com", "tempail.com", "mohmal.com", "burnermail.io", "spamgourmet.com",
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return DISPOSABLE.has(domain);
}

export const TIER_LABEL: Record<Tier, string> = { HOT: "🔥 Hot", WARM: "Warm", COLD: "Cold" };

export function scoreLead(x: LeadInput): ScoreResult {
  const r: Reason[] = [];
  const add = (label: string, points: number) => r.push({ label, points });

  if (x.emailConfirmed) add("Confirmed their email", 25);
  else add("Email not confirmed yet", 0);

  if (x.feeAnswer === "yes") add("Happy with the class fee", 25);
  else if (x.feeAnswer === "discuss") add("Wants to discuss the fee", 10);
  else if (x.feeAnswer === "no") add("Says the fee is outside their budget", -15);

  if (x.startWhen === "now") add("Wants to start as soon as possible", 15);
  else if (x.startWhen === "month") add("Wants to start within a month", 10);
  else if (x.startWhen === "later") add("Wants to start in 1–3 months", 5);
  else if (x.startWhen === "exploring") add("Just exploring", 0);

  if (x.learnerAge) add("Gave the child's age", 5);
  if (x.learnerName) add("Gave the child's name", 5);

  const notes = (x.notes ?? "").trim();
  if (notes.length >= 25 && notes.split(/\s+/).length >= 4) add("Wrote a real message", 10);

  if (/school/i.test(x.interest)) add("School program enquiry", 10);

  if (x.fillSeconds != null) {
    if (x.fillSeconds < 10) add(`Form filled in ${x.fillSeconds}s (bot-like)`, -25);
    else if (x.fillSeconds < 25) add(`Form filled very quickly (${x.fillSeconds}s)`, -5);
  }

  if (isDisposableEmail(x.email)) add("Throwaway email address", -25);
  if (x.repeatRequests > 0) add(`Asked ${x.repeatRequests + 1} times in 30 days`, -10);

  const score = Math.max(0, Math.min(100, r.reduce((s, i) => s + i.points, 0)));
  const tier: Tier = score >= 60 ? "HOT" : score >= 35 ? "WARM" : "COLD";
  return { score, tier, reasons: r };
}
