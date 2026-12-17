"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  projectSchema,
  eventSchema,
  visitSchema,
  schoolSchema,
  sponsorTierSchema,
  eventTicketSchema,
  statSchema,
  teamMemberSchema,
  testimonialSchema,
  pastPartnerSchema,
  postSchema,
  cohortSchema,
  productSchema,
  productCategorySchema,
  campaignSchema,
  videoClipSchema,
  eventDocumentSchema,
  openingSchema,
} from "@/lib/validators";
import { slugify } from "@/lib/join";
import { isOurDocUrl } from "@/lib/documents";
import { CLIP_PAGES } from "@/lib/video-clips";
import { PAGE_IMAGE_SLOT_KEYS } from "@/lib/page-images";
import {
  parseForm,
  splitList,
  guard,
  audit,
  fail,
  ok,
  type FormState,
} from "./helpers";

/** Public paths that must refresh when content changes. */
const SITE_PATHS = ["/", "/join", "/wrc", "/about", "/academy", "/iot", "/impact", "/events", "/build-fest", "/partner", "/contact", "/shop", "/support", "/nina"];
function revalidateSite() {
  for (const p of SITE_PATHS) revalidatePath(p);
}

// --------------------------------------------------------------------------
// Projects
// --------------------------------------------------------------------------
export async function saveProject(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(projectSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    slug: d.slug,
    title: d.title,
    category: d.category,
    summary: d.summary,
    body: d.body ?? null,
    tech: splitList(d.tech),
    imageUrl: d.imageUrl ?? null,
    featured: d.featured,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.project.update({ where: { id }, data })
      : await prisma.project.create({ data });
    await audit(null, id ? "update" : "create", "Project", row.id);
  } catch (e) {
    return fail(dbMessage(e, "slug"));
  }
  revalidateSite();
  redirect("/admin/content/projects?saved=1");
}

