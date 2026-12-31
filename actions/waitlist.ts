"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { emailProblem } from "@/lib/email-check";
import { isVerified, verifyLink } from "@/lib/email-verify";
import { spamReason } from "@/lib/spam";
import { sendMail, sendNotification } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { normalizeContactPhone } from "@/lib/phone";
import { type FormState, ok, fail } from "@/lib/form";
import { WAITLIST_EVENT, EVENT_LINE } from "@/lib/waitlist";
import { createLead } from "@/lib/inbox";

const schema = z.object({
  name: z.string().trim().min(3, "Enter your full name.").max(120),
  school: z.string().trim().min(3, "Enter the name of your school.").max(160),
  location: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(120).optional().default(""),
  phone: z.string().trim().min(7, "Enter your phone number.").max(30),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  learners: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => !v || (/^\d{1,4}$/.test(v) && Number(v) <= 2000), "Enter a number, e.g. 20."),
  message: z.string().trim().max(1500, "Keep it under 1,500 characters.").optional().default(""),
});

function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

const THANKS =
  "Thank you, you're on our list. Please check your email and tap the confirm link. We'll then call you to check your details and let you know if your place is confirmed.";

export async function joinTeacherWaitlist(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  if ((fd.get("hp_token") as string)?.trim()) return ok(THANKS);
  const ip = await clientIp();
  if (!(await rateLimit(`waitlist:${ip}`, { limit: 5, windowMs: 10 * 60_000 })).ok)
    return fail("Too many attempts. Please wait a few minutes and try again.");

  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;

  const phone = normalizeContactPhone(d.phone);
  if (!phone) return fail("Please check the highlighted fields.", { phone: "Enter a valid phone number, e.g. 0712 345 678." });
  const badEmail = await emailProblem(d.email);
  if (badEmail) return fail("Please check the highlighted fields.", { email: badEmail });

  // Bots and pranks are kept as SPAM for the record, with no emails either way.
  const spam = await spamReason(fd, { name: d.name, email: d.email, organisation: d.school, message: d.message || d.school }, ip);
  if (spam === "duplicate") return ok(THANKS);
  if (!spam) {
    const already = await prisma.teacherWaitlist.findFirst({
      where: { event: WAITLIST_EVENT, email: d.email, status: { in: ["PENDING", "CONFIRMED"] } },
      select: { status: true },
    });
    if (already)
      return ok(
        already.status === "CONFIRMED"
          ? "You're already confirmed on the teachers' waitlist. We'll be in touch with your invitation."
          : "We already have your details and will call you soon to confirm.",
      );
  }

  const ua = (await headers()).get("user-agent") ?? undefined;
  let id: string;
  try {
    const row = await prisma.teacherWaitlist.create({
      data: {
        event: WAITLIST_EVENT,
        name: d.name,
        school: d.school,
        location: d.location || null,
        role: d.role || null,
        phone,
        email: d.email,
        learners: d.learners ? Number(d.learners) : null,
        message: d.message,
        ...(spam ? { status: "SPAM" as const, spamReason: spam } : {}),
        ip,
        userAgent: ua,
      },
    });
    id = row.id;
  } catch (err) {
    console.error("[waitlist:error]", err);
    return fail("Something went wrong saving your details. Please try again.");
  }
  if (spam) return ok(THANKS);

  await sendNotification(
    `Teacher waitlist: ${d.name} (${d.school})`,
    [
      `${d.name} <${d.email}> · +${phone}`,
      `School: ${d.school}${d.location ? `, ${d.location}` : ""}`,
      d.role ? `Role: ${d.role}` : null,
      d.learners ? `Learners they might bring: ${d.learners}` : null,
      d.message ? `\n${d.message}` : null,
      "",
      "Call to check the school and number, then confirm or cancel:",
      `/admin/waitlist/${id}`,
    ]
      .filter((l) => l !== null)
      .join("\n"),
    d.email,
  );

  await createLead({
    source: "TEACHER_WAITLIST",
    refId: id,
    name: d.name,
    organisation: d.school,
    email: d.email,
    phone,
    summary: `Teacher at ${d.school}`,
    details: [
      `School: ${d.school}${d.location ? `, ${d.location}` : ""}`,
      d.role ? `Role: ${d.role}` : null,
      d.learners ? `Learners they might bring: ${d.learners}` : null,
      d.message ? `\n${d.message}` : null,
      "",
      "Call to check the school and number, then confirm or cancel on the waitlist entry.",
    ]
      .filter((l) => l !== null)
      .join("\n"),
  });

  if ((await rateLimit(`waitlist-ack:${d.email}`, { limit: 2, windowMs: 86_400_000 })).ok) {
    const settings = await getSettings();
    const confirmed = await isVerified(d.email);
    await sendMail(
      d.email,
      "Teachers' waitlist: please confirm your email — WRC 2027",
      [
        `Hi ${d.name.split(/\s+/)[0]},`,
        "",
        `Thank you for joining the teachers' waitlist for ${EVENT_LINE}.`,
        "",
        confirmed
          ? "Your email address is already confirmed, thank you."
          : `First, please confirm this is your email address (one click):\n${verifyLink(d.email, "teacher-waitlist")}`,
        "",
        `Next, someone from our team will call you on +${phone} to check your details. After that we'll let you know by email or WhatsApp whether your place is confirmed.`,
        "",
        "Places are limited, so if you can't come after all, please reply and let us know.",
        "",
        `— ${settings.siteName}`,
      ].join("\n"),
      settings.emailEvents || settings.email,
    );
  }
  return ok(THANKS);
}
