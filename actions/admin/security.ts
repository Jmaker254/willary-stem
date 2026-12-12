"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { createSession, requireUser, verifyPassword, hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  hashRecoveryCode,
  newRecoveryCodes,
  openSecret,
  sealSecret,
  verifyTotp,
} from "@/lib/totp";
import { type FormState, fail, ok } from "@/lib/form";

/** Action state that can also carry one-time recovery codes to show. */
export type SecurityState = FormState & { codes?: string[] };

async function tooMany(userId: string): Promise<boolean> {
  const ip = await clientIp();
  const r = await rateLimit(`security:${userId}:${ip}`, { limit: 10, windowMs: 10 * 60_000 });
  return !r.ok;
}

async function passwordMatches(userId: string, password: string): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  return !!u && (await verifyPassword(password, u.passwordHash));
}

/**
 * Turn on 2-step login. The setup page hands the browser a freshly generated
 * secret, sealed (encrypted + authenticated) so it can't be swapped; we only
 * save it once the user proves their app shows the right code.
 */
export async function enableTwoFactor(_prev: SecurityState, fd: FormData): Promise<SecurityState> {
  const me = await requireUser("VIEWER", { setup: true });
  if (await tooMany(me.id)) return fail("Too many tries. Wait a few minutes.");
  if (me.totpEnabled) return fail("2-step login is already on.");

  let secret: string;
  try {
    secret = openSecret(String(fd.get("sealed") ?? ""));
  } catch {
    return fail("The setup expired. Reload the page and scan the new QR code.");
  }
  const step = verifyTotp(secret, String(fd.get("code") ?? ""));
  if (step == null) return fail("That code didn't match. Make sure your phone's clock is automatic, then try the newest code.");

  const codes = newRecoveryCodes();
  await prisma.user.update({
    where: { id: me.id },
    data: {
      totpSecret: sealSecret(secret),
      totpEnabledAt: new Date(),
      totpLastStep: step,
      recoveryCodes: codes.map(hashRecoveryCode),
    },
  });
  await audit(me.id, "2fa-enable", "User", me.id);
  // No revalidate here: the form must stay on screen to show the codes once.
  // The "I've saved them" button refreshes the page afterwards.
  return { ...ok("2-step login is on. Save your recovery codes now — they are shown only once."), codes };
}

export async function disableTwoFactor(_prev: SecurityState, fd: FormData): Promise<SecurityState> {
  const me = await requireUser("VIEWER", { setup: true });
  if (await tooMany(me.id)) return fail("Too many tries. Wait a few minutes.");
  if (!(await passwordMatches(me.id, String(fd.get("password") ?? "")))) return fail("Wrong password.");
  const user = await prisma.user.update({
    where: { id: me.id },
    data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: [], sessionVersion: { increment: 1 } },
  });
  await createSession(user);
  await audit(me.id, "2fa-disable", "User", me.id);
  revalidatePath("/admin/security");
  return ok("2-step login is off.");
}

export async function regenerateRecoveryCodes(_prev: SecurityState, fd: FormData): Promise<SecurityState> {
  const me = await requireUser("VIEWER", { setup: true });
  if (await tooMany(me.id)) return fail("Too many tries. Wait a few minutes.");
  const u = await prisma.user.findUnique({ where: { id: me.id } });
  if (!u?.totpSecret) return fail("Turn on 2-step login first.");
  const step = verifyTotp(openSecret(u.totpSecret), String(fd.get("code") ?? ""), u.totpLastStep);
  if (step == null) return fail("That code didn't match.");
  const codes = newRecoveryCodes();
  await prisma.user.update({
    where: { id: me.id },
    data: { totpLastStep: step, recoveryCodes: codes.map(hashRecoveryCode) },
  });
  await audit(me.id, "2fa-recovery-regenerate", "User", me.id);
  return { ...ok("New recovery codes — the old ones no longer work."), codes };
}

export async function changeOwnPassword(_prev: SecurityState, fd: FormData): Promise<SecurityState> {
  const me = await requireUser("VIEWER", { setup: true });
  if (await tooMany(me.id)) return fail("Too many tries. Wait a few minutes.");
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (!(await passwordMatches(me.id, current))) return fail("Your current password is wrong.");
  if (next.length < 12) return fail("Use at least 12 characters — a short sentence works well.");
  if (next.length > 200) return fail("That password is too long.");
  if (next !== confirm) return fail("The two new passwords don't match.");
  if (next === current) return fail("Pick a password different from the current one.");
  const user = await prisma.user.update({
    where: { id: me.id },
    data: { passwordHash: await hashPassword(next), sessionVersion: { increment: 1 } },
  });
  await createSession(user);
  await audit(me.id, "password-change", "User", me.id);
  return ok("Password changed. Other devices have been signed out.");
}

export async function signOutOtherDevices(): Promise<void> {
  const me = await requireUser("VIEWER", { setup: true });
  const user = await prisma.user.update({
    where: { id: me.id },
    data: { sessionVersion: { increment: 1 } },
  });
  await createSession(user);
  await audit(me.id, "sign-out-everywhere", "User", me.id);
  revalidatePath("/admin/security");
}
