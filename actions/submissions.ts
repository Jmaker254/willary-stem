"use server";

import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import { prisma } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail, sendNotification } from "@/lib/email";
import { emailProblem } from "@/lib/email-check";
import { spamReason } from "@/lib/spam";
import { confirmEmailLines } from "@/lib/email-verify";
import { createLead } from "@/lib/inbox";
import { getSettings } from "@/lib/content";
import { headers } from "next/headers";
import { type FormState, ok, fail } from "@/lib/form";
import {
  contactSchema,
  partnerSchema,
  wrcSchoolSchema,
  WRC_CATEGORIES,
  flattenFieldErrors,
} from "@/lib/validators";
import type { SubmissionType } from "@prisma/client";
import { z } from "zod";

const THANKS = "Thanks — your message has been received. We'll reply soon.";

/** Extra fields for forms that store more than name/email/message. */
type Shape = (data: Record<string, string | undefined>, fd: FormData) => {
  message: string;
  topic?: string | null;
  phone?: string | null;
  meta?: Record<string, unknown>;
};

async function handle<T extends z.ZodTypeAny>(
  schema: T,
  type: SubmissionType,
  formData: FormData,
  shape?: Shape,
  thanks = THANKS,
): Promise<FormState> {
  if (!(await verifyHuman(formData))) return fail(HUMAN_FAIL);
  // Honeypot: real users never fill this.
  if ((formData.get("hp_token") as string)?.trim()) return ok(THANKS);

  const ip = await clientIp();
  const rl = (await rateLimit(`submit:${ip}`, { limit: 6, windowMs: 60_000 }));
  if (!rl.ok) return fail(`Too many messages. Try again in ${rl.retryAfter}s.`);

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return fail("Please check the highlighted fields.", flattenFieldErrors(parsed.error));
  }
  const data = parsed.data as Record<string, string | undefined>;
  const badEmail = await emailProblem(data.email ?? "");
  if (badEmail) return fail("Please check the highlighted fields.", { email: badEmail });

  const ua = (await headers()).get("user-agent") ?? undefined;
  // Pranks and bots: kept as SPAM for the record, no emails either way.
  const extra = shape?.(data, formData);
  const spam = await spamReason(formData, { ...data, message: extra?.message ?? data.message }, ip);
  if (spam === "duplicate") return ok(thanks);

  try {
    const meta = { ...(extra?.meta ?? {}), ...(spam ? { spam } : {}) };
    const row = await prisma.submission.create({
      data: {
        ...(spam ? { status: "SPAM" as const } : {}),
        ...(Object.keys(meta).length ? { meta } : {}),
        type,
        name: data.name!,
        email: data.email!,
        organisation: data.organisation ?? null,
        phone: extra?.phone ?? null,
        topic: extra?.topic ?? data.topic ?? null,
        message: extra?.message ?? data.message!,
        ip,
        userAgent: ua,
      },
    });
    if (spam) return ok(thanks);
    const lines = [
      `${row.name} <${row.email}>`,
      row.organisation ? `Org: ${row.organisation}` : null,
      row.phone ? `Phone: ${row.phone}` : null,
      row.topic ? `Topic: ${row.topic}` : null,
      "",
      row.message,
      "",
      `Open in admin: /admin/submissions/${row.id}`,
    ].filter((l) => l !== null);
    await sendNotification(
      `New ${type} submission — ${row.name}`,
      lines.join("\n"),
      row.email,
    );
    await createLead({
      source: type,
      refId: row.id,
      name: row.name,
      organisation: row.organisation,
      email: row.email,
      phone: row.phone,
      summary: row.topic || row.message.split("\n")[0].slice(0, 120),
      details: lines.filter((l) => !String(l).startsWith("Open in admin")).join("\n").trim(),
    });
    // A short "we got it" with a confirm-your-email link — at most one a day per address.
    if ((await rateLimit(`submit-ack:${row.email.toLowerCase()}`, { limit: 1, windowMs: 24 * 60 * 60_000 })).ok) {
      const settings = await getSettings();
      await sendMail(
        row.email,
        "We got your message — Willary STEM",
        `Hi ${row.name.split(/\s+/)[0]},\n\nThanks for getting in touch with Willary STEM. We've received your message and will reply soon.\n\n— ${settings.siteName}` +
          (await confirmEmailLines(row.email, type.toLowerCase())),
        settings.email,
      );
    }
  } catch (err) {
    console.error("[submission:error]", err);
    return fail("Something went wrong saving your message. Please try again.");
  }

  return ok(thanks);
}

/** WRC 2027 "Register your school": saved as a WRC_SCHOOL submission. */
export async function submitWrcSchool(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return handle(
    wrcSchoolSchema,
    "WRC_SCHOOL",
    formData,
    (d, fd) => {
      const cats = fd.getAll("categories").map(String).filter((c) => (WRC_CATEGORIES as readonly string[]).includes(c));
      const lines = [
        `School: ${d.organisation}`,
        d.location ? `Location: ${d.location}` : null,
        `Curriculum: ${d.curriculum} · Level: ${d.level}`,
        `Teams: ${d.teams} · Learners: ${d.learners}`,
        `Categories: ${cats.length ? cats.join(", ") : "not sure yet"}`,
        `Contact: ${d.name}${d.role ? ` (${d.role})` : ""} · ${d.phone}`,
        d.message ? `\nNotes: ${d.message}` : null,
      ].filter(Boolean);
      return {
        message: lines.join("\n"),
        topic: "WRC 2027 school registration",
        phone: d.phone ?? null,
        meta: {
          event: "wrc-2027",
          role: d.role ?? null,
          location: d.location ?? null,
          curriculum: d.curriculum,
          level: d.level,
          teams: Number(d.teams),
          learners: Number(d.learners),
          categories: cats,
        },
      };
    },
    "Thank you, your school is registered for WRC 2027. We'll contact you with the next steps and payment details.",
  );
}

export async function submitContact(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return handle(contactSchema, "CONTACT", formData);
}

export async function submitPartner(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return handle(partnerSchema, "PARTNER", formData);
}

export async function submitBuildFestEnquiry(
  _prev: FormState,
  _formData: FormData,
): Promise<FormState> {
  // BuildFest 2026 was cancelled; the page no longer shows this form.
  return fail("BuildFest 2026 has been cancelled, so we are no longer taking enquiries for it. Please use the contact form instead.");
}
