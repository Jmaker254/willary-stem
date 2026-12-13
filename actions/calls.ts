"use server";

import { markVerified } from "@/lib/email-verify";
import { emailProblem } from "@/lib/email-check";
import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail, sendNotification } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { normalizeContactPhone } from "@/lib/phone";
import { type FormState, ok, fail } from "@/lib/form";
import { CALL_MODES } from "@/lib/academy";
import { academyAbsolute } from "@/lib/sites";
import { bothTimes, countryName, feeFor, isCountry, isValidTimeZone } from "@/lib/call-slots";
import { FEE_ANSWERS, START_WHEN, TIER_LABEL } from "@/lib/lead-score";
import { availableSlots, findCallByToken, hashToken, newToken, scoreRequest } from "@/lib/calls";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  phone: z.string().trim().min(1, "Enter a phone or WhatsApp number.").max(30),
  learnerName: z.string().trim().max(120).optional().default(""),
  learnerAge: z.string().trim().max(40).optional().default(""),
  interest: z.string().trim().min(1, "Choose what you'd like to talk about.").max(120),
  mode: z.enum(["ZOOM", "PHONE", "WHATSAPP"], { message: "Choose how you'd like us to call." }),
  country: z.string().trim().refine(isCountry, "Choose your country."),
  timeZone: z.string().trim().refine(isValidTimeZone, "Choose your time zone."),
  slotAt: z.string().trim().min(1, "Pick a time for the call."),
  feeAnswer: z.enum(["yes", "discuss", "no"], { message: "Please answer this question." }),
  startWhen: z.enum(["now", "month", "later", "exploring"], { message: "Please answer this question." }),
  notes: z.string().trim().max(1000, "Keep it under 1,000 characters.").optional().default(""),
  t: z.string().optional().default(""),
});

function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

const CHECK = "Please check the highlighted fields.";

export async function requestCall(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  if ((fd.get("hp_token") as string)?.trim()) return ok("Thank you!");
  const ip = await clientIp();
  if (!(await rateLimit(`call:${ip}`, { limit: 5, windowMs: 10 * 60_000 })).ok)
    return fail("Too many attempts. Please wait a few minutes and try again.");

  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(CHECK, fieldErrors(parsed.error));
  const d = parsed.data;
  const badEmail = await emailProblem(d.email);
  if (badEmail) return fail(CHECK, { email: badEmail });

  const phone = normalizeContactPhone(d.phone);
  if (!phone) return fail(CHECK, { phone: "Enter a valid phone number, e.g. 0712 345 678 or +1 555 123 4567" });

  // How long the form was open. Bots submit instantly.
  const now = Date.now();
  const t0 = Number(d.t);
  const fillSeconds = t0 > 0 && t0 <= now && now - t0 < 86_400_000 ? Math.round((now - t0) / 1000) : null;
  if (fillSeconds != null && fillSeconds < 4) return ok("Thank you!");

  const settings = await getSettings();
  const slot = new Date(d.slotAt);
  const open = await availableSlots(settings.callHours);
  if (Number.isNaN(slot.getTime()) || !open.some((s) => s.getTime() === slot.getTime())) {
    return fail("That time was just taken. Please pick another.", { slotAt: "That time is no longer free — pick another." });
  }

  const token = newToken();
  const publicRef = crypto.randomBytes(6).toString("hex").toUpperCase();
  const row = await prisma.callRequest.create({
    data: {
      publicRef,
      name: d.name,
      email: d.email,
      phone,
      learnerName: d.learnerName || null,
      learnerAge: d.learnerAge || null,
      interest: d.interest,
      mode: d.mode,
      notes: d.notes || null,
      country: d.country,
      timeZone: d.timeZone,
      slotAt: slot,
      preferredDate: slot,
      feeAnswer: d.feeAnswer,
      startWhen: d.startWhen,
      fillSeconds,
      confirmTokenHash: hashToken(token),
    },
  });
  const s = await scoreRequest(row);
  await prisma.callRequest.update({
    where: { id: row.id },
    data: { score: s.score, tier: s.tier, scoreReasons: s.reasons as object[] },
  });

  const first = d.name.split(/\s+/)[0];
  const times = bothTimes(slot, d.timeZone);
  const link = academyAbsolute(`/call/confirm?token=${token}`);
  await sendMail(
    d.email,
    "Please confirm your call request — Willary STEM Academy",
    `Hi ${first},\n\n` +
      `Thanks for booking a free call with Willary STEM Academy. One last step: please confirm your email so we can hold this time for you:\n\n` +
      `${link}\n\n` +
      `• When: ${times.local ?? times.nairobi}${times.local ? `\n         = ${times.nairobi}` : ""}\n` +
      `• How: ${CALL_MODES[d.mode].label}\n` +
      `• About: ${d.interest}\n\n` +
      `The link works for 48 hours. If you didn't ask for this, just ignore this email.\n\n` +
      `— ${settings.siteName} Academy`,
    settings.emailClasses || settings.email,
  );

  return ok(
    `Almost done, ${first}! We've sent a confirmation link to ${d.email}. Click it to lock in your call (ref ${publicRef}).`,
  );
}

