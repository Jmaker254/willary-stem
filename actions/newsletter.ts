"use server";

import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { type FormState, ok, fail } from "@/lib/form";
import { newsletterSchema, flattenFieldErrors } from "@/lib/validators";
import { emailProblem } from "@/lib/email-check";

export async function subscribeNewsletter(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!(await verifyHuman(formData))) return fail(HUMAN_FAIL);
  if ((formData.get("hp_token") as string)?.trim())
    return ok("Thanks for subscribing!");

  // Real people take a few seconds; bots post instantly or without running the page.
  const t0 = Number(formData.get("t"));
  const age = Date.now() - t0;
  if (!t0 || age < 3000 || age > 86_400_000) return ok("Almost done — check your inbox to confirm your subscription.");

  const ip = await clientIp();
  const rl = await rateLimit(`news:${ip}`, { limit: 12, windowMs: 60 * 60_000 });
  if (!rl.ok) return fail("Too many sign-ups from your connection. Please try again later.");

  const parsed = newsletterSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return fail("Please enter a valid email.", flattenFieldErrors(parsed.error));

  const { email: rawEmail, name, source } = parsed.data;
  const email = rawEmail.toLowerCase();
  const problem = await emailProblem(email);
  if (problem) return fail(problem, { email: problem });
  // Only sign-ups that pass the checks count towards the tighter limit.
  if (!(await rateLimit(`news-ok:${ip}`, { limit: 3, windowMs: 60 * 60_000 })).ok)
    return fail("Too many sign-ups from your connection. Please try again later.");
  const token = crypto.randomBytes(24).toString("hex");
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  try {
    const existing = await prisma.subscriber.findUnique({ where: { email } });
    if (existing?.status === "ACTIVE") {
      return ok("You're already on the list — thanks!");
    }
    // Bots type strangers' addresses into sign-up boxes to flood their inboxes.
    // Never send one address more than one confirmation a day, and cap how many
    // confirmations the whole site sends per hour.
    const perEmail = await rateLimit(`news-mail:${email}`, { limit: 1, windowMs: 24 * 60 * 60_000 });
    const perSite = await rateLimit("news-mail-all", { limit: 30, windowMs: 60 * 60_000 });
    if (!perEmail.ok || !perSite.ok) return ok("Almost done — check your inbox to confirm your subscription.");
    const sub = await prisma.subscriber.upsert({
      where: { email },
      update: { status: "PENDING", token, name: name ?? undefined, source: source ?? undefined },
      create: { email, name: name ?? undefined, source: source ?? undefined, token, status: "PENDING" },
    });

    await sendMail(
      email,
      "Confirm your Willary STEM subscription",
      `Hi${name ? ` ${name}` : ""},\n\nPlease confirm your subscription to Willary STEM news:\n${base}/newsletter/confirm?token=${sub.token}\n\nIf you didn't sign up, just ignore this email — you won't be added and won't hear from us again.`,
      (await getSettings()).email,
    );
  } catch (err) {
    console.error("[newsletter:error]", err);
    return fail("Could not subscribe right now. Please try again later.");
  }

  return ok("Almost done — check your inbox to confirm your subscription.");
}
