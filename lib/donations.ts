import "server-only";
import { prisma } from "@/lib/db";
import type { SiteSettings } from "@/lib/types";

import { parseNeeds, type Need } from "./needs";
export { parseNeeds, type Need };

export interface CampaignView {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string | null;
  imageUrl: string | null;
  images: string[];
  needs: Need[];
  goalKes: number;
  productName: string | null;
  productUrl: string | null;
  videoUrl: string | null;
  raisedKes: number;
  supporters: number;
  status: "ACTIVE" | "FUNDED" | "CLOSED";
  featured: boolean;
}

/** Published campaigns with their confirmed totals. Empty list if the DB is unreachable. */
export async function getCampaigns(opts: { includeClosed?: boolean } = {}): Promise<CampaignView[]> {
  try {
    const rows = await prisma.campaign.findMany({
      where: { published: true, ...(opts.includeClosed ? {} : { status: { not: "CLOSED" } }) },
      orderBy: [{ featured: "desc" }, { order: "asc" }, { createdAt: "desc" }],
    });
    if (rows.length === 0) return [];
    const confirmed = await prisma.donation.findMany({
      where: { status: "CONFIRMED", campaignId: { in: rows.map((r) => r.id) } },
      select: { campaignId: true, amountKes: true },
    });
    const byId = new Map<string, { sum: number; count: number }>();
    for (const d of confirmed) {
      const t = byId.get(d.campaignId!) ?? { sum: 0, count: 0 };
      t.sum += d.amountKes ?? 0;
      t.count += 1;
      byId.set(d.campaignId!, t);
    }
    return rows.map((r) => {
      const s = byId.get(r.id);
      return {
        id: r.id,
        slug: r.slug,
        title: r.title,
        summary: r.summary,
        body: r.body,
        imageUrl: r.imageUrl,
        images: r.images,
        needs: parseNeeds(r.needs),
        goalKes: r.goalKes,
        productName: r.productName,
        productUrl: r.productUrl && /^https?:\/\//i.test(r.productUrl) ? r.productUrl : null,
        videoUrl: r.videoUrl,
        raisedKes: r.offlineRaisedKes + (s?.sum ?? 0),
        supporters: s?.count ?? 0,
        status: r.status,
        featured: r.featured,
      };
    });
  } catch (e) {
    console.error("[donations:getCampaigns]", e);
    return [];
  }
}

export async function getCampaign(slug: string): Promise<CampaignView | null> {
  const all = await getCampaigns({ includeClosed: true });
  return all.find((c) => c.slug === slug) ?? null;
}

export interface Supporter {
  name: string;
  message: string | null;
  campaign: string | null;
  when: Date;
}

/** Recent confirmed supporters — names only (or "A friend"), never amounts. */
export async function getSupporters(limit = 12, campaignId?: string): Promise<Supporter[]> {
  try {
    const rows = await prisma.donation.findMany({
      where: { status: "CONFIRMED", ...(campaignId ? { campaignId } : {}) },
      orderBy: { confirmedAt: "desc" },
      take: limit,
      select: {
        name: true,
        anonymous: true,
        message: true,
        confirmedAt: true,
        createdAt: true,
        campaign: { select: { title: true } },
      },
    });
    return rows.map((r) => ({
      name: r.anonymous ? "A friend of Willary STEM" : r.name.split(/\s+/)[0],
      message: r.message,
      campaign: r.campaign?.title ?? null,
      when: r.confirmedAt ?? r.createdAt,
    }));
  } catch {
    return [];
  }
}

export interface DonateConfig {
  mpesaNumber: string;
  /** The same number as +254 7XX XXX XXX, for money-transfer apps abroad (empty if not a phone number). */
  mpesaIntl: string;
  mpesaName: string;
  paypalUrl: string;
  bankDetails: string;
  crowdfundUrl: string;
  crowdfundLabel: string;
  /** KES per 1 USD (0 = don't show dollar amounts). */
  usdRate: number;
}

/** "0712345678" / "254712345678" / "+254 712 345 678" → "+254 712 345 678"; "" if it isn't a Kenyan mobile. */
export function intlMpesa(n: string): string {
  const d = n.replace(/[^\d]/g, "");
  const local = d.startsWith("254") ? d.slice(3) : d.startsWith("0") ? d.slice(1) : d;
  if (!/^[17]\d{8}$/.test(local)) return "";
  return `+254 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

export function donateConfig(s: SiteSettings): DonateConfig {
  const mpesa = s.donateMpesaNumber.trim() || s.classPaybillNumber.trim();
  const number = /^0+$/.test(mpesa) ? "" : mpesa; // "000000" placeholder = not set
  const rate = Number(s.donateUsdRate.replace(/[^\d.]/g, ""));
  return {
    mpesaNumber: number,
    mpesaIntl: intlMpesa(number),
    mpesaName: s.donateMpesaName.trim(),
    paypalUrl: /^https?:\/\//i.test(s.donatePaypalUrl.trim()) ? s.donatePaypalUrl.trim() : "",
    bankDetails: s.donateBankDetails.trim(),
    crowdfundUrl: /^https?:\/\//i.test(s.donateCrowdfundUrl.trim()) ? s.donateCrowdfundUrl.trim() : "",
    crowdfundLabel: s.donateCrowdfundLabel.trim() || "our fundraiser page",
    usdRate: Number.isFinite(rate) && rate > 1 ? rate : 0,
  };
}

export const pct = (raised: number, goal: number) =>
  goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
