"use server";

import { confirmEmailLines } from "@/lib/email-verify";
import { emailProblem } from "@/lib/email-check";
import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail, sendNotification } from "@/lib/email";
import { type FormState, ok, fail } from "@/lib/form";
import { SITE_URL } from "@/lib/site";
import {
  authenticateMember,
  createMemberSession,
  destroyMemberSession,
  hashPassword,
  verifyPassword,
  getMember,
  hashToken,
  lockedMessage,
  newToken,
  safeNext,
  slugify,
} from "@/lib/member-auth";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

const email = z.string().trim().toLowerCase().email("Enter a valid email address.");
const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(200, "That password is too long.");
const name = z.string().trim().min(2, "Enter your name.").max(80);

function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

async function limited(kind: string, limit = 8): Promise<boolean> {
  const ip = await clientIp();
  return !(await rateLimit(`${kind}:${ip}`, { limit, windowMs: 10 * 60_000 })).ok;
}

// --- sign up / in / out ------------------------------------------------------

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  if ((fd.get("hp_token") as string)?.trim()) return ok("Account created.");
  if (await limited("signup", 5)) return fail("Too many attempts. Please wait a few minutes.");

  const parsed = z
    .object({ name, email, password, phone: z.string().trim().max(30).optional() })
    .safeParse({
      name: fd.get("name"),
      email: fd.get("email"),
      password: fd.get("password"),
      phone: (fd.get("phone") as string) || undefined,
    });
  if (!parsed.success) return fail("Please fix the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;
  const badEmail = await emailProblem(d.email);
  if (badEmail) return fail("Please fix the highlighted fields.", { email: badEmail });

  const exists = await prisma.member.findUnique({ where: { email: d.email } });
  if (exists) {
    return fail("An account with this email already exists.", {
      email: "Already registered — log in instead, or reset your password.",
    });
  }
  const m = await prisma.member.create({
    data: {
      name: d.name,
      email: d.email,
      phone: d.phone || null,
      passwordHash: await hashPassword(d.password),
    },
  });
  await createMemberSession(m.id);
  await sendMail(
    m.email,
    "Welcome to Willary STEM",
    `Hi ${m.name},\n\nYour Willary STEM account is ready. Browse classes and enrol here:\n${SITE_URL}/courses\n\nYour account: ${SITE_URL}/account\n\n— Willary STEM` +
      (await confirmEmailLines(m.email, "account")),
  );
  redirect(safeNext(fd.get("next") as string));
}

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  if (await limited("signin", 10)) return fail("Too many attempts. Please wait a few minutes.");
  const e = String(fd.get("email") ?? "");
  const p = String(fd.get("password") ?? "");
  const res = await authenticateMember(e, p);
  if (!res.ok) return fail(res.lockedMinutes ? lockedMessage(res.lockedMinutes) : "Email or password is incorrect.");
  await createMemberSession(res.id);
  redirect(safeNext(fd.get("next") as string));
}

export async function signOut(): Promise<void> {
  await destroyMemberSession();
  redirect("/");
}

