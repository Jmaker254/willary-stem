"use server";

import { redirect } from "next/navigation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  authenticate,
  clearPendingLogin,
  createSession,
  destroySession,
  getPendingLogin,
  twoFactorRequired,
  safeAdminNext,
  SETUP_PATH,
  startPendingLogin,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { noteStaffSignIn } from "@/lib/login-alert";
import { loginSchema } from "@/lib/validators";
import { hashRecoveryCode, openSecret, verifyTotp } from "@/lib/totp";
import { type FormState, fail } from "@/lib/form";

const minutes = (s: number) => Math.max(1, Math.ceil(s / 60));

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ip = await clientIp();
  const rl = await rateLimit(`login:${ip}`, { limit: 10, windowMs: 15 * 60_000 });
  if (!rl.ok) return fail(`Too many attempts. Try again in ${minutes(rl.retryAfter)} min.`);

  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Enter your email and password.");

  const res = await authenticate(parsed.data.email, parsed.data.password);
  if (!res.ok) {
    if (res.reason === "locked") {
      return fail(`Too many wrong passwords — this account is locked for ${res.minutes} min. Ask another admin if you're stuck.`);
    }
    return fail("Wrong email or password.");
  }

  const next = safeAdminNext(formData.get("next") as string | null);
  if (res.user.totpEnabled) {
    await startPendingLogin(res.user.id, res.user.sessionVersion, next);
    redirect("/admin/login/verify");
  }

  await createSession(res.user);
  await audit(res.user.id, "login", "User", res.user.id);
  await noteStaffSignIn(res.user.id);
  // Staff without 2-step login must set it up before anything else.
  redirect(twoFactorRequired() ? `${SETUP_PATH}?required=1` : next);
}

/** Second step: a 6-digit code from the authenticator app, or a recovery code. */
export async function verifyLoginCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const pending = await getPendingLogin();
  if (!pending) return fail("That sign-in timed out. Start again with your password.");

  const ip = await clientIp();
  const [byUser, byIp] = await Promise.all([
    rateLimit(`2fa:${pending.userId}`, { limit: 6, windowMs: 10 * 60_000 }),
    rateLimit(`2fa-ip:${ip}`, { limit: 12, windowMs: 10 * 60_000 }),
  ]);
  if (!byUser.ok || !byIp.ok) {
    await clearPendingLogin();
    return fail("Too many wrong codes. Wait 10 minutes, then sign in again.");
  }

  const user = await prisma.user.findUnique({ where: { id: pending.userId } });
  if (!user || user.sessionVersion !== pending.sessionVersion || !user.totpSecret) {
    await clearPendingLogin();
    return fail("That sign-in is no longer valid. Start again with your password.");
  }

  const raw = String(formData.get("code") ?? "").trim();
  const digits = raw.replace(/\s/g, "");
  let accepted = false;

  if (/^\d{6}$/.test(digits)) {
    const step = verifyTotp(openSecret(user.totpSecret), digits, user.totpLastStep);
    if (step != null) {
      // Conditional update: a code can only be used once, even by two requests at the same time.
      const r = await prisma.user.updateMany({
        where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
        data: { totpLastStep: step },
      });
      accepted = r.count === 1;
    }
  } else if (raw) {
    const h = hashRecoveryCode(raw);
    if (user.recoveryCodes.includes(h)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { recoveryCodes: user.recoveryCodes.filter((c) => c !== h) },
      });
      await audit(user.id, "2fa-recovery-code-used", "User", user.id);
      accepted = true;
    }
  }

  if (!accepted) return fail("That code didn't work. Check your authenticator app and try again.");

  await createSession(user);
  await audit(user.id, "login", "User", user.id);
  await noteStaffSignIn(user.id);
  redirect(pending.next);
}

export async function cancelLoginCode(): Promise<void> {
  await clearPendingLogin();
  redirect("/admin/login");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/admin/login");
}
