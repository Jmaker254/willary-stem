import { prisma } from "@/lib/db";
import type {
  Project,
  SiteEvent,
  CommunityVisit,
  School,
  SponsorTier,
  SiteStat,
  SiteSettings,
  TeamMember,
  Testimonial,
  Partner,
  PageImageMap,
  Post,
  Cohort,
  ProductCategory,
  Product,
} from "./types";
import * as fx from "./fixtures";

/**
 * Content accessors. Each reads from the database; when a table is still empty
 * (e.g. before `npm run db:seed`) it falls back to the fixtures in ./fixtures,
 * so the public site always renders.
 */

export const SETTING_KEYS = [
  "siteName",
  "tagline",
  "phone",
  "email",
  "emailClasses",
  "emailEvents",
  "emailShop",
  "emailProjects",
  "emailPartners",
  "location",
  "regNo",
  "announceText",
  "announceLink",
  "announceLinkLabel",
  "buildFestDate",
  "buildFestCapacity",
  "buildFestTime",
  "buildFestVenue",
  "buildFestTicketKes",
  "classPaybillNumber",
  "classPayInfo",
  "donateMpesaNumber",
  "donateMpesaName",
  "donatePaypalUrl",
  "donateBankDetails",
  "donateCrowdfundUrl",
  "donateCrowdfundLabel",
  "donateUsdRate",
  "wrcEarlyBirdEnds",
  "wrcEarlyBirdNote",
  "wrcRegistrationCloses",
  "academyFaq",
  "classFeeKes",
  "shopSalePercent",
  "shopSaleLabel",
  "shopSaleEnds",
  "classFeeUsd",
  "callHours",
  "logoUrl",
  "photosAlbumUrl",
  "pressName",
  "pressUrl",
  "ninaTopTiktok",
  "mediaKitPdf",
  "social.tiktok",
  "social.instagram",
  "social.linkedin",
  "social.youtube",
  "social.x",
  "social.facebook",
] as const;

export async function getSettings(): Promise<SiteSettings> {
  const base = fx.SETTINGS;
  try {
    const rows = await prisma.setting.findMany();
    if (rows.length === 0) return base;
    const map = new Map(rows.map((r) => [r.key, r.value as unknown]));
    const get = (k: string, d: string) => (map.has(k) ? String(map.get(k)) : d);
    return {
      siteName: get("siteName", base.siteName),
      tagline: get("tagline", base.tagline),
      phone: get("phone", base.phone),
      email: get("email", base.email),
      emailClasses: get("emailClasses", base.emailClasses),
      emailEvents: get("emailEvents", base.emailEvents),
      emailShop: get("emailShop", base.emailShop),
      emailProjects: get("emailProjects", base.emailProjects),
      emailPartners: get("emailPartners", base.emailPartners),
      location: get("location", base.location),
      regNo: get("regNo", base.regNo),
      announceText: get("announceText", base.announceText),
      announceLink: get("announceLink", base.announceLink),
      announceLinkLabel: get("announceLinkLabel", base.announceLinkLabel),
      buildFestDate: get("buildFestDate", base.buildFestDate),
      buildFestCapacity: Number(
        map.get("buildFestCapacity") ?? base.buildFestCapacity,
      ),
      buildFestTime: get("buildFestTime", base.buildFestTime),
      buildFestVenue: get("buildFestVenue", base.buildFestVenue),
      buildFestTicketKes: get("buildFestTicketKes", base.buildFestTicketKes),
      classPaybillNumber: get("classPaybillNumber", base.classPaybillNumber),
      classPayInfo: get("classPayInfo", base.classPayInfo),
      donateMpesaNumber: get("donateMpesaNumber", base.donateMpesaNumber),
      donateMpesaName: get("donateMpesaName", base.donateMpesaName),
      donatePaypalUrl: get("donatePaypalUrl", base.donatePaypalUrl),
      donateBankDetails: get("donateBankDetails", base.donateBankDetails),
      donateCrowdfundUrl: get("donateCrowdfundUrl", base.donateCrowdfundUrl),
      donateCrowdfundLabel: get("donateCrowdfundLabel", base.donateCrowdfundLabel),
      donateUsdRate: get("donateUsdRate", base.donateUsdRate),
      wrcEarlyBirdEnds: get("wrcEarlyBirdEnds", base.wrcEarlyBirdEnds),
      wrcEarlyBirdNote: get("wrcEarlyBirdNote", base.wrcEarlyBirdNote),
      wrcRegistrationCloses: get("wrcRegistrationCloses", base.wrcRegistrationCloses),
      academyFaq: get("academyFaq", base.academyFaq),
      classFeeKes: get("classFeeKes", base.classFeeKes),
      shopSalePercent: get("shopSalePercent", base.shopSalePercent),
      shopSaleLabel: get("shopSaleLabel", base.shopSaleLabel),
      shopSaleEnds: get("shopSaleEnds", base.shopSaleEnds),
      classFeeUsd: get("classFeeUsd", base.classFeeUsd),
      callHours: get("callHours", base.callHours),
      logoUrl: get("logoUrl", base.logoUrl),
      photosAlbumUrl: get("photosAlbumUrl", base.photosAlbumUrl),
      pressName: get("pressName", base.pressName),
      pressUrl: get("pressUrl", base.pressUrl),
      ninaTopTiktok: get("ninaTopTiktok", base.ninaTopTiktok),
      mediaKitPdf: get("mediaKitPdf", base.mediaKitPdf),
      social: {
        tiktok: get("social.tiktok", base.social.tiktok),
        instagram: get("social.instagram", base.social.instagram),
        linkedin: get("social.linkedin", base.social.linkedin),
        youtube: get("social.youtube", base.social.youtube),
        x: get("social.x", base.social.x),
        facebook: get("social.facebook", base.social.facebook),
      },
    };
  } catch {
    return base;
  }
}

