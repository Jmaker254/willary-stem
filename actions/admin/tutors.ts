"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { newToken } from "@/lib/member-auth";
import { SITE_URL } from "@/lib/site";
import { getSettings } from "@/lib/content";
import { guard, audit, ok, fail, type FormState } from "./helpers";

const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export async function inviteTutor(_prev: FormState, fd: FormData): Promise<FormState> {
  const u = await guard("EDITOR");
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Enter a valid email."),
      name: z.string().trim().max(80).optional(),
    })
    .safeParse({ email: fd.get("email"), name: (fd.get("name") as string) || undefined });
  if (!parsed.success) {
    return fail("Check the email address.", { email: parsed.error.issues[0].message });
  }
  const { email, name } = parsed.data;

  const already = await prisma.member.findUnique({
    where: { email },
    include: { tutor: true },
  });
  if (already?.tutor?.active) return fail(`${email} is already an active tutor.`);

  const { token, tokenHash } = newToken();
  await prisma.tutorInvite.create({
    data: {
      email,
      name: name || null,
      tokenHash,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      invitedById: u.id,
    },
  });
  const link = `${SITE_URL}/teach/join?token=${token}`;
  const settings = await getSettings();
  await sendMail(
    email,
    "You're invited to teach on Willary STEM",
    `Hi${name ? ` ${name}` : ""},\n\n` +
      `${u.name} has invited you to teach on Willary STEM.\n\n` +
      `Accept the invitation and set up your tutor account here (link valid for 14 days):\n${link}\n\n` +
      `As a tutor you'll create your classes — recorded lessons or live sessions — and see your students and earnings. ` +
      `Willary STEM reviews each class before it goes live.\n\n` +
      `Questions? Reply to this email.\n\n— Willary STEM`,
    settings.emailClasses,
  );
  await audit(u.id, "invite", "TutorInvite", email);
  revalidatePath("/admin/tutors");
  return ok(`Invitation sent to ${email}. The link is valid for 14 days.`);
}

export async function revokeInvite(id: string): Promise<void> {
  const u = await guard("EDITOR");
  await prisma.tutorInvite.update({
    where: { id },
    data: { expiresAt: new Date(0) },
  });
  await audit(u.id, "revoke", "TutorInvite", id);
  revalidatePath("/admin/tutors");
}

export async function setTutorActive(id: string, active: boolean): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.tutorProfile.update({ where: { id }, data: { active } });
  await audit(u.id, active ? "activate" : "deactivate", "TutorProfile", id);
  revalidatePath("/admin/tutors");
}
