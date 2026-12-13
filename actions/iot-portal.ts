"use server";

import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail } from "@/lib/email";
import { type FormState, ok, fail } from "@/lib/form";
import { iotHref } from "@/lib/sites";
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
import { markWatched, memberCanSeeDevice, setRelay, stateFor } from "@/lib/iot-portal";

async function limited(kind: string, limit: number): Promise<boolean> {
  const ip = await clientIp();
  return !(await rateLimit(`${kind}:${ip}`, { limit, windowMs: 10 * 60_000 })).ok;
}

export async function portalSignIn(_prev: FormState, fd: FormData): Promise<FormState> {
  if (await limited("iot-signin", 10)) return fail("Too many attempts. Please wait a few minutes.");
  const res = await authenticateMember(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (!res.ok) return fail(res.lockedMinutes ? lockedMessage(res.lockedMinutes) : "Email or password is incorrect.");
  await createMemberSession(res.id);
  redirect(safeNext(fd.get("next") as string, "/dashboard"));
}

export async function portalSignOut(): Promise<void> {
  await destroyMemberSession();
  redirect("/login?out=1");
}

export async function portalForgot(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  const done = ok("If that email has a dashboard account, we've sent a link to set a new password. Check your inbox (and spam).");
  if (await limited("iot-reset", 5)) return fail("Too many attempts. Please wait a few minutes.");
  const parsed = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!parsed.success) return fail("Enter a valid email address.", { email: "Enter a valid email address." });
  const m = await prisma.member.findUnique({ where: { email: parsed.data } });
  if (!m) return done;
  const { token, tokenHash } = newToken();
  await prisma.passwordReset.create({
    data: { memberId: m.id, tokenHash, expiresAt: new Date(Date.now() + 60 * 60_000) },
  });
  await sendMail(
    m.email,
    "Set a new password — Willary STEM IoT dashboard",
    `Hi ${m.name},\n\nUse this link to set a new password (valid for 1 hour):\n${iotHref(`/welcome?token=${token}`)}\n\nIf you didn't ask for this, ignore this email.\n\n— Willary STEM IoT`,
  );
  return done;
}

/** Used by both the invite ("welcome") link and password resets. */
export async function portalSetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  if (await limited("iot-setpw", 10)) return fail("Too many attempts. Please wait a few minutes.");
  const pw = z.string().min(8, "Use at least 8 characters.").max(200).safeParse(fd.get("password"));
  if (!pw.success) return fail("Please choose a stronger password.", { password: pw.error.issues[0].message });
  const row = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(String(fd.get("token") ?? "")) } });
  if (!row || row.usedAt || row.expiresAt < new Date())
    return fail("This link has expired or was already used. Use “Forgot password” to get a new one.");
  await prisma.$transaction([
    prisma.member.update({ where: { id: row.memberId }, data: { passwordHash: await hashPassword(pw.data), emailVerifiedAt: new Date(), sessionVersion: { increment: 1 } } }),
    // Use this link and void any other outstanding reset links for the account.
    prisma.passwordReset.updateMany({ where: { memberId: row.memberId, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  await createMemberSession(row.memberId);
  redirect("/dashboard?welcome=1");
}

/** Clients may set their own alert limits on metrics they can see. */
export async function setMetricLimits(metricId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const m = await getMember();
  if (!m) return fail("Please log in again.");
  const metric = await prisma.deviceMetric.findUnique({ where: { id: metricId } });
  if (!metric || !(await memberCanSeeDevice(m.id, metric.deviceId))) return fail("Not allowed.");
  const num = (k: string) => {
    const s = String(fd.get(k) ?? "").trim();
    if (s === "") return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  };
  const alertMin = num("alertMin");
  const alertMax = num("alertMax");
  if (Number.isNaN(alertMin) || Number.isNaN(alertMax)) return fail("Limits must be numbers (or left empty).");
  if (alertMin !== null && alertMax !== null && alertMin >= alertMax) return fail("The minimum must be below the maximum.");
  // Re-evaluate against the latest value quietly (no email just for editing limits).
  const state = metric.lastValue !== null ? stateFor(metric.lastValue, { alertMin, alertMax }) : "OK";
  await prisma.deviceMetric.update({ where: { id: metricId }, data: { alertMin, alertMax, state } });
  revalidatePath(`/iot/dashboard/${metric.deviceId}`);
  return ok("Alert limits saved.");
}

/** A client flips a switch on their dashboard. */
export async function portalSetRelay(deviceId: string, index: number, on: boolean) {
  const m = await getMember();
  if (!m) return { ok: false, message: "Please log in again." };
  if (!(await memberCanSeeDevice(m.id, deviceId))) return { ok: false, message: "Not allowed." };
  if (!(await rateLimit(`iot-relay:${m.id}`, { limit: 60, windowMs: 60_000 })).ok)
    return { ok: false, message: "Too many taps — wait a moment." };
  return setRelay(deviceId, index, on);
}

/** The switches are on screen — keep the board checking in quickly. */
export async function portalWatchDevice(deviceId: string) {
  const m = await getMember();
  if (m && (await memberCanSeeDevice(m.id, deviceId))) await markWatched(deviceId);
}
