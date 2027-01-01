import type { MetadataRoute } from "next";
import {
  getPostSlugs,
  getProductSlugs,
  getProductCategorySlugs,
  getCommunityVisits,
} from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import { academyAbsolute, iotAbsolute, shopAbsolute } from "@/lib/sites";
import { prisma } from "@/lib/db";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const routes: {
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/build-fest", priority: 0.2, changeFrequency: "yearly" },
    { path: "/wrc/register", priority: 0.8, changeFrequency: "weekly" },
    { path: "/wrc/teachers", priority: 0.7, changeFrequency: "weekly" },
    { path: "/join", priority: 0.6, changeFrequency: "weekly" },
    { path: "/about", priority: 0.6, changeFrequency: "monthly" },
    { path: "/nina", priority: 0.8, changeFrequency: "monthly" },
    { path: "/nina/brands", priority: 0.6, changeFrequency: "monthly" },
    { path: "/impact", priority: 0.6, changeFrequency: "monthly" },
    { path: "/events", priority: 0.7, changeFrequency: "weekly" },
    { path: "/wrc", priority: 0.9, changeFrequency: "weekly" },
    { path: "/blog", priority: 0.7, changeFrequency: "weekly" },
    { path: "/partner", priority: 0.6, changeFrequency: "monthly" },
    { path: "/support", priority: 0.8, changeFrequency: "weekly" },
    { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  ];

  const entries: MetadataRoute.Sitemap = routes.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
  // The Academy (academy.willarystem.com once live). It's listed here too —
  // robots.txt is shared by every host and points at this sitemap, which is
  // how Google accepts URLs from another subdomain in one sitemap.
  entries.push(
    { url: academyAbsolute("/"), lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: academyAbsolute("/call"), lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: shopAbsolute("/"), lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: iotAbsolute("/"), lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: iotAbsolute("/quote"), lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  );

  try {
    for (const v of await getCommunityVisits()) {
      if (v.childrenCount && v.slug)
        entries.push({ url: `${SITE_URL}/impact/${v.slug}`, lastModified: now, changeFrequency: "monthly", priority: 0.5 });
    }
  } catch {
    /* visits optional */
  }

  try {
    const slugs = await getPostSlugs();
    for (const slug of slugs) {
      entries.push({
        url: `${SITE_URL}/blog/${slug}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.5,
      });
    }
  } catch {
    /* posts optional */
  }

  try {
    const [catSlugs, productSlugs] = await Promise.all([
      getProductCategorySlugs(),
      getProductSlugs(),
    ]);
    const campaigns = await prisma.campaign.findMany({
      where: { published: true, status: { not: "CLOSED" } },
      select: { slug: true, updatedAt: true },
    });
    for (const c of campaigns) {
      entries.push({
        url: `${SITE_URL}/support/${c.slug}`,
        lastModified: c.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
    for (const slug of catSlugs) {
      entries.push({
        url: shopAbsolute(`/c/${slug}`),
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
    for (const slug of productSlugs) {
      entries.push({
        url: shopAbsolute(`/${slug}`),
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
  } catch {
    /* shop optional */
  }

  return entries;
}
