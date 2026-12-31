"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { getTeacherInvite, inviteMessage } from "@/lib/waitlist";
import { guard, guardRecord, audit } from "./helpers";
import { removeLeads, logLead } from "@/lib/inbox";
import type { WaitlistStatus } from "@prisma/client";

const STATUSES: WaitlistStatus[] = ["PENDING", "CONFIRMED", "CANCELLED", "SPAM"];

/** Mirrors a waitlist step onto its inbox lead (timeline line + stage). */
async function syncLead(refId: string, userId: string, line: string, stage: "CONTACTED" | "AGREED" | "CLOSED") {
  const lead = await prisma.lead.findUnique({ where: { source_refId: { source: "TEACHER_WAITLIST", refId } }, select: { id: true, stage: true } });
  if (!lead) return;
  await logLead(lead.id, userId, "waitlist", line);
  // Call checks only move a new lead on; a decision always sets the stage.
  if (stage !== "CONTACTED" || lead.stage === "NEW") await prisma.lead.update({ where: { id: lead.id }, data: { stage } });
  revalidatePath(`/admin/inbox/${lead.id}`);
}

function refresh(id?: string) {
  revalidatePath("/admin/waitlist");
  if (id) revalidatePath(`/admin/waitlist/${id}`);
  revalidatePath("/admin");
}

/** The checks from the phone call: school checked, number answered, notes. */
export async function saveWaitlistChecks(id: string, fd: FormData): Promise<void> {
  const u = await guardRecord("EDITOR", "TEACHER_WAITLIST", id);
  await prisma.teacherWaitlist.update({
    where: { id },
    data: {
      schoolChecked: fd.get("schoolChecked") === "on",
      phoneChecked: fd.get("phoneChecked") === "on",
      callNotes: String(fd.get("callNotes") ?? "").trim().slice(0, 4000),
    },
  });
  await audit(u.id, "checks", "TeacherWaitlist", id);
  await syncLead(id, u.id, [
    `Call checks saved: school ${fd.get("schoolChecked") === "on" ? "checked" : "not checked"}, phone ${fd.get("phoneChecked") === "on" ? "answered" : "not reached"}.`,
    String(fd.get("callNotes") ?? "").trim(),
  ].filter(Boolean).join("\n"), "CONTACTED");
  refresh(id);
  redirect(`/admin/waitlist/${id}?done=saved`);
}

/** Move without contacting the teacher (back to pending, or spam). */
export async function setWaitlistStatus(id: string, status: WaitlistStatus): Promise<void> {
  const u = await guardRecord("EDITOR", "TEACHER_WAITLIST", id);
  if (!STATUSES.includes(status)) return;
  await prisma.teacherWaitlist.update({
    where: { id },
    data: { status, decidedAt: status === "CONFIRMED" || status === "CANCELLED" ? new Date() : null },
  });
  await audit(u.id, `status:${status}`, "TeacherWaitlist", id);
  if (status === "SPAM") await removeLeads([id]);
  refresh(id);
}

/**
 * Confirm (on the waitlist) or cancel, optionally emailing the teacher the
 * editable message from the detail page. WhatsApp is a wa.me link on the page.
 */