/** The 1,000-children community-visit goal. */
export const CHILDREN_GOAL = 1000;

/**
 * Stat keys whose number is the running children-reached total. Their `num`
 * is computed from the published community visits (sum of childrenCount), so
 * logging a visit in admin updates every counter — the stored `num` is ignored.
 * `children_partner` renders as "279 → 1,000+".
 */
const CHILDREN_STAT_KEYS = new Set(["children_first", "children_about", "children_partner"]);

export async function getChildrenReached(): Promise<number> {
  const visits = await getCommunityVisits();
  return visits.reduce((sum, v) => sum + (v.childrenCount ?? 0), 0);
}

export async function getSiteStats(group: string): Promise<SiteStat[]> {
  let stats: SiteStat[] = fx.STATS.filter((s) => s.group === group).sort(
    (a, b) => a.order - b.order,
  );
  try {
    const rows = await prisma.siteStat.findMany({
      where: { group },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      stats = rows.map((r) => ({
        key: r.key,
        num: r.num,
        label: r.label,
        group: r.group,
        order: r.order,
      }));
  } catch {}
  if (!stats.some((s) => CHILDREN_STAT_KEYS.has(s.key))) return stats;
  const total = (await getChildrenReached()).toLocaleString("en-US");
  return stats.map((s) =>
    CHILDREN_STAT_KEYS.has(s.key)
      ? {
          ...s,
          num:
            s.key === "children_partner"
              ? `${total} → ${CHILDREN_GOAL.toLocaleString("en-US")}+`
              : total,
        }
      : s,
  );
}

export async function getProjects(): Promise<Project[]> {
  try {
    const rows = await prisma.project.findMany({
      where: { published: true },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        slug: r.slug,
        title: r.title,
        category: r.category,
        summary: r.summary,
        body: r.body,
        tech: r.tech,
        imageUrl: r.imageUrl,
        featured: r.featured,
        order: r.order,
      }));
  } catch {}
  return [...fx.PROJECTS].sort((a, b) => a.order - b.order);
}

export async function getFeaturedProjects(): Promise<Project[]> {
  return (await getProjects()).filter((p) => p.featured);
}

export async function getProject(slug: string): Promise<Project | null> {
  return (await getProjects()).find((p) => p.slug === slug) ?? null;
}

export async function getEvents(): Promise<SiteEvent[]> {
  try {
    const rows = await prisma.event.findMany({
      where: { published: true },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        slug: r.slug,
        title: r.title,
        dateText: r.dateText,
        status: r.status,
        summary: r.summary,
        stats: Array.isArray(r.stats) ? (r.stats as { num: string; label: string }[]) : [],
        photos: r.photos ?? [],
        videoUrl: r.videoUrl,
        albumUrl: r.albumUrl,
        posterUrl: r.posterUrl,
        body: r.body,
        order: r.order,
      }));
  } catch {}
  return [...fx.EVENTS].sort((a, b) => a.order - b.order);
}

