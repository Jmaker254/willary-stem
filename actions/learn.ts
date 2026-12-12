"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail, sendNotification } from "@/lib/email";
import { type FormState, ok, fail } from "@/lib/form";
import { academyAbsolute } from "@/lib/sites";
import {
  authenticateMember,
  createMemberSession,
  destroyMemberSession,
  getMember,
  hashPassword,
  hashToken,
  lockedMessage,
  newToken,
  safeNext,
} from "@/lib/member-auth";
import { resourceFor } from "@/lib/learn";
import { githubEnabled, inviteCollaborator, invitationsUrl, validUsername } from "@/lib/github";

async function limited(kind: string, limit: number): Promise<boolean> {
  const ip = await clientIp();
  return !(await rateLimit(`${kind}:${ip}`, { limit, windowMs: 10 * 60_000 })).ok;
}

export async function learnSignIn(_prev: FormState, fd: FormData): Promise<FormState> {
  if (await limited("learn-signin", 10)) return fail("Too many attempts. Please wait a few minutes.");
  const res = await authenticateMember(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (!res.ok) return fail(res.lockedMinutes ? lockedMessage(res.lockedMinutes) : "Email or password is incorrect.");
  await createMemberSession(res.id);
  redirect(safeNext(fd.get("next") as string, "/learn"));
}

export async function learnSignOut(): Promise<void> {
  await destroyMemberSession();
  redirect("/learn/login?out=1");
}

export async function learnForgot(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  const done = ok("If that email has a learner account, we've sent a link to set a new password. Check your inbox (and spam).");
  if (await limited("learn-reset", 5)) return fail("Too many attempts. Please wait a few minutes.");
  const parsed = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!parsed.success) return fail("Enter a valid email address.", { email: "Enter a valid email address." });
  const m = await prisma.member.findUnique({ where: { email: parsed.data } });
  if (!m) return done; // don't reveal which emails have accounts
  const { token, tokenHash } = newToken();
  await prisma.passwordReset.create({
    data: { memberId: m.id, tokenHash, expiresAt: new Date(Date.now() + 60 * 60_000) },
  });
  await sendMail(
    m.email,
    "Set a new password — Willary STEM Academy",
    `Hi ${m.name.split(/\s+/)[0]},\n\nUse this link to set a new password (valid for 1 hour):\n${academyAbsolute(`/learn/welcome?token=${token}`)}\n\nIf you didn't ask for this, ignore this email — your password won't change.\n\n— Willary STEM Academy`,
  );
  return done;
}

/** Used by the invite ("welcome") link and by password resets. */
export async function learnSetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  if (await limited("learn-setpw", 10)) return fail("Too many attempts. Please wait a few minutes.");
  const pw = z.string().min(8, "Use at least 8 characters.").max(200).safeParse(fd.get("password"));
  if (!pw.success) return fail("Please choose a stronger password.", { password: pw.error.issues[0].message });
  const row = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(String(fd.get("token") ?? "")) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) {
    return fail("This link has expired or was already used. Use “Forgot password” to get a new one.");
  }
  await prisma.$transaction([
    prisma.member.update({
      where: { id: row.memberId },
      // The link came by email, so this also proves they own the address.
      data: { passwordHash: await hashPassword(pw.data), emailVerifiedAt: new Date(), sessionVersion: { increment: 1 } },
    }),
    prisma.passwordReset.updateMany({ where: { memberId: row.memberId, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  await createMemberSession(row.memberId);
  redirect("/learn?welcome=1");
}

/** A learner asks to be added to a class's private GitHub repository. */
export async function requestGithubAccess(resourceId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await getMember();
  if (!me) return fail("Please log in again.");
  if (await limited("learn-github", 10)) return fail("Too many attempts. Please wait a few minutes.");

  const username = String(fd.get("username") ?? "").trim().replace(/^@/, "");
  if (!validUsername(username)) {
    return fail("That doesn't look like a GitHub username.", { username: "Letters, numbers and single dashes only — e.g. jane-doe." });
  }
  const res = await resourceFor(me.id, resourceId);
  if (!res || res.kind !== "GITHUB" || !res.githubRepo) return fail("You don't have access to this repository.");

  await prisma.member.update({ where: { id: me.id }, data: { githubUsername: username } });
  const existing = await prisma.githubInvite.findUnique({ where: { resourceId_memberId: { resourceId, memberId: me.id } } });
  if (existing?.status === "INVITED" && existing.username.toLowerCase() === username.toLowerCase()) {
    return ok(`You're already invited — accept it at ${invitationsUrl(res.githubRepo)}`);
  }
  const invite = await prisma.githubInvite.upsert({
    where: { resourceId_memberId: { resourceId, memberId: me.id } },
    create: { resourceId, memberId: me.id, username },
    update: { username, status: "PENDING", error: null, invitedAt: null },
  });

  let message = "Thanks — we'll add you to the repository shortly and GitHub will email you an invitation.";
  if (githubEnabled()) {
    const r = await inviteCollaborator(res.githubRepo, username);
    if (r.ok) {
      await prisma.githubInvite.update({ where: { id: invite.id }, data: { status: "INVITED", invitedAt: new Date() } });
      message = "Invitation sent! Check the email on your GitHub account, or accept it on the repository page.";
    } else {
      await prisma.githubInvite.update({ where: { id: invite.id }, data: { status: "FAILED", error: r.error } });
      message = "We couldn't send the invitation automatically, so we'll add you by hand shortly.";
    }
  }
  if (!githubEnabled() || (await prisma.githubInvite.findUnique({ where: { id: invite.id } }))?.status !== "INVITED") {
    await sendNotification(
      `GitHub access request — ${res.title}`,
      `${me.name} <${me.email}> asked to be added to ${res.githubRepo} as "${username}".\n\nAdd them with read access, then mark it done: /admin/resources`,
      me.email,
    );
  }
  revalidatePath("/learn");
  return ok(message);
}
