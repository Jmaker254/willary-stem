"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { guard, audit } from "./helpers";
import type { ApplicationStatus } from "@prisma/client";

const STATUSES: ApplicationStatus[] = ["NEW", "SHORTLISTED", "ACCEPTED", "REJECTED", "SPAM"];

function refresh(id?: string) {
  revalidatePath("/admin/applications");
  if (id) revalidatePath(`/admin/applications/${id}`);
  revalidatePath("/admin");
}

/** Change status without emailing anyone (e.g. shortlist, back to new, spam). */
export async function setApplicationStatus(id: string, status: ApplicationStatus): Promise<void> {
  const u = await guard("EDITOR");
  if (!STATUSES.includes(status)) return;
  await prisma.application.update({
    where: { id },
    data: { status, decidedAt: status === "ACCEPTED" || status === "REJECTED" ? new Date() : null },
  });
  await audit(u.id, `status:${status}`, "Application", id);
  refresh(id);
}

/**
 * Accept or decline an application, optionally emailing the applicant the
 * (editable) message from the detail page. WhatsApp is a separate wa.me link
 * on the page: it opens WhatsApp with the same message for the admin to send.
 */
export async function decideApplication(id: string, decision: "ACCEPTED" | "REJECTED", fd: FormData): Promise<void> {
  const u = await guard("EDITOR");
  const row = await prisma.application.findUnique({ where: { id }, include: { opening: { select: { title: true } } } });
  if (!row) return;
  const message = String(fd.get("message") ?? "").trim().slice(0, 5000);
  const send = fd.get("sendEmail") === "on" && message.length > 0;
  if (send) {
    const settings = await getSettings();
    await sendMail(
      row.email,
      decision === "ACCEPTED" ? `You've been selected: ${row.opening.title}` : `Your application: ${row.opening.title}`,
      message,
      settings.email,
    );
  }
  await prisma.application.update({
    where: { id },
    data: { status: decision, decidedAt: new Date(), ...(send ? { notifiedAt: new Date() } : {}) },
  });
  await audit(u.id, `${decision.toLowerCase()}${send ? "+email" : ""}`, "Application", id);
  refresh(id);
  redirect(`/admin/applications/${id}?done=${decision === "ACCEPTED" ? (send ? "accepted-emailed" : "accepted") : send ? "declined-emailed" : "declined"}`);
}

export async function deleteApplication(id: string): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.application.deleteMany({ where: { id } });
  await audit(u.id, "delete", "Application", id);
  refresh();
  redirect("/admin/applications");
}

/** The list's bulk bar: op = "delete" | "purge-spam" | a status. */
export async function bulkApplications(fd: FormData): Promise<void> {
  const op = String(fd.get("op") ?? "");
  const ids = [...new Set(fd.getAll("ids").map(String).filter(Boolean))].slice(0, 200);
  if (op === "purge-spam") {
    const u = await guard("ADMIN");
    const r = await prisma.application.deleteMany({ where: { status: "SPAM" } });
    await audit(u.id, `purge-spam:${r.count}`, "Application", "*");
  } else if (op === "delete") {
    if (!ids.length) return;
    const u = await guard("ADMIN");
    await prisma.application.deleteMany({ where: { id: { in: ids } } });
    await audit(u.id, `delete:${ids.length}`, "Application", ids.join(",").slice(0, 180));
  } else if ((STATUSES as string[]).includes(op)) {
    if (!ids.length) return;
    const u = await guard("EDITOR");
    await prisma.application.updateMany({ where: { id: { in: ids } }, data: { status: op as ApplicationStatus } });
    await audit(u.id, `status:${op}:${ids.length}`, "Application", ids.join(",").slice(0, 180));
  } else return;
  refresh();
}