export async function getCommunityVisits(): Promise<CommunityVisit[]> {
  try {
    const rows = await prisma.communityVisit.findMany({
      where: { published: true },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        label: r.label,
        place: r.place,
        childrenCount: r.childrenCount,
        dateText: r.dateText,
        summary: r.summary,
        photos: r.photos ?? [],
        albumUrl: r.albumUrl,
        order: r.order,
        address: r.address,
        mapsUrl: httpUrl(r.mapsUrl),
        websiteUrl: httpUrl(r.websiteUrl),
      })).map(withSlug);
  } catch {}
  return [...fx.VISITS].sort((a, b) => a.order - b.order).map(withSlug);
}

const httpUrl = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : null);

/** "Happy Life Children's Home" → "happy-life-childrens-home"; numbered if two places share a name. */
function withSlug(v: CommunityVisit, i: number, all: CommunityVisit[]): CommunityVisit {
  const base = (s: string) =>
    s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "visit";
  const mine = base(v.place);
  const before = all.slice(0, i).filter((x) => base(x.place) === mine).length;
  return { ...v, slug: before ? `${mine}-${before + 1}` : mine };
}

export async function getCommunityVisit(slug: string): Promise<CommunityVisit | null> {
  return (await getCommunityVisits()).find((v) => v.slug === slug) ?? null;
}

export async function getSchools(): Promise<School[]> {
  try {
    const rows = await prisma.school.findMany({
      where: { published: true },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({ name: r.name, note: r.note, order: r.order }));
  } catch {}
  return [...fx.SCHOOLS].sort((a, b) => a.order - b.order);
}

export type EventTicketView = { id: string; group: string; name: string; price: string; unit: string; covers: string; waMessage: string };

/** Published tickets & packages for an event page, in admin order. */
export async function getEventTickets(event: string): Promise<EventTicketView[]> {
  try {
    return await prisma.eventTicket.findMany({
      where: { event, published: true },
      orderBy: { order: "asc" },
      select: { id: true, group: true, name: true, price: true, unit: true, covers: true, waMessage: true },
    });
  } catch {
    return [];
  }
}

export type OpeningView = {
  id: string;
  slug: string;
  title: string;
  kind: "VOLUNTEER" | "PAID" | "TASK";
  summary: string;
  body: string;
  location: string | null;
  commitment: string | null;
  pay: string | null;
  certification: "NONE" | "OPTIONAL" | "REQUIRED";
  certNote: string | null;
  closesText: string | null;
  status: string;
};

const OPENING_SELECT = {
  id: true, slug: true, title: true, kind: true, summary: true, body: true, location: true,
  commitment: true, pay: true, certification: true, certNote: true, closesText: true, status: true,
} as const;

/** Published team openings ("Join our team"), open ones first. */
export async function getOpenings(): Promise<OpeningView[]> {
  try {
    return await prisma.opening.findMany({
      where: { published: true },
      orderBy: [{ status: "desc" }, { order: "asc" }, { createdAt: "desc" }],
      select: OPENING_SELECT,
    });
  } catch {
    return [];
  }
}

export async function getOpening(slug: string): Promise<OpeningView | null> {
  try {
    return await prisma.opening.findFirst({ where: { slug, published: true }, select: OPENING_SELECT });
  } catch {
    return null;
  }
}

export type EventDocumentView = {
  id: string;
  section: string;
  title: string;
  description: string;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
};

/** Published document slots for an event page (empty slots show "coming soon"). */
export async function getEventDocuments(event: string): Promise<EventDocumentView[]> {
  try {
    return await prisma.eventDocument.findMany({
      where: { event, published: true },
      orderBy: { order: "asc" },
      select: { id: true, section: true, title: true, description: true, fileUrl: true, fileName: true, fileSize: true },
    });
  } catch {
    return [];
  }
}

export type VideoClipView = {
  id: string;
  title: string;
  caption: string;
  videoUrl: string;
  posterUrl: string | null;
  fullUrl: string | null;
};

/** Published preview clips ticked for a page (see lib/video-clips.ts CLIP_PAGES). */
export async function getVideoClips(page: string): Promise<VideoClipView[]> {
  try {
    return await prisma.videoClip.findMany({
      where: { published: true, pages: { has: page } },
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      select: { id: true, title: true, caption: true, videoUrl: true, posterUrl: true, fullUrl: true },
      take: 12,
    });
  } catch {
    return [];
  }
}

export async function getSponsorTiers(): Promise<SponsorTier[]> {
  try {
    const rows = await prisma.sponsorTier.findMany({
      where: { published: true },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        name: r.name,
        price: r.price,
        featured: r.featured,
        benefits: r.benefits,
        order: r.order,
      }));
  } catch {}
  return [...fx.SPONSOR_TIERS].sort((a, b) => a.order - b.order);
}