// --- password reset ----------------------------------------------------------

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  const done = ok("If that email has an account, we've sent a link to reset the password. Check your inbox (and spam).");
  if (await limited("reset", 5)) return fail("Too many attempts. Please wait a few minutes.");
  const parsed = email.safeParse(fd.get("email"));
  if (!parsed.success) return fail("Enter a valid email address.", { email: parsed.error.issues[0].message });

  const m = await prisma.member.findUnique({ where: { email: parsed.data } });
  if (!m) return done; // don't reveal which emails have accounts
  const { token, tokenHash } = newToken();
  await prisma.passwordReset.create({
    data: { memberId: m.id, tokenHash, expiresAt: new Date(Date.now() + RESET_TTL_MS) },
  });
  await sendMail(
    m.email,
    "Reset your Willary STEM password",
    `Hi ${m.name},\n\nUse this link to set a new password (valid for 1 hour):\n${SITE_URL}/account/reset?token=${token}\n\nIf you didn't ask for this, ignore this email — your password won't change.\n\n— Willary STEM`,
  );
  return done;
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  if (await limited("reset-confirm", 10)) return fail("Too many attempts. Please wait a few minutes.");
  const token = String(fd.get("token") ?? "");
  const pw = password.safeParse(fd.get("password"));
  if (!pw.success) return fail("Please choose a stronger password.", { password: pw.error.issues[0].message });

  const row = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) {
    return fail("This link has expired or was already used. Request a new one.");
  }
  await prisma.$transaction([
    prisma.member.update({
      where: { id: row.memberId },
      // New version signs out every other device (e.g. someone who knew the old password).
      data: { passwordHash: await hashPassword(pw.data), sessionVersion: { increment: 1 }, emailVerifiedAt: new Date() },
    }),
    // Use this link and void any other outstanding reset links for the account.
    prisma.passwordReset.updateMany({ where: { memberId: row.memberId, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  await createMemberSession(row.memberId);
  redirect("/account?reset=1");
}

// --- tutors ------------------------------------------------------------------

async function uniqueTutorSlug(base: string): Promise<string> {
  const root = slugify(base);
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? root : `${root}-${n}`;
    if (!(await prisma.tutorProfile.findUnique({ where: { slug } }))) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/**
 * Accept a tutor invite. New email → creates the account with the chosen
 * password. Existing account → the password must match it (proves ownership).
 */
export async function acceptTutorInvite(_prev: FormState, fd: FormData): Promise<FormState> {
  if (await limited("tutor-accept", 10)) return fail("Too many attempts. Please wait a few minutes.");
  const token = String(fd.get("token") ?? "");
  const invite = await prisma.tutorInvite.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return fail("This invitation has expired or was already used. Ask Willary STEM for a new one.");
  }

  const existing = await prisma.member.findUnique({
    where: { email: invite.email },
    include: { tutor: true },
  });
  const pwRaw = String(fd.get("password") ?? "");
  let memberId: string;
  let displayName: string;

  if (existing) {
    if (!(await verifyPassword(pwRaw, existing.passwordHash))) {
      return fail("That password doesn't match your existing Willary STEM account.", {
        password: "Enter the password you already use for this email.",
      });
    }
    memberId = existing.id;
    displayName = existing.name;
  } else {
    const parsed = z.object({ name, password }).safeParse({ name: fd.get("name"), password: pwRaw });
    if (!parsed.success) return fail("Please fix the highlighted fields.", fieldErrors(parsed.error));
    const m = await prisma.member.create({
      data: {
        name: parsed.data.name,
        email: invite.email,
        passwordHash: await hashPassword(parsed.data.password),
        emailVerifiedAt: new Date(), // they clicked the emailed link
      },
    });
    memberId = m.id;
    displayName = m.name;
  }

  if (!existing?.tutor) {
    await prisma.tutorProfile.create({
      data: { memberId, slug: await uniqueTutorSlug(displayName) },
    });
  } else if (!existing.tutor.active) {
    await prisma.tutorProfile.update({ where: { id: existing.tutor.id }, data: { active: true } });
  }
  await prisma.tutorInvite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
  await sendNotification(
    `Tutor joined — ${displayName}`,
    `${displayName} <${invite.email}> accepted their tutor invitation.\n\nTutors: /admin/tutors`,
    invite.email,
  );
  await createMemberSession(memberId);
  redirect("/teach?welcome=1");
}

const tutorProfileSchema = z.object({
  name,
  headline: z.string().trim().max(120).default(""),
  bio: z.string().trim().max(4000).default(""),
  photoUrl: z.string().trim().url("Enter a full link starting with https://").max(500).or(z.literal("")),
  mpesaNumber: z.string().trim().max(20).default(""),
});

export async function updateTutorProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await getMember();
  if (!me?.tutorId) return fail("You need a tutor account to do this.");
  const parsed = tutorProfileSchema.safeParse({
    name: fd.get("name"),
    headline: fd.get("headline") ?? "",
    bio: fd.get("bio") ?? "",
    photoUrl: fd.get("photoUrl") ?? "",
    mpesaNumber: fd.get("mpesaNumber") ?? "",
  });
  if (!parsed.success) return fail("Please fix the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;
  await prisma.$transaction([
    prisma.member.update({ where: { id: me.id }, data: { name: d.name } }),
    prisma.tutorProfile.update({
      where: { id: me.tutorId },
      data: {
        headline: d.headline,
        bio: d.bio,
        photoUrl: d.photoUrl || null,
        mpesaNumber: d.mpesaNumber || null,
      },
    }),
  ]);
  revalidatePath("/teach");
  return ok("Profile saved.");
}
