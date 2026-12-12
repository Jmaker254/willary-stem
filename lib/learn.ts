import "server-only";
import crypto from "node:crypto";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { academyAbsolute } from "./sites";
import { getMember, hashPassword, newToken, safeNext, type MemberSession } from "./member-auth";

/**
 * The learner area (academy.willarystem.com/learn).
 *
 * A learner can open a class's materials when BOTH hold:
 *  - they have a CONFIRMED booking for a cohort the material is attached to, and
 *  - their account's email is verified (they opened a link we emailed them).
 * The second rule stops someone who registered with another person's email
 * address from receiving that person's paid materials. Cancelling or rejecting
 * a booking ends access straight away.
 */

export const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export async function requireLearner(next = "/learn"): Promise<MemberSession & { verified: boolean }> {
  const m = await getMember();
  if (!m) redirect(`/learn/login?next=${encodeURIComponent(safeNext(next, "/learn"))}`);
  const row = await prisma.member.findUnique({ where: { id: m.id }, select: { emailVerifiedAt: true } });
  return { ...m, verified: !!row?.emailVerifiedAt };
}

/** Classes (with their published materials) this learner has a confirmed place in. */
export async function learnerClasses(memberId: string) {
  const bookings = await prisma.cohortBooking.findMany({
    where: { memberId, status: "CONFIRMED" },
    orderBy: { confirmedAt: "desc" },
    include: {
      cohort: {
        include: {
          resources: {
            where: { published: true },
            orderBy: [{ order: "asc" }, { createdAt: "asc" }],
            include: { invites: { where: { memberId } } },
          },
        },
      },
    },
  });
  // One entry per class, even if this account booked several learners into it.
  const seen = new Set<string>();
  return bookings
    .filter((b) => (seen.has(b.cohortId) ? false : (seen.add(b.cohortId), true)))
    .map((b) => ({
      cohort: b.cohort,
      learners: bookings
        .filter((x) => x.cohortId === b.cohortId)
        .map((x) => x.learnerName || x.name),
    }));
}

/** The material, if this (verified) learner may open it. */
export async function resourceFor(memberId: string, resourceId: string) {
  return prisma.resource.findFirst({
    where: {
      id: resourceId,
      published: true,
      cohorts: { some: { bookings: { some: { memberId, status: "CONFIRMED", member: { emailVerifiedAt: { not: null } } } } } },
    },
  });
}

/** Does this member still have a confirmed place in any cohort using the resource? */
export async function stillEntitled(memberId: string, resourceId: string): Promise<boolean> {
  const n = await prisma.cohortBooking.count({
    where: { memberId, status: "CONFIRMED", cohort: { resources: { some: { id: resourceId } } } },
  });
  return n > 0;
}

export interface LearnerAccess {
  memberId: string;
  /** Link for the email: set-password page for new/unverified accounts, else the learner area. */
  link: string;
  needsPassword: boolean;
}

/**
 * Link a booking to a learner account (creating one for its email if needed)
 * and produce the link to email them. Idempotent: safe to call again to resend.
 */
export async function grantLearnerAccess(bookingId: string): Promise<LearnerAccess | null> {
  const b = await prisma.cohortBooking.findUnique({ where: { id: bookingId }, include: { member: true } });
  if (!b) return null;
  const email = b.email.trim().toLowerCase();

  let member = b.member && b.member.email === email ? b.member : await prisma.member.findUnique({ where: { email } });
  if (!member) {
    member = await prisma.member.create({
      data: {
        email,
        name: b.name,
        phone: b.phone,
        // Unusable until they set their own via the emailed link.
        passwordHash: await hashPassword(crypto.randomBytes(32).toString("hex")),
      },
    });
  }
  if (b.memberId !== member.id) {
    await prisma.cohortBooking.update({ where: { id: b.id }, data: { memberId: member.id } });
  }

  if (member.emailVerifiedAt) {
    return { memberId: member.id, link: academyAbsolute("/learn"), needsPassword: false };
  }
  const { token, tokenHash } = newToken();
  await prisma.passwordReset.create({
    data: { memberId: member.id, tokenHash, expiresAt: new Date(Date.now() + INVITE_TTL_MS) },
  });
  return { memberId: member.id, link: academyAbsolute(`/learn/welcome?token=${token}`), needsPassword: true };
}

/** The lines added to booking emails about class materials. */
export function accessEmailLines(a: LearnerAccess): string {
  return a.needsPassword
    ? `Your class materials (notes, files and code) are in your learner area. Set your password to open it (link valid for 14 days):\n${a.link}\n`
    : `Your class materials (notes, files and code) are in your learner area — log in with your Willary STEM account:\n${a.link}\n`;
}
