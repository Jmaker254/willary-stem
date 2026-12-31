"use server";

import { rateLimit } from "@/lib/rate-limit";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { guard, audit, ok, fail, type FormState } from "./helpers";
import {
  SubmissionStatus,
  RegistrationStatus,
  SubscriberStatus,
  BookingStatus,
} from "@prisma/client";
import { SITE_URL } from "@/lib/site";
import { removeLeads } from "@/lib/inbox";
import { accessEmailLines, grantLearnerAccess } from "@/lib/learn";

export async function setSubmissionStatus(
  id: string,
  status: SubmissionStatus,
): Promise<void> {
  const u = await guard("EDITOR");
  await prisma.submission.update({ where: { id }, data: { status } });
  if (status === "SPAM") await removeLeads([id]);
  await audit(u.id, `status:${status}`, "Submission", id);
  revalidatePath("/admin/submissions");
  revalidatePath(`/admin/submissions/${id}`);
  revalidatePath("/admin");
}

export async function setRegistrationStatus(
  id: string,
  status: RegistrationStatus,
): Promise<void> {
  const u = await guard("EDITOR");
  await prisma.eventRegistration.update({ where: { id }, data: { status } });
  await audit(u.id, `status:${status}`, "EventRegistration", id);
  revalidatePath("/admin/registrations");
  revalidatePath("/admin");
}

const BOOKING_STATUSES = new Set(Object.values(BookingStatus));

/** Bound to a <select name="status"> + hidden id in a single form — the "move to" dropdown. */
export async function moveCohortBookingStatus(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !BOOKING_STATUSES.has(status as BookingStatus)) return;

  // Confirming/rejecting always needs the timestamp + customer email + (on
  // confirm) the WhatsApp group link — run that full flow even when the admin
  // used this generic dropdown rather than the dedicated button, so the
  // public status page and the customer are updated consistently either way.
  if (status === "CONFIRMED") return confirmClassPayment(id);
  if (status === "REJECTED") return rejectClassPayment(id);

  const u = await guard("EDITOR");
  await prisma.cohortBooking.update({
    where: { id },
    data: { status: status as BookingStatus },
  });
  await audit(u.id, `status:${status}`, "CohortBooking", id);
  revalidatePath("/admin/cohort-bookings");
  revalidatePath(`/admin/cohort-bookings/${id}`);
  revalidatePath("/admin");
}