export async function getTeam(): Promise<TeamMember[]> {
  try {
    const rows = await prisma.teamMember.findMany({
      where: { published: true },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        name: r.name,
        role: r.role,
        photoUrl: r.photoUrl,
        bio: r.bio,
        order: r.order,
      }));
  } catch {}
  return [...fx.TEAM].sort((a, b) => a.order - b.order);
}

export async function getTestimonials(tag?: string): Promise<Testimonial[]> {
  try {
    const rows = await prisma.testimonial.findMany({
      where: { published: true, ...(tag ? { eventTag: tag } : {}) },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        name: r.name,
        role: r.role,
        quote: r.quote,
        photoUrl: r.photoUrl,
        eventTag: r.eventTag,
        order: r.order,
      }));
  } catch {}
  return [...fx.TESTIMONIALS]
    .filter((t) => !tag || t.eventTag === tag)
    .sort((a, b) => a.order - b.order);
}

export async function getPartners(): Promise<Partner[]> {
  try {
    const rows = await prisma.partner.findMany({
      where: { published: true },
      orderBy: { order: "asc" },
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        name: r.name,
        logoUrl: r.logoUrl,
        url: r.url,
        order: r.order,
      }));
  } catch {}
  return [...fx.PARTNERS].sort((a, b) => a.order - b.order);
}

export async function getPageImages(): Promise<PageImageMap> {
  const map: PageImageMap = {};
  try {
    const rows = await prisma.pageImage.findMany();
    for (const r of rows) map[r.slot] = { url: r.url, alt: r.alt };
  } catch {}
  return map;
}

function mapPost(r: {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  body: string;
  coverUrl: string | null;
  author: string | null;
  publishedAt: Date | null;
}): Post {
  return {
    slug: r.slug,
    title: r.title,
    category: r.category,
    excerpt: r.excerpt,
    body: r.body,
    coverUrl: r.coverUrl,
    author: r.author,
    publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
  };
}

export async function getPosts(category?: string): Promise<Post[]> {
  try {
    const rows = await prisma.post.findMany({
      where: { published: true, ...(category ? { category } : {}) },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    });
    if (rows.length > 0) return rows.map(mapPost);
  } catch {}
  return [...fx.POSTS]
    .filter((p) => !category || p.category === category)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

export async function getPost(slug: string): Promise<Post | null> {
  try {
    const row = await prisma.post.findFirst({ where: { slug, published: true } });
    if (row) return mapPost(row);
  } catch {}
  return fx.POSTS.find((p) => p.slug === slug) ?? null;
}

export async function getPostSlugs(): Promise<string[]> {
  try {
    const rows = await prisma.post.findMany({
      where: { published: true },
      select: { slug: true },
    });
    if (rows.length > 0) return rows.map((r) => r.slug);
  } catch {}
  return fx.POSTS.map((p) => p.slug);
}

export async function getCohorts(): Promise<Cohort[]> {
  try {
    const rows = await prisma.cohort.findMany({
      where: { published: true },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        program: r.program,
        mode: r.mode,
        startText: r.startText,
        scheduleText: r.scheduleText,
        location: r.location,
        ageRange: r.ageRange,
        priceKes: r.priceKes,
        priceAmountKes: r.priceAmountKes,
        capacity: r.capacity,
        summary: r.summary,
        status: r.status,
        whatsappGroupUrl: r.whatsappGroupUrl,
        introVideoUrl: r.introVideoUrl,
        introPosterUrl: r.introPosterUrl,
        introFullUrl: r.introFullUrl,
        order: r.order,
      }));
  } catch {}
  return [...fx.COHORTS].sort((a, b) => a.order - b.order);
}

export async function getCohort(id: string): Promise<Cohort | null> {
  return (await getCohorts()).find((c) => c.id === id) ?? null;
}

export interface BookingByRef {
  id: string;
  status: string;
  name: string;
  email: string;
  phone: string | null;
  learnerName: string | null;
  amountClaimedKes: number | null;
  mpesaCode: string | null;
  paidAt: string | null;
  paymentClaimedAt: string | null;
  confirmedAt: string | null;
  createdAt: string;
  ref: string;
  cohort: {
    title: string;
    mode: string;
    startText: string;
    scheduleText: string;
    location: string | null;
    priceKes: string | null;
    priceAmountKes: number;
    whatsappGroupUrl: string | null;
  };
}

