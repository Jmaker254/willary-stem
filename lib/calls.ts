import "server-only";
import crypto from "node:crypto";
import { prisma } from "./db";
import { generateSlots, parseHours, SLOT_MINUTES } from "./call-slots";
import { scoreLead, type ScoreResult } from "./lead-score";
import type { CallRequest } from "@prisma/client";

/** Unconfirmed requests hold their slot this long, so two people can't grab it at once. */
export const UNCONFIRMED_HOLD_MS = 2 * 3600_000;
/** Confirmation links stop working after this. */
export const CONFIRM_TTL_MS = 48 * 3600_000;

export const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
export const newToken = () => crypto.randomBytes(24).toString("base64url");

const floorToSlot = (d: Date) => {
  const step = SLOT_MINUTES * 60_000;
  return new Date(Math.floor(d.getTime() / step) * step);
};

/** Slot start times already held by other calls. */
export async function takenSlots(now = new Date(), excludeId?: string): Promise<Date[]> {
  const rows = await prisma.callRequest.findMany({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["NEW", "SCHEDULED"] },
      OR: [
        { scheduledAt: { gte: new Date(now.getTime() - 3600_000) } },
        { slotAt: { gte: now }, emailConfirmedAt: { not: null } },
        { slotAt: { gte: now }, createdAt: { gte: new Date(now.getTime() - UNCONFIRMED_HOLD_MS) } },
      ],
    },
    select: { slotAt: true, scheduledAt: true, status: true },
  });
  const out: Date[] = [];
  for (const r of rows) {
    if (r.status === "SCHEDULED" && r.scheduledAt) out.push(floorToSlot(r.scheduledAt));
    else if (r.slotAt) out.push(r.slotAt);
  }
  return out;
}

export async function availableSlots(callHours: string, now = new Date()): Promise<Date[]> {
  return generateSlots(parseHours(callHours), now, await takenSlots(now));
}

/** Look up a request from the link in the confirmation email. */
export async function findCallByToken(token: string) {
  if (!token || token.length > 100) return null;
  const row = await prisma.callRequest.findUnique({ where: { confirmTokenHash: hashToken(token) } });
  if (!row) return null;
  const expired = !row.emailConfirmedAt && Date.now() - row.createdAt.getTime() > CONFIRM_TTL_MS;
  return { row, expired };
}

/** Score a stored request (counts its repeat requests from the DB). */
export async function scoreRequest(c: CallRequest): Promise<ScoreResult> {
  const repeat = await prisma.callRequest.count({
    where: {
      id: { not: c.id },
      createdAt: { gte: new Date(c.createdAt.getTime() - 30 * 86_400_000) },
      OR: [{ email: c.email }, { phone: c.phone }],
    },
  });
  return scoreLead({
    emailConfirmed: !!c.emailConfirmedAt,
    feeAnswer: c.feeAnswer,
    startWhen: c.startWhen,
    learnerName: c.learnerName,
    learnerAge: c.learnerAge,
    notes: c.notes,
    interest: c.interest,
    email: c.email,
    fillSeconds: c.fillSeconds,
    repeatRequests: repeat,
  });
}