/** A one-off custom email to a booking's contact, sent from the admin detail page. */
export async function sendBookingEmail(
  id: string,
  formData: FormData,
): Promise<void> {
  const u = await guard("EDITOR");
  const subject = String(formData.get("subject") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  if (!subject || !message) return;

  const row = await prisma.cohortBooking.findUnique({ where: { id } });
  if (!row) return;

  await sendMail(row.email, subject, message, (await getSettings()).emailClasses);
  await audit(u.id, "send-email", "CohortBooking", id);
  revalidatePath(`/admin/cohort-bookings/${id}`);
  redirect(`/admin/cohort-bookings/${id}?emailed=1`);
}

export async function deleteCohortBooking(id: string): Promise<void> {
  const u = await guard("EDITOR");
  await prisma.cohortBooking.delete({ where: { id } });
  await audit(u.id, "delete", "CohortBooking", id);
  revalidatePath("/admin/cohort-bookings");
  redirect("/admin/cohort-bookings");
}

function revalidateBooking(id: string, publicRef: string | null) {
  revalidatePath("/admin/cohort-bookings");
  revalidatePath(`/admin/cohort-bookings/${id}`);
  revalidatePath("/admin");
  revalidatePath("/academy");
  if (publicRef) revalidatePath(`/booking/${publicRef}`);
}

export async function confirmClassPayment(id: string): Promise<void> {
  const u = await guard("EDITOR");
  const row = await prisma.cohortBooking.update({
    where: { id },
    data: { status: "CONFIRMED", confirmedAt: new Date() },
    include: { cohort: true },
  });
  await audit(u.id, "confirm-payment", "CohortBooking", id);

  // Link the booking to a learner account so they can open the class materials.
  let access = "";
  try {
    const a = await grantLearnerAccess(row.id);
    if (a) access = `\n${accessEmailLines(a)}`;
  } catch (e) {
    console.error("[confirm] learner access failed", e);
  }

  const ref = `CLS-${row.id.slice(-6).toUpperCase()}`;
  await sendMail(
    row.email,
    `Payment confirmed — ${row.cohort.title}`,
    `Hi ${row.name},\n\n` +
      `Your payment is confirmed and your place in "${row.cohort.title}" is booked.\n\n` +
      `  ${row.cohort.startText}\n` +
      `  ${row.cohort.scheduleText}\n` +
      `${row.cohort.location ? `  ${row.cohort.location}\n` : ""}` +
      `\nBooking reference: ${ref}\n` +
      `Status page: ${SITE_URL}/booking/${row.publicRef ?? ""}\n` +
      `${row.cohort.whatsappGroupUrl ? `\nJoin the class WhatsApp group: ${row.cohort.whatsappGroupUrl}\n` : ""}` +
      access +
      `\nWe'll send joining details before the start date.\n\n— Willary STEM`,
      (await getSettings()).emailClasses,
    );

  revalidateBooking(id, row.publicRef);
  redirect(`/admin/cohort-bookings/${id}?confirmed=1`);
}

export async function rejectClassPayment(id: string): Promise<void> {
  const u = await guard("EDITOR");
  const row = await prisma.cohortBooking.update({
    where: { id },
    data: { status: "REJECTED" },
    include: { cohort: true },
  });
  await audit(u.id, "reject-payment", "CohortBooking", id);

  const ref = `CLS-${row.id.slice(-6).toUpperCase()}`;
  await sendMail(
    row.email,
    `We couldn't confirm your payment — ${row.cohort.title}`,
    `Hi ${row.name},\n\n` +
      `We weren't able to match the M-Pesa details you sent for "${row.cohort.title}" ` +
      `to a payment on our statement.\n\n` +
      `Please reply to this email with your full M-Pesa confirmation message and ` +
      `your reference (${ref}) and we'll sort it out.\n\n— Willary STEM`,
      (await getSettings()).emailClasses,
    );

  revalidateBooking(id, row.publicRef);
  redirect(`/admin/cohort-bookings/${id}?rejected=1`);
}

export async function setSubscriberStatus(
  id: string,
  status: SubscriberStatus,
): Promise<void> {
  const u = await guard("EDITOR");
  const data =
    status === "UNSUBSCRIBED"
      ? { status, unsubscribedAt: new Date() }
      : status === "ACTIVE"
        ? { status, confirmedAt: new Date() }
        : { status };
  await prisma.subscriber.update({ where: { id }, data });
  await audit(u.id, `status:${status}`, "Subscriber", id);
  revalidatePath("/admin/subscribers");
  revalidatePath("/admin");
}

export async function addSubscriber(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim() || null;
  const tags = String(formData.get("tags") ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email.");

  try {
    await prisma.subscriber.upsert({
      where: { email },
      update: { name: name ?? undefined, tags, status: "ACTIVE", confirmedAt: new Date() },
      create: {
        email,
        name: name ?? undefined,
        tags,
        source: "admin",
        status: "ACTIVE",
        confirmedAt: new Date(),
        token: crypto.randomBytes(24).toString("hex"),
      },
    });
  } catch (e) {
    console.error(e);
    return fail("Could not add subscriber.");
  }
  revalidatePath("/admin/subscribers");
  return ok(`${email} added.`);
}

/**
 * Removes every sign-up whose owner never confirmed their email (bots and
 * typos). Keeps people staff added by hand.
 */
export async function removeUnconfirmedSubscribers(): Promise<void> {
  const u = await guard("EDITOR");
  const subs = await prisma.subscriber.findMany({ where: { OR: [{ source: null }, { source: { not: "admin" } }] }, select: { id: true, email: true } });
  const ok = await prisma.verifiedEmail.findMany({ where: { email: { in: subs.map((s) => s.email.toLowerCase()) } }, select: { email: true } });
  const keep = new Set(ok.map((v) => v.email));
  const ids = subs.filter((s) => !keep.has(s.email.toLowerCase())).map((s) => s.id);
  if (ids.length) {
    await prisma.subscriber.deleteMany({ where: { id: { in: ids } } });
    await audit(u.id, `remove-unconfirmed:${ids.length}`, "Subscriber", "bulk");
  }
  revalidatePath("/admin/subscribers");
  redirect(`/admin/subscribers?removed=${ids.length}`);
}

/** Emails one subscriber the confirm link (at most once a day per address). */
export async function resendSubscriberConfirm(id: string): Promise<void> {
  const u = await guard("EDITOR");
  const sub = await prisma.subscriber.findUnique({ where: { id } });
  if (!sub) redirect("/admin/subscribers");
  if (!(await rateLimit(`news-mail:${sub.email.toLowerCase()}`, { limit: 1, windowMs: 24 * 60 * 60_000 })).ok)
    redirect("/admin/subscribers?sent=wait");
  const settings = await getSettings();
  await sendMail(
    sub.email,
    "Please confirm your Willary STEM subscription",
    `Hi${sub.name ? ` ${sub.name}` : ""},\n\nYou're on the Willary STEM mailing list. Please confirm it's really you, so we can keep sending you news:\n${SITE_URL}/newsletter/confirm?token=${sub.token}\n\nIf you didn't sign up, ignore this email and we'll remove you.\n\n— ${settings.siteName}`,
    settings.email,
  );
  await audit(u.id, "send-confirm-link", "Subscriber", id);
  redirect("/admin/subscribers?sent=1");
}

export async function deleteSubscriber(id: string): Promise<void> {
  await guard("EDITOR");
  await prisma.subscriber.delete({ where: { id } });
  revalidatePath("/admin/subscribers");
}

/* ---------- Deleting / bulk actions on submissions and registrations ---------- */

const MAX_BULK = 200;
function idsFrom(formData: FormData): string[] {
  return [...new Set(formData.getAll("ids").map(String).filter(Boolean))].slice(0, MAX_BULK);
}

/**
 * The submissions list's bulk bar. op = "delete" | "purge-spam" | a status.
 * Deleting is permanent, so it needs an ADMIN; status changes need an EDITOR.
 */
export async function bulkSubmissions(formData: FormData): Promise<void> {
  const op = String(formData.get("op") ?? "");
  const ids = idsFrom(formData);
  if (op === "purge-spam") {
    const u = await guard("ADMIN");
    const r = await prisma.submission.deleteMany({ where: { status: "SPAM" } });
    await audit(u.id, `purge-spam:${r.count}`, "Submission", "*");
  } else if (op === "delete") {
    if (!ids.length) return;
    const u = await guard("ADMIN");
    await prisma.submission.deleteMany({ where: { id: { in: ids } } });
    await removeLeads(ids);
    await audit(u.id, `delete:${ids.length}`, "Submission", ids.join(",").slice(0, 180));
  } else if ((Object.values(SubmissionStatus) as string[]).includes(op)) {
    if (!ids.length) return;
    const u = await guard("EDITOR");
    await prisma.submission.updateMany({ where: { id: { in: ids } }, data: { status: op as SubmissionStatus } });
    if (op === "SPAM") await removeLeads(ids);
    await audit(u.id, `status:${op}:${ids.length}`, "Submission", ids.join(",").slice(0, 180));
  } else return;
  revalidatePath("/admin/submissions");
  revalidatePath("/admin");
}

export async function deleteSubmission(id: string): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.submission.deleteMany({ where: { id } });
  await removeLeads([id]);
  await audit(u.id, "delete", "Submission", id);
  revalidatePath("/admin/submissions");
  revalidatePath("/admin");
  redirect("/admin/submissions");
}

/** Registrations with a PAID payment are kept: that's a money record. */
export async function bulkRegistrations(formData: FormData): Promise<void> {
  const op = String(formData.get("op") ?? "");
  const ids = idsFrom(formData);
  if (!ids.length) return;
  if (op === "delete") {
    const u = await guard("ADMIN");
    const r = await prisma.eventRegistration.deleteMany({
      where: { id: { in: ids }, payments: { none: { status: "PAID" } } },
    });
    await audit(u.id, `delete:${r.count}`, "EventRegistration", ids.join(",").slice(0, 180));
  } else if ((Object.values(RegistrationStatus) as string[]).includes(op)) {
    const u = await guard("EDITOR");
    await prisma.eventRegistration.updateMany({ where: { id: { in: ids } }, data: { status: op as RegistrationStatus } });
    await audit(u.id, `status:${op}:${ids.length}`, "EventRegistration", ids.join(",").slice(0, 180));
  } else return;
  revalidatePath("/admin/registrations");
  revalidatePath("/admin");
}
