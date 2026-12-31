"use server";

import { confirmEmailLines } from "@/lib/email-verify";
import { emailProblem } from "@/lib/email-check";
import { spamReason } from "@/lib/spam";
import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import { z } from "zod";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { createLead } from "@/lib/inbox";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail, sendNotification } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { normalizeContactPhone } from "@/lib/phone";
import { type FormState, ok, fail } from "@/lib/form";
import { PROJECT_BUDGETS, PROJECT_KINDS, PROJECT_TIMELINES } from "@/lib/iot";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  phone: z.string().trim().max(30).optional().default(""),
  organisation: z.string().trim().max(160).optional().default(""),
  kind: z.string().trim().min(1, "Choose what you need built.").max(80),
  budget: z.string().trim().max(60).optional().default(""),
  timeline: z.string().trim().max(60).optional().default(""),
  message: z
    .string()
    .trim()
    .min(20, "Tell us a little more — what should it do, where, and for whom? (20+ characters)")
    .max(4000, "Keep it under 4,000 characters."),
});

function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

const pick = (list: readonly string[], v: string) => (list.includes(v) ? v : "");

export async function requestProject(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  if ((fd.get("hp_token") as string)?.trim()) return ok("Thank you!");
  const ip = await clientIp();
  if (!(await rateLimit(`project:${ip}`, { limit: 5, windowMs: 10 * 60_000 })).ok)
    return fail("Too many attempts. Please wait a few minutes and try again.");

  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;
  const badEmail = await emailProblem(d.email);
  if (badEmail) return fail("Please check the highlighted fields.", { email: badEmail });

  let phone: string | null = null;
  if (d.phone) {
    phone = normalizeContactPhone(d.phone);
    if (!phone) return fail("Please check the highlighted fields.", { phone: "Enter a valid phone number, or leave it empty" });
  }
  const kind = pick(PROJECT_KINDS, d.kind) || "Other";
  const budget = pick(PROJECT_BUDGETS, d.budget);
  const timeline = pick(PROJECT_TIMELINES, d.timeline);

  const ua = (await headers()).get("user-agent") ?? undefined;
  const spam = await spamReason(fd, d, ip);
  if (spam === "duplicate") return ok("Thank you!");
  const row = await prisma.submission.create({
    data: {
      ...(spam ? { status: "SPAM" as const } : {}),
      type: "PROJECT",
      name: d.name,
      email: d.email,
      phone,
      organisation: d.organisation || null,
      topic: kind,
      message: d.message,
      meta: { budget: budget || null, timeline: timeline || null, source: "iot", ...(spam ? { spam } : {}) },
      ip,
      userAgent: ua,
    },
  });

  if (spam) return ok("Thank you!");
  await createLead({
    source: "PROJECT",
    refId: row.id,
    name: d.name,
    organisation: d.organisation || null,
    email: d.email,
    phone,
    summary: kind,
    details: [
      d.organisation ? `Organisation: ${d.organisation}` : null,
      `Needs: ${kind}`,
      budget ? `Budget: ${budget}` : null,
      timeline ? `Timeline: ${timeline}` : null,
      "",
      d.message,
    ]
      .filter((l) => l !== null)
      .join("\n"),
  });
  const settings = await getSettings();
  const first = d.name.split(/\s+/)[0];
  await sendNotification(
    `Project enquiry — ${kind} — ${d.name}${d.organisation ? ` (${d.organisation})` : ""}`,
    `${d.name} <${d.email}>${phone ? ` · +${phone}` : ""}\n` +
      (d.organisation ? `Organisation: ${d.organisation}\n` : "") +
      `Needs: ${kind}\n` +
      (budget ? `Budget: ${budget}\n` : "") +
      (timeline ? `Timeline: ${timeline}\n` : "") +
      `\n${d.message}\n\nOpen in admin: /admin/submissions/${row.id}`,
    d.email,
  );
  await sendMail(
    d.email,
    "We got your project enquiry — Willary STEM Lab & IoT",
    `Hi ${first},\n\n` +
      `Thanks for telling us about your project (${kind}). We'll read it properly and get back to you, ` +
      `usually within two working days, with questions or next steps.\n\n` +
      `If you have photos, drawings or a spec, just reply to this email with them.\n\n` +
      `— ${settings.siteName} Lab & IoT` +
      (await confirmEmailLines(d.email, "project")),
    settings.emailProjects || settings.email,
  );

  return ok(
    `Thanks, ${first}! Your enquiry is in. We'll get back to you, usually within two working days. A copy is on its way to your email.`,
  );
}