export type ConfirmState = { status: "idle" | "ok" | "error" | "taken"; message: string };

/** "Confirm my call" button on /call/confirm. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function confirmCall(token: string, _prev: ConfirmState): Promise<ConfirmState> {
  const ip = await clientIp();
  if (!(await rateLimit(`call-confirm:${ip}`, { limit: 20, windowMs: 10 * 60_000 })).ok)
    return { status: "error", message: "Too many attempts. Please wait a few minutes." };
  const found = await findCallByToken(token);
  if (!found) return { status: "error", message: "This link isn't valid. Please book again." };
  const { row, expired } = found;
  if (row.emailConfirmedAt) return { status: "ok", message: "Already confirmed — see you on the call!" };
  if (expired) return { status: "error", message: "This link has expired. Please book the call again." };

  // Someone else may have confirmed the same time first.
  const slotTaken =
    !!row.slotAt &&
    (await prisma.callRequest.count({
      where: {
        id: { not: row.id },
        status: { in: ["NEW", "SCHEDULED"] },
        OR: [{ slotAt: row.slotAt, emailConfirmedAt: { not: null } }, { scheduledAt: row.slotAt }],
      },
    })) > 0;

  const updated = await prisma.callRequest.update({
    where: { id: row.id },
    data: {
      emailConfirmedAt: new Date(),
      adminNote: slotTaken ? "⚠ Their chosen time was taken by another call before they confirmed. Offer a new time." : row.adminNote,
    },
  });
  await markVerified(updated.email, "call").catch(() => {});
  const s = await scoreRequest(updated);
  await prisma.callRequest.update({
    where: { id: row.id },
    data: { score: s.score, tier: s.tier, scoreReasons: s.reasons as object[] },
  });

  const settings = await getSettings();
  const first = row.name.split(/\s+/)[0];
  const times = row.slotAt ? bothTimes(row.slotAt, row.timeZone) : null;
  const fee = feeFor(row.country ?? "", settings.classFeeKes, settings.classFeeUsd);

  await sendNotification(
    `${TIER_LABEL[s.tier]} call request (${s.score}) — ${row.name} — ${row.interest}`,
    `${row.name} <${row.email}> · +${row.phone}\n` +
      `Country: ${row.country ? countryName(row.country) : "—"}\n` +
      (times ? `Wants: ${times.nairobi}${times.local ? `\n       (${times.local})` : ""}\n` : "") +
      `How: ${CALL_MODES[row.mode].label}\n` +
      `About: ${row.interest}\n` +
      (row.learnerName || row.learnerAge
        ? `Learner: ${[row.learnerName, row.learnerAge && `age ${row.learnerAge}`].filter(Boolean).join(", ")}\n`
        : "") +
      `Fee${fee ? ` (${fee.label})` : ""}: ${row.feeAnswer ? FEE_ANSWERS[row.feeAnswer as keyof typeof FEE_ANSWERS] : "—"}\n` +
      `Start: ${row.startWhen ? START_WHEN[row.startWhen as keyof typeof START_WHEN] : "—"}\n` +
      (row.notes ? `\nNotes: ${row.notes}\n` : "") +
      `\nScore ${s.score}/100:\n${s.reasons.map((r) => `  ${r.points >= 0 ? "+" : ""}${r.points}  ${r.label}`).join("\n")}\n` +
      (slotTaken ? `\n⚠ That time was taken by another call — offer them a new one.\n` : "") +
      `\nOpen it: /admin/calls/${row.id}`,
    row.email,
  );

  await sendMail(
    row.email,
    "Your call request is confirmed — Willary STEM Academy",
    `Hi ${first},\n\n` +
      (slotTaken
        ? `Thanks for confirming. Unfortunately the time you picked was just taken, so we'll contact you shortly with a new time.\n\n`
        : `Thanks for confirming! Your call request is in:\n\n` +
          (times ? `• When: ${times.local ?? times.nairobi}${times.local ? `\n         = ${times.nairobi}` : ""}\n` : "")) +
      `• How: ${CALL_MODES[row.mode].label}\n` +
      `• About: ${row.interest}\n\n` +
      `We'll send a final confirmation${row.mode === "ZOOM" ? " with the Zoom link" : ""} by email or WhatsApp, usually within a day.\n\n` +
      `Your reference: ${row.publicRef}\n\nNeed a different time? Just reply to this email.\n\n— ${settings.siteName} Academy`,
    settings.emailClasses || settings.email,
  );

  return slotTaken
    ? { status: "taken", message: "Confirmed — but your chosen time was just taken. We'll contact you with a new time shortly." }
    : { status: "ok", message: "Confirmed! We'll send the final details soon." };
}