/** Look up a class booking by its opaque public reference (status page). */
export async function getBookingByRef(
  publicRef: string,
): Promise<BookingByRef | null> {
  try {
    const b = await prisma.cohortBooking.findUnique({
      where: { publicRef },
      include: { cohort: true },
    });
    if (!b) return null;
    return {
      id: b.id,
      status: b.status,
      name: b.name,
      email: b.email,
      phone: b.phone,
      learnerName: b.learnerName,
      amountClaimedKes: b.amountClaimedKes,
      mpesaCode: b.mpesaCode,
      paidAt: b.paidAt ? b.paidAt.toISOString() : null,
      paymentClaimedAt: b.paymentClaimedAt
        ? b.paymentClaimedAt.toISOString()
        : null,
      confirmedAt: b.confirmedAt ? b.confirmedAt.toISOString() : null,
      createdAt: b.createdAt.toISOString(),
      ref: `CLS-${b.id.slice(-6).toUpperCase()}`,
      cohort: {
        title: b.cohort.title,
        mode: b.cohort.mode,
        startText: b.cohort.startText,
        scheduleText: b.cohort.scheduleText,
        location: b.cohort.location,
        priceKes: b.cohort.priceKes,
        priceAmountKes: b.cohort.priceAmountKes,
        whatsappGroupUrl: b.cohort.whatsappGroupUrl,
      },
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------

export async function getProductCategories(): Promise<ProductCategory[]> {
  try {
    const rows = await prisma.productCategory.findMany({
      where: { published: true },
      orderBy: [{ order: "asc" }, { name: "asc" }],
    });
    if (rows.length > 0)
      return rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        summary: r.summary,
        imageUrl: r.imageUrl,
        order: r.order,
      }));
  } catch {}
  return [...fx.PRODUCT_CATEGORIES].sort((a, b) => a.order - b.order);
}

export async function getProductCategory(
  slug: string,
): Promise<ProductCategory | null> {
  return (await getProductCategories()).find((c) => c.slug === slug) ?? null;
}

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  body: string | null;
  priceKes: number;
  compareKes: number | null;
  noSale?: boolean;
  brand?: string | null;
  specs?: string | null;
  sku: string | null;
  stockQty: number | null;
  status: "AVAILABLE" | "SOLD_OUT" | "COMING_SOON";
  imageUrl: string | null;
  images: string[];
  featured: boolean;
  order: number;
  category?: { slug: string; name: string } | null;
};

function mapProduct(r: ProductRow): Product {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    summary: r.summary,
    body: r.body,
    priceKes: r.priceKes,
    compareKes: r.compareKes,
    noSale: r.noSale ?? false,
    brand: r.brand ?? null,
    specs: r.specs ?? null,
    sku: r.sku,
    stockQty: r.stockQty,
    status: r.status,
    imageUrl: r.imageUrl,
    images: r.images ?? [],
    featured: r.featured,
    categorySlug: r.category?.slug ?? null,
    categoryName: r.category?.name ?? null,
    order: r.order,
  };
}

export async function getProducts(categorySlug?: string): Promise<Product[]> {
  try {
    const rows = await prisma.product.findMany({
      where: {
        published: true,
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: { category: { select: { slug: true, name: true } } },
    });
    if (rows.length > 0) return rows.map(mapProduct);
  } catch {}
  return [...fx.PRODUCTS]
    .filter((p) => !categorySlug || p.categorySlug === categorySlug)
    .sort((a, b) => a.order - b.order);
}

export async function getFeaturedProducts(limit = 6): Promise<Product[]> {
  try {
    const rows = await prisma.product.findMany({
      where: { published: true, featured: true },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: { category: { select: { slug: true, name: true } } },
      take: limit,
    });
    if (rows.length > 0) return rows.map(mapProduct);
  } catch {}
  return [...fx.PRODUCTS].filter((p) => p.featured).slice(0, limit);
}

export async function getProduct(slug: string): Promise<Product | null> {
  try {
    const row = await prisma.product.findFirst({
      where: { slug, published: true },
      include: { category: { select: { slug: true, name: true } } },
    });
    if (row) return mapProduct(row);
  } catch {}
  return fx.PRODUCTS.find((p) => p.slug === slug) ?? null;
}

export async function getProductSlugs(): Promise<string[]> {
  try {
    const rows = await prisma.product.findMany({
      where: { published: true },
      select: { slug: true },
    });
    if (rows.length > 0) return rows.map((r) => r.slug);
  } catch {}
  return fx.PRODUCTS.map((p) => p.slug);
}

export async function getProductCategorySlugs(): Promise<string[]> {
  try {
    const rows = await prisma.productCategory.findMany({
      where: { published: true },
      select: { slug: true },
    });
    if (rows.length > 0) return rows.map((r) => r.slug);
  } catch {}
  return fx.PRODUCT_CATEGORIES.map((c) => c.slug);
}
