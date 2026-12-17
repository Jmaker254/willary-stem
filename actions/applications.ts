"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { emailProblem } from "@/lib/email-check";
import { confirmEmailLines } from "@/lib/email-verify";
import { spamReason } from "@/lib/spam";
import { sendMail, sendNotification } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { normalizeContactPhone } from "@/lib/phone";
import { type FormState, ok, fail } from "@/lib/form";
import { STAGE_LABEL, FILE_MAX_BYTES, FILES_MAX_TOTAL, attachmentType, KIND_LABEL } from "@/lib/join";

const schema = z.object({
  openingId: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  phone: z.string().trim().min(7, "Enter your phone number.").max(30),
  stage: z.string().refine((v) => v in STAGE_LABEL, "Choose one."),
  institution: z.string().trim().max(160).optional().default(""),
  field: z.string().trim().max(160).optional().default(""),
  skills: z
    .string()
    .trim()
    .min(20, "Tell us a little about your skills (20+ characters).")
    .max(3000, "Keep it under 3,000 characters."),
  message: z.string().trim().max(3000, "Keep it under 3,000 characters.").optional().default(""),
  availability: z.string().trim().max(200).optional().default(""),
  link: z
    .string()
    .trim()
    .max(300)
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Paste a full link starting with https://"),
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
  "Thank you, your application has been received. We'll review it and get back to you by email or WhatsApp.";

/** Reads one optional attachment from the form. Returns null (none), the file, or an error message. */
async function readFile(fd: FormData, key: string) {
  const f = fd.get(key);
  if (!(f instanceof File) || f.size === 0) return null;
  if (f.size > FILE_MAX_BYTES) return "That file is over 3 MB. Please send a smaller copy (a PDF or a photo).";
  const buf = Buffer.from(await f.arrayBuffer());
  const mime = attachmentType(f.name, buf.subarray(0, 16));
  if (!mime) return "Send a PDF, Word document, or a JPG/PNG photo.";
  return { fileName: f.name.slice(-150), mimeType: mime, size: f.size, data: buf };
}

export async function applyForOpening(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  if ((fd.get("hp_token") as string)?.trim()) return ok(THANKS);
  const ip = await clientIp();
  if (!(await rateLimit(`apply:${ip}`, { limit: 5, windowMs: 10 * 60_000 })).ok)
    return fail("Too many attempts. Please wait a few minutes and try again.");

  const parsed = schema.safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;

  const opening = await prisma.opening.findFirst({ where: { id: d.openingId, published: true } });
  if (!opening || opening.status !== "OPEN") return fail("Sorry, this role is no longer taking applications.");

  const phone = normalizeContactPhone(d.phone);
  if (!phone) return fail("Please check the highlighted fields.", { phone: "Enter a valid phone number." });
  const badEmail = await emailProblem(d.email);
  if (badEmail) return fail("Please check the highlighted fields.", { email: badEmail });

  const cert = opening.certification === "NONE" ? null : await readFile(fd, "certificate");
  if (typeof cert === "string") return fail("Please check the highlighted fields.", { certificate: cert });
  if (opening.certification === "REQUIRED" && !cert)
    return fail("Please check the highlighted fields.", {
      certificate: `Please attach your certificate${opening.certNote ? ` (${opening.certNote})` : ""}.`,
    });
  const cv = await readFile(fd, "cv");
  if (typeof cv === "string") return fail("Please check the highlighted fields.", { cv });
  if ((cert?.size ?? 0) + (cv?.size ?? 0) > FILES_MAX_TOTAL)
    return fail("Please check the highlighted fields.", { cv: "Together your files are too big. Keep them under 3.5 MB in total." });

  // Bots and pranks are saved as SPAM for the record, with no emails either way.
  const spam = await spamReason(fd, { name: d.name, email: d.email, organisation: d.institution, message: d.skills }, ip);
  if (spam === "duplicate") return ok(THANKS);
  if (!spam) {
    const again = await prisma.application.count({
      where: { openingId: opening.id, email: d.email, createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
    });
    if (again > 0) return ok("We already have your application for this role. We'll be in touch soon.");
  }

  const ua = (await headers()).get("user-agent") ?? undefined;
  let id: string;
  try {
    const row = await prisma.application.create({
      data: {
        openingId: opening.id,
        name: d.name,
        email: d.email,
        phone,
        stage: d.stage,
        institution: d.institution || null,
        field: d.field || null,
        skills: d.skills,
        message: d.message,
        availability: d.availability || null,
        link: d.link || null,
        ...(spam ? { status: "SPAM" as const, spamReason: spam } : {}),
        ip,
        userAgent: ua,
        files: {
          create: [
            ...(cert ? [{ kind: "certificate", ...cert }] : []),
            ...(cv ? [{ kind: "cv", ...cv }] : []),
          ],
        },
      },
    });
    id = row.id;
  } catch (err) {
    console.error("[apply:error]", err);
    return fail("Something went wrong saving your application. Please try again.");
  }
  if (spam) return ok(THANKS);

  await sendNotification(
    `New application: ${opening.title} — ${d.name}`,
    [
      `${d.name} <${d.email}> · ${phone}`,
      `Role: ${opening.title} (${KIND_LABEL[opening.kind]})`,
      `${STAGE_LABEL[d.stage]}${d.institution ? ` · ${d.institution}` : ""}${d.field ? ` · ${d.field}` : ""}`,
      cert ? "Certificate attached" : null,
      cv ? "CV attached" : null,
      "",
      d.skills,
      "",
      `Open in admin: /admin/applications/${id}`,
    ]
      .filter((l) => l !== null)
      .join("\n"),
    d.email,
  );
  if ((await rateLimit(`apply-ack:${d.email}`, { limit: 2, windowMs: 86_400_000 })).ok) {
    const settings = await getSettings();
    await sendMail(
      d.email,
      `We got your application: ${opening.title}`,
      `Hi ${d.name.split(/\s+/)[0]},\n\nThank you for applying for "${opening.title}" at Willary STEM. We've received your application and will review it soon. If you're shortlisted, we'll contact you by email or WhatsApp.\n\n— ${settings.siteName}` +
        (await confirmEmailLines(d.email, "application")),
      settings.email,
    );
  }
  return ok(THANKS);
}
