"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { formatKes } from "@/lib/money";
import { SITE_URL } from "@/lib/site";
import { guard, audit } from "./helpers";

function refresh(id: string, slug?: string | null) {
  revalidatePath("/admin/donations");
  revalidatePath(`/admin/donations/${id}`);
  revalidatePath("/support");
  if (slug) revalidatePath(`/support/${slug}`);
}

export async function confirmDonation(id: string, fd: FormData): Promise<void> {
  const u = await guard("EDITOR");
  const amountKes = Math.max(0, Math.round(Number(fd.get("amountKes")) || 0));
  const note = String(fd.get("adminNote") ?? "").trim() || null;
  const row = await prisma.donation.update({
    where: { id },
    data: { status: "CONFIRMED", amountKes, confirmedAt: new Date(), adminNote: note },
    include: { campaign: true },
  });
  await audit(u.id, "confirm", "Donation", id);

  const settings = await getSettings();
  const what = row.campaign ? `"${row.campaign.title}"` : "our work with children across Kenya";
  const link = row.campaign ? `${SITE_URL}/support/${row.campaign.slug}` : `${SITE_URL}/impact`;
  await sendMail(
    row.email,
    "Your gift is confirmed — thank you!",
    `Hi ${row.name.split(/\s+/)[0]},\n\n` +
      `We've received your gift of ${row.currency === "KES" ? formatKes(row.amount) : `${row.currency} ${row.amount}`} ` +
      `towards ${what}. Thank you so much.\n\n` +
      `Your support puts real robots and real tools into the hands of children who've never had the chance. ` +
      `You can follow the progress here: ${link}\n\n` +
      `With gratitude,\n${settings.siteName}`,
    settings.emailPartners,
  );
  refresh(id, row.campaign?.slug);
}

export async function rejectDonation(id: string): Promise<void> {
  const u = await guard("EDITOR");
  const row = await prisma.donation.update({
    where: { id },
    data: { status: "REJECTED" },
    include: { campaign: true },
  });
  await audit(u.id, "reject", "Donation", id);
  refresh(id, row.campaign?.slug);
}

export async function reopenDonation(id: string): Promise<void> {
  const u = await guard("EDITOR");
  const row = await prisma.donation.update({
    where: { id },
    data: { status: "PENDING", confirmedAt: null },
    include: { campaign: true },
  });
  await audit(u.id, "reopen", "Donation", id);
  refresh(id, row.campaign?.slug);
}

export async function deleteDonation(id: string): Promise<void> {
  const u = await guard("ADMIN");
  const row = await prisma.donation.delete({ where: { id }, include: { campaign: true } });
  await audit(u.id, "delete", "Donation", id);
  refresh(id, row.campaign?.slug);
  redirect("/admin/donations");
}
