"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { CALL_MODES, formatNairobi, fromNairobiLocal } from "@/lib/academy";
import { guard, audit } from "./helpers";

function refresh(id: string) {
  revalidatePath("/admin/calls");
  revalidatePath(`/admin/calls/${id}`);
}

/** Set the agreed time (and Zoom link) and email it to the parent. */
export async function scheduleCall(id: string, fd: FormData): Promise<void> {
  const u = await guard("EDITOR");
  const at = fromNairobiLocal(String(fd.get("scheduledAt") ?? ""));
  if (!at) redirect(`/admin/calls/${id}?err=time`);
  const linkRaw = String(fd.get("meetingLink") ?? "").trim();
  const meetingLink = /^https?:\/\//i.test(linkRaw) ? linkRaw.slice(0, 500) : null;
  const note = String(fd.get("adminNote") ?? "").trim() || null;
  const notify = fd.get("notify") === "on";

  const row = await prisma.callRequest.update({
    where: { id },
    data: { status: "SCHEDULED", scheduledAt: at, meetingLink, adminNote: note },
  });
  await audit(u.id, "schedule", "CallRequest", id);

  if (notify) {
    const settings = await getSettings();
    const how =
      row.mode === "ZOOM"
        ? meetingLink
          ? `Join on Zoom: ${meetingLink}`
          : "We'll send the Zoom link shortly before the call."
        : row.mode === "PHONE"
          ? `We'll call you on +${row.phone}.`
          : `We'll WhatsApp-call you on +${row.phone}.`;
    await sendMail(
      row.email,
      `Your call is booked: ${formatNairobi(at)}`,
      `Hi ${row.name.split(/\s+/)[0]},\n\n` +
        `Your free call with Willary STEM Academy is booked for:\n\n` +
        `  ${formatNairobi(at)} (Nairobi time)\n` +
        `  ${CALL_MODES[row.mode].label}\n\n` +
        `${how}\n\n` +
        `Need a different time? Just reply to this email.\n\n— ${settings.siteName} Academy`,
      settings.emailClasses || settings.email,
    );
  }
  refresh(id);
  redirect(`/admin/calls/${id}?ok=${notify ? "sent" : "saved"}`);
}

export async function setCallStatus(id: string, status: "NEW" | "DONE" | "CANCELLED"): Promise<void> {
  const u = await guard("EDITOR");
  await prisma.callRequest.update({ where: { id }, data: { status } });
  await audit(u.id, `status:${status}`, "CallRequest", id);
  refresh(id);
}

export async function deleteCall(id: string): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.callRequest.delete({ where: { id } });
  await audit(u.id, "delete", "CallRequest", id);
  revalidatePath("/admin/calls");
  redirect("/admin/calls");
}
