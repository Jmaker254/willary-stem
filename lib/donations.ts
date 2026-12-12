import "server-only";
import { prisma } from "@/lib/db";
import type { SiteSettings } from "@/lib/types";

export interface Need {
  item: string;
  priceKes: number | null;
  done: boolean;
}

/** "3D printer (Bambu A1) | 60000 | done" → { item, priceKes, done } */
export function parseNeeds(lines: string[]): Need[] {
  return lines
    .map((line) => {
      const [item = "", price = "", flag = ""] = line.split("|").map((s) => s.trim());
      const n = parseInt(price.replace(/[^\d]/g, ""), 10);
      return {
        item,
        priceKes: Number.isFinite(n) && n > 0 ? n : null,
        done: /^(done|got|bought|yes|✓|x)$/i.test(flag),
      };
    })
    .filter((n) => n.item);
}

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
  mpesaName: string;
  paypalUrl: string;
  bankDetails: string;
}

export function donateConfig(s: SiteSettings): DonateConfig {
  const mpesa = s.donateMpesaNumber.trim() || s.classPaybillNumber.trim();
  return {
    mpesaNumber: /^0+$/.test(mpesa) ? "" : mpesa, // "000000" placeholder = not set
    mpesaName: s.donateMpesaName.trim(),
    paypalUrl: /^https?:\/\//i.test(s.donatePaypalUrl.trim()) ? s.donatePaypalUrl.trim() : "",
    bankDetails: s.donateBankDetails.trim(),
  };
}

export const pct = (raised: number, goal: number) =>
  goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
