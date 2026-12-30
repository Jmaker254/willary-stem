import "server-only";
import { prisma } from "@/lib/db";

/** The event the teachers' waitlist is for, and how it's described in messages. */
export const WAITLIST_EVENT = "wrc-2027";
export const EVENT_LINE =
  "WRC Edition II, the Willary Robotics Competition, on Saturday 13 March 2027 at All Saints Cathedral School, Nairobi";

/**
 * The teacher invitation: a WRC document in the "invite" section. It is not
 * listed on the public page; confirmed teachers get the link by email.
 */
export const INVITE_SECTION = "invite";

export async function getTeacherInvite(): Promise<{ url: string; fileName: string | null } | null> {
  try {
    const doc = await prisma.eventDocument.findFirst({
      where: { event: WAITLIST_EVENT, section: INVITE_SECTION, fileUrl: { not: null } },
      orderBy: { order: "asc" },
      select: { fileUrl: true, fileName: true },
    });
    return doc?.fileUrl ? { url: doc.fileUrl, fileName: doc.fileName } : null;
  } catch {
    return null;
  }
}

const first = (name: string) => name.trim().split(/\s+/)[0] || name;

export function confirmMessage(name: string, inviteUrl: string | null): string {
  return [
    `Hi ${first(name)},`,
    "",
    `Thank you for speaking with us. You're confirmed on the teachers' waitlist for ${EVENT_LINE}.`,
    "",
    inviteUrl
      ? `Your invitation is here: ${inviteUrl}\nPlease bring it with you on the day (printed or on your phone).`
      : "We'll send you your invitation soon, with the times and what to bring.",
    "",
    "If your plans change and you can't come, please reply and let us know, so we can offer the place to another teacher.",
    "",
    "See you there!",
    "— Willary STEM",
  ].join("\n");
}

export function cancelMessage(name: string): string {
  return [
    `Hi ${first(name)},`,
    "",
    `Thank you for your interest in ${EVENT_LINE}.`,
    "",
    "We weren't able to confirm your place on the teachers' waitlist this time. If you think this is a mistake, or your details have changed, just reply to this email and we'll look at it again.",
    "",
    "— Willary STEM",
  ].join("\n");
}

export function inviteMessage(name: string, inviteUrl: string): string {
  return [
    `Hi ${first(name)},`,
    "",
    `Here is your invitation to ${EVENT_LINE}:`,
    inviteUrl,
    "",
    "Please bring it with you on the day (printed or on your phone). If you can no longer come, please reply and let us know.",
    "",
    "— Willary STEM",
  ].join("\n");
}

/** Lower-case, no punctuation or common words: for "is this a school we know?". */
export function schoolKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(the|school|schools|academy|primary|secondary|junior|senior|high|international|girls|boys|and|of)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
