"use server";

import { confirmEmailLines } from "@/lib/email-verify";
import { emailProblem } from "@/lib/email-check";
import { verifyHuman, HUMAN_FAIL } from "@/lib/turnstile";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail, sendNotification } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { parseMpesaMessage } from "@/lib/mpesa-message";
import { type FormState, ok, fail } from "@/lib/form";
import { formatKes } from "@/lib/money";
import { parseNeeds } from "@/lib/needs";

const MAX_AGE_MS = 14 * 24 * 60 * 60_000; // an M-Pesa message older than 2 weeks is suspicious
const BUFFER_MS = 5 * 60_000;

const base = z.object({
  campaignId: z.string().trim().max(40).optional().default(""),
  method: z.enum(["MPESA", "PAYPAL", "BANK", "TRANSFER"]),
  needItem: z.string().trim().max(200).optional().default(""),
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  phone: z.string().trim().max(30).optional().default(""),
  anonymous: z.coerce.boolean().default(false),
  message: z.string().trim().max(500, "Keep the message under 500 characters.").optional().default(""),
  amount: z.coerce.number().int("Whole numbers only.").min(0).max(100_000_000).optional(),
  currency: z.enum(["KES", "USD", "ZAR", "EUR", "GBP"]).default("KES"),
  mpesaMessage: z.string().trim().max(1000).optional().default(""),
  reference: z.string().trim().max(120).optional().default(""),
});

function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

export async function submitDonation(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await verifyHuman(fd))) return fail(HUMAN_FAIL);
  if ((fd.get("hp_token") as string)?.trim()) return ok("Thank you!");
  const ip = await clientIp();
  if (!(await rateLimit(`donate:${ip}`, { limit: 6, windowMs: 10 * 60_000 })).ok)
    return fail("Too many attempts. Please wait a few minutes and try again.");

  const parsed = base.safeParse({
    ...Object.fromEntries(fd),
    anonymous: fd.get("anonymous") === "on",
    amount: fd.get("amount") ? fd.get("amount") : undefined,
  });
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;
  const badEmail = await emailProblem(d.email);
  if (badEmail) return fail("Please check the highlighted fields.", { email: badEmail });

  const campaign = d.campaignId
    ? await prisma.campaign.findFirst({ where: { id: d.campaignId, published: true } })
    : null;
  if (d.campaignId && !campaign) return fail("That fundraising goal is no longer available. Please pick another.");
  // Only accept a "cover this item" choice that really is on the goal's list.
  const needItem =
    campaign && d.needItem && parseNeeds(campaign.needs).some((n) => n.item === d.needItem) ? d.needItem : null;

  let amount = d.amount ?? 0;
  let currency = d.currency;
  let mpesaCode: string | null = null;
  let paidAt: Date | null = null;

  if (d.method === "MPESA") {
    const m = parseMpesaMessage(d.mpesaMessage);
    if (!m)
      return fail(
        "We couldn't read that message. Please paste the whole M-Pesa confirmation SMS exactly as you received it.",
        { mpesaMessage: "Paste the full M-Pesa SMS" },
      );
    const now = Date.now();
    if (m.paidAt.getTime() > now + BUFFER_MS)
      return fail("The time on that M-Pesa message is in the future — please check it.", { mpesaMessage: "Time is in the future" });
    if (m.paidAt.getTime() < now - MAX_AGE_MS)
      return fail("That M-Pesa message is more than two weeks old. Please paste the message for this donation.", {
        mpesaMessage: "Message is too old",
      });
    // An M-Pesa code is only ever issued once.
    const [dup, dupBooking] = await Promise.all([
      prisma.donation.findFirst({ where: { mpesaCode: m.code, status: { not: "REJECTED" } }, select: { id: true } }),
      prisma.cohortBooking.findFirst({ where: { mpesaCode: m.code }, select: { id: true } }),
    ]);
    if (dup || dupBooking)
      return fail("That M-Pesa code has already been used. Please check your M-Pesa message.", {
        mpesaMessage: "Already used",
      });
    amount = m.amountKes;
    currency = "KES";
    mpesaCode = m.code;
    paidAt = m.paidAt;
  } else if (!amount || amount < 1) {
    return fail("Tell us how much you sent so we can match it.", { amount: "Enter the amount you sent" });
  }

  const publicRef = crypto.randomBytes(10).toString("hex");
  const row = await prisma.donation.create({
    data: {
      publicRef,
      campaignId: campaign?.id ?? null,
      name: d.name,
      email: d.email,
      phone: d.phone || null,
      anonymous: d.anonymous,
      message: d.message || null,
      method: d.method,
      needItem,
      amount,
      currency,
      mpesaCode,
      mpesaMessage: d.method === "MPESA" ? d.mpesaMessage : null,
      reference: d.reference || null,
      paidAt,
    },
  });

  const settings = await getSettings();
  const what = campaign ? `${campaign.title}${needItem ? ` — ${needItem}` : ""}` : "Where it's needed most";
  const shown = currency === "KES" ? formatKes(amount) : `${currency} ${amount.toLocaleString("en-KE")}`;
  const methodLabel = { MPESA: "M-Pesa", PAYPAL: "PayPal", BANK: "Bank transfer", TRANSFER: "money transfer to M-Pesa" }[d.method];

  await sendNotification(
    `Donation to confirm — ${shown} via ${methodLabel} — ${d.name}`,
    `${d.name} <${d.email}>${d.phone ? ` · ${d.phone}` : ""}\n` +
      `Supporting: ${what}\n` +
      `Amount: ${shown} via ${methodLabel}\n` +
      (mpesaCode ? `M-Pesa code: ${mpesaCode}\n` : "") +
      (d.reference ? `Reference: ${d.reference}\n` : "") +
      (d.anonymous ? "Wants to stay anonymous on the site.\n" : "") +
      (d.message ? `\nMessage: ${d.message}\n` : "") +
      `\nCheck it arrived, then confirm: /admin/donations/${row.id}`,
    d.email,
  );
  await sendMail(
    d.email,
    `Thank you for supporting Willary STEM`,
    `Hi ${d.name.split(/\s+/)[0]},\n\n` +
      `Thank you! We've received your note about your ${methodLabel} gift of ${shown} towards "${what}".\n\n` +
      `We'll check it has arrived and email you again once it's confirmed — usually within a day.\n\n` +
      `Every shilling goes into hands-on robotics and STEM for children in Kenya. ` +
      `If anything looks wrong, just reply to this email.\n\n— ${settings.siteName}` +
      (await confirmEmailLines(d.email, "donation")),
    settings.emailPartners,
  );

  return ok(
    `Thank you, ${d.name.split(/\s+/)[0]}! We've received your details and will confirm your gift by email once we've checked it arrived.`,
  );
}