export async function decideWaitlist(id: string, decision: "CONFIRMED" | "CANCELLED", fd: FormData): Promise<void> {
  const u = await guardRecord("EDITOR", "TEACHER_WAITLIST", id);
  const row = await prisma.teacherWaitlist.findUnique({ where: { id } });
  if (!row) return;
  const message = String(fd.get("message") ?? "").trim().slice(0, 5000);
  const send = fd.get("sendEmail") === "on" && message.length > 0;
  if (send) {
    const settings = await getSettings();
    await sendMail(
      row.email,
      decision === "CONFIRMED"
        ? "Your place on the teachers' waitlist is confirmed — WRC 2027"
        : "Teachers' waitlist — WRC 2027",
      message,
      settings.emailEvents || settings.email,
    );
  }
  // A confirmation message that carried the invitation link counts as sending the invitation.
  const invite = decision === "CONFIRMED" ? await getTeacherInvite() : null;
  const invited = send && !!invite && message.includes(invite.url);
  await prisma.teacherWaitlist.update({
    where: { id },
    data: {
      status: decision,
      decidedAt: new Date(),
      ...(send ? { notifiedAt: new Date() } : {}),
      ...(invited ? { invitedAt: new Date() } : {}),
    },
  });
  await audit(u.id, `${decision.toLowerCase()}${send ? "+email" : ""}`, "TeacherWaitlist", id);
  await syncLead(
    id,
    u.id,
    `${decision === "CONFIRMED" ? "Confirmed on the waitlist" : "Waitlist request cancelled"}${send ? " and emailed" : " (no email)"}.`,
    decision === "CONFIRMED" ? "AGREED" : "CLOSED",
  );
  refresh(id);
  const done = decision === "CONFIRMED" ? (send ? "confirmed-emailed" : "confirmed") : send ? "cancelled-emailed" : "cancelled";
  redirect(`/admin/waitlist/${id}?done=${done}`);
}

export async function deleteWaitlist(id: string): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.teacherWaitlist.deleteMany({ where: { id } });
  await removeLeads([id]);
  await audit(u.id, "delete", "TeacherWaitlist", id);
  refresh();
  redirect("/admin/waitlist");
}

/**
 * The list's bulk bar: op = "invite" (email the invitation to the ticked
 * confirmed teachers), "delete", "purge-spam", or a status.
 */
export async function bulkWaitlist(fd: FormData): Promise<void> {
  const op = String(fd.get("op") ?? "");
  const ids = [...new Set(fd.getAll("ids").map(String).filter(Boolean))].slice(0, 300);
  let note = "";
  if (op === "invite") {
    const u = await guard("EDITOR");
    const invite = await getTeacherInvite();
    if (!invite) redirect("/admin/waitlist?status=CONFIRMED&note=no-invite");
    const rows = await prisma.teacherWaitlist.findMany({ where: { id: { in: ids }, status: "CONFIRMED" } });
    const settings = await getSettings();
    let sent = 0;
    for (const r of rows) {
      try {
        await sendMail(r.email, "Your invitation — WRC 2027", inviteMessage(r.name, invite.url), settings.emailEvents || settings.email);
        await prisma.teacherWaitlist.update({ where: { id: r.id }, data: { invitedAt: new Date(), notifiedAt: new Date() } });
        sent++;
      } catch (err) {
        console.error("[waitlist:invite]", r.id, err);
      }
    }
    await audit(u.id, `invite:${sent}`, "TeacherWaitlist", ids.join(",").slice(0, 180));
    note = `invited-${sent}-of-${ids.length}`;
  } else if (op === "purge-spam") {
    const u = await guard("ADMIN");
    const r = await prisma.teacherWaitlist.deleteMany({ where: { status: "SPAM" } });
    await audit(u.id, `purge-spam:${r.count}`, "TeacherWaitlist", "*");
  } else if (op === "delete") {
    if (!ids.length) return;
    const u = await guard("ADMIN");
    await prisma.teacherWaitlist.deleteMany({ where: { id: { in: ids } } });
    await removeLeads(ids);
    await audit(u.id, `delete:${ids.length}`, "TeacherWaitlist", ids.join(",").slice(0, 180));
  } else if (op === "SPAM" || op === "PENDING") {
    if (!ids.length) return;
    const u = await guard("EDITOR");
    await prisma.teacherWaitlist.updateMany({ where: { id: { in: ids } }, data: { status: op } });
    if (op === "SPAM") await removeLeads(ids);
    await audit(u.id, `status:${op}:${ids.length}`, "TeacherWaitlist", ids.join(",").slice(0, 180));
  } else return;
  refresh();
  if (note) redirect(`/admin/waitlist?status=CONFIRMED&note=${note}`);
}
