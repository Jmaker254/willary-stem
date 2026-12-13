"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sendNotification } from "@/lib/email";
import { markVerified, readVerifyLink } from "@/lib/email-verify";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { type FormState, ok, fail } from "@/lib/form";

/** "Confirm my email" button on /verify-email. */
export async function confirmEmail(_prev: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!(await rateLimit(`verify-email:${ip}`, { limit: 30, windowMs: 60 * 60_000 })).ok)
    return fail("Too many attempts. Please try again later.");
  const email = readVerifyLink({ e: String(fd.get("e") ?? ""), x: String(fd.get("x") ?? ""), s: String(fd.get("s") ?? "") });
  if (!email) return fail("This link has expired or isn't valid. Reply to our email and we'll sort it out.");
  await markVerified(email, String(fd.get("v") ?? "link"));
  return ok("Thank you — your email is confirmed. We'll be in touch!");
}

/** "Confirm my subscription" button on /newsletter/confirm. */
export async function confirmNewsletter(_prev: FormState, fd: FormData): Promise<FormState> {
  const token = String(fd.get("token") ?? "");
  const sub = token.length >= 20 ? await prisma.subscriber.findUnique({ where: { token } }) : null;
  if (!sub || sub.status === "UNSUBSCRIBED") return fail("This link isn't valid any more. You can subscribe again from the footer.");
  await prisma.subscriber.update({
    where: { id: sub.id },
    data: { status: "ACTIVE", confirmedAt: sub.confirmedAt ?? new Date() },
  });
  await markVerified(sub.email, "newsletter");
  if (sub.status !== "ACTIVE")
    await sendNotification("New newsletter subscriber (confirmed)", `${sub.email}${sub.source ? ` — via ${sub.source}` : ""}`, sub.email).catch(() => {});
  redirect("/newsletter/confirmed");
}
