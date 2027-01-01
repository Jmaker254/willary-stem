import "server-only";
import { createHash } from "node:crypto";
import type { SubmissionType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { FORMS } from "@/lib/nina-knowledge";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { emailProblem } from "@/lib/email-check";
import { normalizeContactPhone } from "@/lib/phone";
import { sendMail, sendNotification } from "@/lib/email";
import { confirmEmailLines } from "@/lib/email-verify";
import { createLead } from "@/lib/inbox";
import { getSettings } from "@/lib/content";
import { WAITLIST_EVENT } from "@/lib/waitlist";

/** What ninaTurn hands over when a visitor says "Yes, send it". */
export type NinaEntry = {
  form: string;
  title: string;
  data: Record<string, string | number>;
  key: string;
  at: string;
};

type Field = { id: string; label: string };

// Forms with an existing home keep it (the same admin pages and inbox team); the rest are General enquiries.
const TYPE: Record<string, SubmissionType> = { school: "WRC_SCHOOL", partner: "PARTNER", quote: "PROJECT" };
const SKIP_IN_MESSAGE = new Set(["name", "email", "phone"]);
// 20 days: the longest window the rate-limit table can hold.
const DEDUPE_MS = 20 * 86_400_000;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Saves a sign-up collected in Nina's chat. Returns "saved", "duplicate",
 * "bad-email:<reason>" (Nina asks for the email again) or "error".
 */
export async function saveNinaEntry(e: NinaEntry, ip: string, ua?: string): Promise<string> {
  const form = (FORMS as Record<string, { title: string; fields: Field[] }>)[e.form];
  if (!form || !e.data || typeof e.key !== "string") return "error";
  const d = e.data;
  const str = (k: string) => String(d[k] ?? "").trim();

  const name = str("name").slice(0, 120);
  const email = str("email").toLowerCase().slice(0, 200);
  const phone = normalizeContactPhone(str("phone"));
  if (!name || !email || !phone) return "error";
  const bad = await emailProblem(email);
  if (bad) return `bad-email:${bad}`;

  const limits = await Promise.all([
    rateLimit(`nina-form:${ip}`, { limit: 4, windowMs: 60 * 60_000 }),
    rateLimit(`nina-form-day:${ip}`, { limit: 10, windowMs: 86_400_000 }),
  ]);
  if (limits.some((l) => !l.ok)) return "error";

  // The same person sending the same request twice (or double-tapping) gets through once.
  const dedupe = `nina-entry:${createHash("sha256").update(e.key).digest("hex").slice(0, 40)}`;
  if (!(await rateLimit(dedupe, { limit: 1, windowMs: DEDUPE_MS })).ok) return "duplicate";

  const title = cap(form.title);
  const lines = form.fields
    .filter((f) => !SKIP_IN_MESSAGE.has(f.id) && d[f.id] !== undefined && d[f.id] !== "")
    .map((f) => `${f.label}: ${d[f.id]}`);
  const details = [`Sent through Nina's chat on the website: ${form.title}.`, "", ...lines].join("\n");
  const organisation = (str("school") || str("organisation") || (e.form === "nina" ? str("event") : "")).slice(0, 200) || null;

  try {
    let source: string;
    let refId: string;
    let adminPath: string;

    if (e.form === "teacher") {
      const already = await prisma.teacherWaitlist.findFirst({
        where: { event: WAITLIST_EVENT, email, status: { in: ["PENDING", "CONFIRMED"] } },
        select: { id: true },
      });
      if (already) return "duplicate";
      const learners = Number(d.learners);
      const row = await prisma.teacherWaitlist.create({
        data: {
          event: WAITLIST_EVENT,
          name,
          school: str("school").slice(0, 160),
          location: str("town").slice(0, 120) || null,
          role: str("role").slice(0, 120) || null,
          phone,
          email,
          learners: Number.isFinite(learners) && str("learners") ? learners : null,
          message: [str("notes"), "(Sent through Nina's chat.)"].filter(Boolean).join("\n\n").slice(0, 1500),
          ip,
          userAgent: ua,
        },
      });
      source = "TEACHER_WAITLIST";
      refId = row.id;
      adminPath = `/admin/waitlist/${row.id}`;
    } else {
      const type = TYPE[e.form] ?? "GENERAL";
      const meta: Record<string, unknown> = { via: "nina-chat", form: e.form, ...d };
      if (e.form === "school") {
        Object.assign(meta, {
          event: "wrc-2027",
          location: str("town") || null,
          categories: str("categories") ? str("categories").split(", ") : [],
        });
      }
      const row = await prisma.submission.create({
        data: {
          type,
          name,
          email,
          organisation,
          phone,
          topic: `Nina chat: ${form.title}`.slice(0, 200),
          message: details,
          meta: meta as never,
          ip,
          userAgent: ua,
        },
      });
      source = type;
      refId = row.id;
      adminPath = `/admin/submissions/${row.id}`;
    }

    await sendNotification(
      `Nina chat: ${title} — ${name}`,
      [`${name} <${email}> · +${phone}`, organisation ? `Org: ${organisation}` : null, "", details, "", `Open in admin: ${adminPath}`]
        .filter((l) => l !== null)
        .join("\n"),
      email,
    );
    await createLead({
      source,
      refId,
      name,
      organisation,
      email,
      phone,
      summary: `${title}${organisation ? ` · ${organisation}` : ""}`,
      details,
    });
    if ((await rateLimit(`submit-ack:${email}`, { limit: 1, windowMs: 86_400_000 })).ok) {
      const settings = await getSettings();
      await sendMail(
        email,
        "We got your details — Willary STEM",
        `Hi ${name.split(/\s+/)[0]},\n\nThanks for sending your ${form.title} through Nina on our website. The team has your details and will be in touch soon.\n\n— ${settings.siteName}` +
          (await confirmEmailLines(email, `nina-${e.form}`)),
        settings.email,
      );
    }
    return "saved";
  } catch (err) {
    console.error("[nina-save:error]", err);
    // Let them try again: the dedupe key only counts once something is saved.
    await resetRateLimit(dedupe);
    return "error";
  }
}