// --------------------------------------------------------------------------
// Events
// --------------------------------------------------------------------------
export async function saveEvent(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(eventSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;

  let stats: unknown = undefined;
  if (d.statsJson) {
    try {
      stats = JSON.parse(d.statsJson);
    } catch {
      return fail("Stats must be valid JSON, e.g. [{\"num\":\"100+\",\"label\":\"Attendees\"}]", {
        statsJson: "Invalid JSON",
      });
    }
  }

  const data = {
    slug: d.slug,
    title: d.title,
    dateText: d.dateText,
    status: d.status,
    summary: d.summary,
    body: d.body ?? null,
    stats: stats === undefined ? undefined : (stats as object),
    photos: splitList(d.photos),
    videoUrl: d.videoUrl ?? null,
    albumUrl: d.albumUrl ?? null,
    posterUrl: d.posterUrl ?? null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.event.update({ where: { id }, data })
      : await prisma.event.create({ data });
    await audit(null, id ? "update" : "create", "Event", row.id);
  } catch (e) {
    return fail(dbMessage(e, "slug"));
  }
  revalidateSite();
  redirect("/admin/content/events?saved=1");
}

/** Keep only real web links (people paste "www.x.com" — add https:// for them). */
function httpsOrNull(v: string | undefined | null): string | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

// --------------------------------------------------------------------------
// Community visits
// --------------------------------------------------------------------------
export async function saveVisit(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(visitSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    label: d.label,
    place: d.place,
    childrenCount: d.childrenCount ?? null,
    dateText: d.dateText ?? null,
    summary: d.summary,
    photos: splitList(d.photos),
    albumUrl: d.albumUrl ?? null,
    address: d.address ?? null,
    mapsUrl: httpsOrNull(d.mapsUrl),
    websiteUrl: httpsOrNull(d.websiteUrl),
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.communityVisit.update({ where: { id }, data })
      : await prisma.communityVisit.create({ data });
    await audit(null, id ? "update" : "create", "CommunityVisit", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/visits?saved=1");
}

// --------------------------------------------------------------------------
// Schools
// --------------------------------------------------------------------------
export async function saveSchool(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(schoolSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    name: d.name,
    note: d.note ?? null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.school.update({ where: { id }, data })
      : await prisma.school.create({ data });
    await audit(null, id ? "update" : "create", "School", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/schools?saved=1");
}

// --------------------------------------------------------------------------
// Sponsor tiers
// --------------------------------------------------------------------------
export async function saveSponsorTier(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(sponsorTierSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    name: d.name,
    price: d.price,
    benefits: splitList(d.benefits),
    featured: d.featured,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.sponsorTier.update({ where: { id }, data })
      : await prisma.sponsorTier.create({ data });
    await audit(null, id ? "update" : "create", "SponsorTier", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/sponsor-tiers?saved=1");
}

// --------------------------------------------------------------------------
// Event tickets & packages (WRC page)
// --------------------------------------------------------------------------
export async function saveEventTicket(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(eventTicketSchema, formData);
  if (!p.ok) return p.state;
  const data = p.data;
  try {
    const row = id
      ? await prisma.eventTicket.update({ where: { id }, data })
      : await prisma.eventTicket.create({ data });
    await audit(null, id ? "update" : "create", "EventTicket", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/wrc-tickets?saved=1");
}

// --------------------------------------------------------------------------
// Team openings ("Join our team")
// --------------------------------------------------------------------------
export async function saveOpening(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(openingSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const slug = d.slug || slugify(d.title);
  if (!slug) return fail("Please check the highlighted fields.", { slug: "Add a slug" });
  const data = {
    title: d.title,
    slug,
    kind: d.kind,
    status: d.status,
    summary: d.summary,
    body: d.body,
    commitment: d.commitment ?? null,
    location: d.location ?? null,
    pay: d.pay ?? null,
    certification: d.certification,
    certNote: d.certNote ?? null,
    closesText: d.closesText ?? null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.opening.update({ where: { id }, data })
      : await prisma.opening.create({ data });
    await audit(null, id ? "update" : "create", "Opening", row.id);
  } catch (e) {
    return fail(dbMessage(e, "slug"));
  }
  revalidatePath("/join");
  revalidatePath(`/join/${slug}`);
  redirect("/admin/content/openings?saved=1");
}

// --------------------------------------------------------------------------
// Event documents (WRC downloads): slots that get a file uploaded later
// --------------------------------------------------------------------------
export async function saveEventDocument(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(eventDocumentSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  if (d.fileUrl && !isOurDocUrl(d.fileUrl)) return fail("Please upload the file again.", { fileUrl: "Upload the file with the button." });
  const data = {
    event: d.event,
    section: d.section,
    title: d.title,
    description: d.description,
    fileUrl: d.fileUrl ?? null,
    fileName: d.fileUrl ? d.fileName ?? null : null,
    fileSize: d.fileUrl ? d.fileSize ?? null : null,
    published: d.published,
    order: d.order,
  };
  let oldUrl: string | null = null;
  try {
    if (id) oldUrl = (await prisma.eventDocument.findUnique({ where: { id }, select: { fileUrl: true } }))?.fileUrl ?? null;
    const row = id
      ? await prisma.eventDocument.update({ where: { id }, data })
      : await prisma.eventDocument.create({ data });
    await audit(null, id ? "update" : "create", "EventDocument", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  // A replaced or removed file is deleted from storage, so old versions don't linger.
  if (oldUrl && oldUrl !== data.fileUrl && oldUrl.startsWith("https://") && process.env.BLOB_READ_WRITE_TOKEN) {
    const { del } = await import("@vercel/blob");
    await del(oldUrl, { token: process.env.BLOB_READ_WRITE_TOKEN }).catch(() => {});
  }
  revalidateSite();
  redirect("/admin/content/wrc-documents?saved=1");
}

// --------------------------------------------------------------------------
// Video clips (short previews that link to the full video on social media)
// --------------------------------------------------------------------------
export async function saveVideoClip(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(videoClipSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const allowed = new Set<string>(CLIP_PAGES.map((x) => x.value));
  const pages = [...new Set(formData.getAll("pages").map(String))].filter((x) => allowed.has(x));
  const data = {
    title: d.title,
    caption: d.caption,
    videoUrl: d.videoUrl,
    posterUrl: d.posterUrl ?? null,
    fullUrl: d.fullUrl ?? null,
    pages,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.videoClip.update({ where: { id }, data })
      : await prisma.videoClip.create({ data });
    await audit(null, id ? "update" : "create", "VideoClip", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/video-clips?saved=1");
}

// --------------------------------------------------------------------------
// Team members
// --------------------------------------------------------------------------
export async function saveTeamMember(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(teamMemberSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    name: d.name,
    role: d.role,
    photoUrl: d.photoUrl ?? null,
    bio: d.bio ?? null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.teamMember.update({ where: { id }, data })
      : await prisma.teamMember.create({ data });
    await audit(null, id ? "update" : "create", "TeamMember", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/team?saved=1");
}

// --------------------------------------------------------------------------
// Testimonials
// --------------------------------------------------------------------------
export async function saveTestimonial(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(testimonialSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    name: d.name,
    role: d.role,
    quote: d.quote,
    photoUrl: d.photoUrl ?? null,
    eventTag: d.eventTag || "coffee-and-solder",
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.testimonial.update({ where: { id }, data })
      : await prisma.testimonial.create({ data });
    await audit(null, id ? "update" : "create", "Testimonial", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/testimonials?saved=1");
}

// --------------------------------------------------------------------------
// Partners
// --------------------------------------------------------------------------
export async function savePartner(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(pastPartnerSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    name: d.name,
    logoUrl: d.logoUrl ?? null,
    url: d.url ?? null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.partner.update({ where: { id }, data })
      : await prisma.partner.create({ data });
    await audit(null, id ? "update" : "create", "Partner", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/partners?saved=1");
}

// --------------------------------------------------------------------------
// Blog / tech-news posts
// --------------------------------------------------------------------------
export async function savePost(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(postSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;

  let publishedAt: Date | null | undefined;
  if (d.published) {
    const existing = id
      ? await prisma.post.findUnique({ where: { id }, select: { publishedAt: true } })
      : null;
    publishedAt = existing?.publishedAt ?? new Date();
  } else {
    publishedAt = null;
  }

  const data = {
    title: d.title,
    slug: d.slug,
    category: d.category,
    excerpt: d.excerpt,
    body: d.body,
    coverUrl: d.coverUrl ?? null,
    author: d.author ?? null,
    published: d.published,
    publishedAt,
  };
  try {
    const row = id
      ? await prisma.post.update({ where: { id }, data })
      : await prisma.post.create({ data });
    await audit(null, id ? "update" : "create", "Post", row.id);
  } catch (e) {
    return fail(dbMessage(e, "slug"));
  }
  revalidateSite();
  revalidatePath("/blog");
  redirect("/admin/content/posts?saved=1");
}

// --------------------------------------------------------------------------
// Class cohorts
// --------------------------------------------------------------------------
export async function saveCohort(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(cohortSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    title: d.title,
    program: d.program,
    mode: d.mode,
    startText: d.startText,
    scheduleText: d.scheduleText,
    location: d.location ?? null,
    ageRange: d.ageRange ?? null,
    priceKes: d.priceKes ?? null,
    priceAmountKes: d.priceAmountKes,
    capacity: d.capacity ?? null,
    summary: d.summary,
    status: d.status,
    whatsappGroupUrl: d.whatsappGroupUrl ?? null,
    introVideoUrl: d.introVideoUrl ?? null,
    introPosterUrl: d.introPosterUrl ?? null,
    introFullUrl: d.introFullUrl ?? null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.cohort.update({ where: { id }, data })
      : await prisma.cohort.create({ data });
    await audit(null, id ? "update" : "create", "Cohort", row.id);
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  redirect("/admin/content/cohorts?saved=1");
}

// --------------------------------------------------------------------------
// Shop — product categories
// --------------------------------------------------------------------------
export async function saveProductCategory(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(productCategorySchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    name: d.name,
    slug: d.slug,
    summary: d.summary ?? null,
    imageUrl: d.imageUrl ?? null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.productCategory.update({ where: { id }, data })
      : await prisma.productCategory.create({ data });
    await audit(null, id ? "update" : "create", "ProductCategory", row.id);
  } catch (e) {
    return fail(dbMessage(e, "slug"));
  }
  revalidateSite();
  redirect("/admin/content/product-categories?saved=1");
}

// --------------------------------------------------------------------------
// Shop — products
// --------------------------------------------------------------------------
export async function saveProduct(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(productSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    name: d.name,
    slug: d.slug,
    summary: d.summary,
    body: d.body ?? null,
    priceKes: d.priceKes,
    compareKes: d.compareKes ?? null,
    noSale: d.noSale,
    brand: d.brand ?? null,
    specs: d.specs ?? null,
    sku: d.sku ?? null,
    stockQty: d.stockQty ?? null,
    status: d.status,
    imageUrl: d.imageUrl ?? null,
    images: splitList(d.images),
    featured: d.featured,
    categoryId: d.categoryId || null,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.product.update({ where: { id }, data })
      : await prisma.product.create({ data });
    await audit(null, id ? "update" : "create", "Product", row.id);
  } catch (e) {
    return fail(dbMessage(e, "slug"));
  }
  revalidateSite();
  redirect("/admin/content/products?saved=1");
}

export async function saveCampaign(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(campaignSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    title: d.title,
    slug: d.slug,
    summary: d.summary,
    body: d.body ?? null,
    imageUrl: d.imageUrl ?? null,
    images: splitList(d.images),
    needs: d.needs.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    goalKes: d.goalKes,
    productName: d.productName ?? null,
    productUrl: httpsOrNull(d.productUrl),
    videoUrl: d.videoUrl ?? null,
    offlineRaisedKes: d.offlineRaisedKes,
    status: d.status,
    featured: d.featured,
    published: d.published,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.campaign.update({ where: { id }, data })
      : await prisma.campaign.create({ data });
    await audit(null, id ? "update" : "create", "Campaign", row.id);
  } catch (e) {
    return fail(dbMessage(e, "slug"));
  }
  revalidateSite();
  redirect("/admin/content/campaigns?saved=1");
}

// --------------------------------------------------------------------------
// Fixed page images
// --------------------------------------------------------------------------
export async function savePageImages(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  try {
    for (const slot of PAGE_IMAGE_SLOT_KEYS) {
      const url = String(formData.get(`url:${slot}`) ?? "").trim() || null;
      const alt = String(formData.get(`alt:${slot}`) ?? "").trim() || null;
      await prisma.pageImage.upsert({
        where: { slot },
        update: { url, alt },
        create: { slot, url, alt },
      });
    }
    await audit(null, "update", "PageImage", "all");
  } catch (e) {
    return fail(dbMessage(e));
  }
  revalidateSite();
  return ok("Page images saved.");
}

// --------------------------------------------------------------------------
// Site stats
// --------------------------------------------------------------------------
export async function saveStat(
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await guard("EDITOR");
  const p = parseForm(statSchema, formData);
  if (!p.ok) return p.state;
  const d = p.data;
  const data = {
    key: d.key,
    num: d.num,
    label: d.label,
    group: d.group,
    order: d.order,
  };
  try {
    const row = id
      ? await prisma.siteStat.update({ where: { id }, data })
      : await prisma.siteStat.create({ data });
    await audit(null, id ? "update" : "create", "SiteStat", row.id);
  } catch (e) {
    return fail(dbMessage(e, "key"));
  }
  revalidateSite();
  redirect("/admin/content/stats?saved=1");
}

// --------------------------------------------------------------------------
// Shared row operations (delete / publish toggle / reorder)
// --------------------------------------------------------------------------
type Model =
  | "project"
  | "event"
  | "communityVisit"
  | "school"
  | "sponsorTier"
  | "eventTicket"
  | "siteStat"
  | "teamMember"
  | "testimonial"
  | "partner"
  | "post"
  | "cohort"
  | "product"
  | "productCategory"
  | "campaign"
  | "videoClip"
  | "eventDocument"
  | "opening";

const RETURN: Record<Model, string> = {
  project: "/admin/content/projects",
  event: "/admin/content/events",
  communityVisit: "/admin/content/visits",
  school: "/admin/content/schools",
  sponsorTier: "/admin/content/sponsor-tiers",
  eventTicket: "/admin/content/wrc-tickets",
  siteStat: "/admin/content/stats",
  teamMember: "/admin/content/team",
  testimonial: "/admin/content/testimonials",
  partner: "/admin/content/partners",
  post: "/admin/content/posts",
  cohort: "/admin/content/cohorts",
  product: "/admin/content/products",
  productCategory: "/admin/content/product-categories",
  campaign: "/admin/content/campaigns",
  videoClip: "/admin/content/video-clips",
  eventDocument: "/admin/content/wrc-documents",
  opening: "/admin/content/openings",
};

interface Delegate {
  delete: (args: { where: { id: string } }) => Promise<unknown>;
  update: (args: {
    where: { id: string };
    data: Record<string, unknown>;
  }) => Promise<{ order?: number }>;
  findUnique: (args: {
    where: { id: string };
  }) => Promise<{ order?: number } | null>;
}
function delegate(model: Model): Delegate {
  return (prisma as unknown as Record<Model, Delegate>)[model];
}

export async function deleteRow(model: Model, id: string): Promise<void> {
  await guard("EDITOR");
  await delegate(model).delete({ where: { id } });
  await audit(null, "delete", model, id);
  revalidateSite();
  revalidatePath(RETURN[model]);
}

export async function togglePublished(
  model: Exclude<Model, "siteStat">,
  id: string,
  next: boolean,
): Promise<void> {
  await guard("EDITOR");
  await delegate(model).update({ where: { id }, data: { published: next } });
  revalidateSite();
  revalidatePath(RETURN[model]);
}

export async function nudgeOrder(
  model: Model,
  id: string,
  delta: number,
): Promise<void> {
  await guard("EDITOR");
  const row = await delegate(model).findUnique({ where: { id } });
  if (!row) return;
  await delegate(model).update({
    where: { id },
    data: { order: Math.max(0, (row.order ?? 0) + delta) },
  });
  revalidateSite();
  revalidatePath(RETURN[model]);
}

function dbMessage(e: unknown, uniqueField?: string): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes("Unique constraint") && uniqueField) {
    return `That ${uniqueField} is already taken — choose another.`;
  }
  console.error("[content:error]", e);
  return "Could not save. Please try again.";
}
