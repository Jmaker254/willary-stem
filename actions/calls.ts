"use server";

import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail, sendNotification } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { normalizeContactPhone } from "@/lib/phone";
import { type FormState, ok, fail } from "@/lib/form";
import { CALL_MODES, CALL_TIMES, formatNairobi } from "@/lib/academy";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  phone: z.string().trim().min(1, "Enter a phone or WhatsApp number.").max(30),
  learnerName: z.string().trim().max(120).optional().default(""),
  learnerAge: z.string().trim().max(40).optional().default(""),
  interest: z.string().trim().min(1, "Choose what you'd like to talk about.").max(120),
  mode: z.enum(["ZOOM", "PHONE", "WHATSAPP"], { message: "Choose how you'd like us to call." }),
  preferredDate: z.string().trim().optional().default(""),
  preferredTime: z.string().trim().max(60).optional().default(""),
  notes: z.string().trim().max(1000, "Keep it under 1,000 characters.").optional().default(""),
});

function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

/** "YYYY-MM-DD" → noon Nairobi time that day (so the date never shifts). */
function parseDay(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00+03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function requestCall(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  if ((fd.get("hp_token") as string)?.trim()) return ok("Thank you!");
  const ip = await clientIp();
  if (!(await rateLimit(`call:${ip}`, { limit: 5, windowMs: 10 * 60_000 })).ok)
    return fail("Too many attempts. Please wait a few minutes and try again.");

  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;

  const phone = normalizeContactPhone(d.phone);
  if (!phone) return fail("Please check the highlighted fields.", { phone: "Enter a valid phone number, e.g. 0712 345 678" });

  let preferredDate: Date | null = null;
  if (d.preferredDate) {
    preferredDate = parseDay(d.preferredDate);
    const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }) + "T00:00:00+03:00");
    if (!preferredDate || preferredDate < today)
      return fail("Please check the highlighted fields.", { preferredDate: "Pick today or a later date" });
    if (preferredDate.getTime() > today.getTime() + 90 * 86_400_000)
      return fail("Please check the highlighted fields.", { preferredDate: "Pick a date within the next 3 months" });
  }
  const preferredTime = (CALL_TIMES as readonly string[]).includes(d.preferredTime) ? d.preferredTime : "";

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
      preferredDate,
      preferredTime: preferredTime || null,
      notes: d.notes || null,
    },
  });

  const settings = await getSettings();
  const how = CALL_MODES[d.mode].label;
  const when =
    [preferredDate ? formatNairobi(preferredDate, false) : "", preferredTime].filter(Boolean).join(", ") ||
    "any time";
  const first = d.name.split(/\s+/)[0];

  await sendNotification(
    `Call request — ${d.name} — ${d.interest}`,
    `${d.name} <${d.email}> · +${phone}\n` +
      (d.learnerName || d.learnerAge
        ? `Learner: ${[d.learnerName, d.learnerAge && `age ${d.learnerAge}`].filter(Boolean).join(", ")}\n`
        : "") +
      `About: ${d.interest}\n` +
      `How: ${how}\n` +
      `Prefers: ${when}\n` +
      (d.notes ? `\nNotes: ${d.notes}\n` : "") +
      `\nSchedule it and send the time: /admin/calls/${row.id}`,
    d.email,
  );
  await sendMail(
    d.email,
    "We got your call request — Willary STEM Academy",
    `Hi ${first},\n\n` +
      `Thanks for booking a call with Willary STEM Academy. Here's what you asked for:\n\n` +
      `• About: ${d.interest}\n` +
      `• How: ${how}\n` +
      `• When: ${when} (Nairobi time)\n\n` +
      `We'll confirm the exact time by email or WhatsApp${d.mode === "ZOOM" ? " and send you the Zoom link" : ""}, usually within a day.\n\n` +
      `Your reference: ${publicRef}\n\n` +
      `If anything changes, just reply to this email.\n\n— ${settings.siteName} Academy`,
    settings.emailClasses || settings.email,
  );

  return ok(
    `Thanks, ${first}! Your call request is in (ref ${publicRef}). We'll confirm the exact time by email or WhatsApp, usually within a day.`,
  );
}
