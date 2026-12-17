/** "Join our team" helpers, safe to import from client or server. */

export const KIND_LABEL: Record<string, string> = {
  VOLUNTEER: "Volunteer",
  PAID: "Paid role",
  TASK: "Paid task / contract",
};

export const KIND_ORDER = ["PAID", "TASK", "VOLUNTEER"] as const;

export const STAGES = [
  { value: "in-school", label: "In school (secondary)" },
  { value: "student", label: "University / college student" },
  { value: "graduate", label: "Graduate" },
  { value: "professional", label: "Working professional" },
] as const;

export const STAGE_LABEL: Record<string, string> = Object.fromEntries(STAGES.map((s) => [s.value, s.label]));

/** Attachments: PDF, Word or a photo. Kept small: they travel in one request (Vercel caps at ~4.5 MB). */
export const FILE_MAX_BYTES = 3 * 1024 * 1024;
export const FILES_MAX_TOTAL = 3.5 * 1024 * 1024;
export const FILE_ACCEPT = ".pdf,.doc,.docx,.jpg,.jpeg,.png";

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

/** Returns the safe mime type for an attachment, or null if the name/bytes don't match. */
export function attachmentType(name: string, head: Uint8Array): string | null {
  const ext = name.toLowerCase().match(/\.([a-z]{3,4})$/)?.[1] ?? "";
  const mime = MIME[ext];
  if (!mime) return null;
  const hex = Array.from(head.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  const ok =
    ext === "pdf" ? hex.startsWith("25504446")
    : ext === "doc" ? hex.startsWith("d0cf11e0")
    : ext === "docx" ? hex.startsWith("504b0304")
    : ext === "png" ? hex.startsWith("89504e470d0a1a0a")
    : hex.startsWith("ffd8ff"); // jpg / jpeg
  return ok ? mime : null;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** The default message sent when an applicant is accepted (admin can edit it before sending). */
export function acceptMessage(name: string, role: string): string {
  const first = name.trim().split(/\s+/)[0] || name;
  return (
    `Hi ${first},\n\n` +
    `Good news: you've been selected for "${role}" at Willary STEM. Thank you for applying.\n\n` +
    `We'll be in touch shortly with the next steps. If you have any questions in the meantime, just reply to this email.\n\n` +
    `Welcome to the team!\nWillary STEM`
  );
}

export function rejectMessage(name: string, role: string): string {
  const first = name.trim().split(/\s+/)[0] || name;
  return (
    `Hi ${first},\n\n` +
    `Thank you for applying for "${role}" at Willary STEM. We've filled this role, so we won't be taking your application further this time.\n\n` +
    `We really appreciate your interest, and we'd love to hear from you again when new roles open on willarystem.com/join.\n\n` +
    `Willary STEM`
  );
}
