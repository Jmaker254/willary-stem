import "server-only";
import { prisma } from "@/lib/db";
import type { Field } from "@/components/admin/ContentForm";
import {
  saveProject,
  saveEvent,
  saveVisit,
  saveSchool,
  saveSponsorTier,
  saveEventTicket,
  saveStat,
  saveTeamMember,
  saveTestimonial,
  savePartner,
  savePost,
  saveCohort,
  saveProduct,
  saveProductCategory,
  saveCampaign,
  saveVideoClip,
  saveEventDocument,
  saveOpening,
} from "@/actions/admin/content";
import { KIND_LABEL } from "@/lib/join";
import { docLabel } from "@/lib/documents";
import { CLIP_PAGES, platformOf } from "@/lib/video-clips";
import type { FormState } from "@/lib/form";

export type ContentKey =
  | "projects"
  | "events"
  | "visits"
  | "schools"
  | "sponsor-tiers"
  | "wrc-tickets"
  | "stats"
  | "team"
  | "testimonials"
  | "partners"
  | "posts"
  | "cohorts"
  | "products"
  | "product-categories"
  | "campaigns"
  | "video-clips"
  | "wrc-documents"
  | "openings";

interface Entry {
  key: ContentKey;
  singular: string;
  plural: string;
  model:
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
  canPublish: boolean;
  fields: Field[];
  columns: { header: string; get: (row: Record<string, unknown>) => string }[];
  list: () => Promise<Record<string, unknown>[]>;
  find: (id: string) => Promise<Record<string, unknown> | null>;
  save: (id: string | null, prev: FormState, fd: FormData) => Promise<FormState>;
}

const s = (v: unknown) => (v == null ? "" : String(v));

export const REGISTRY: Record<ContentKey, Entry> = {
  projects: {
    key: "projects",
    singular: "project",
    plural: "Projects",
    model: "project",
    canPublish: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", hint: "lowercase-with-hyphens; used in /lab#slug" },
      { name: "category", label: "Category", type: "select", options: ["ROBOT", "PCB", "IOT"] },
      { name: "summary", label: "Summary", type: "textarea", rows: 4 },
      { name: "body", label: "Body (Markdown, optional)", type: "textarea", rows: 8 },
      { name: "tech", label: "Tech tags", type: "list", hint: "One per line or comma-separated" },
      { name: "imageUrl", label: "Image or video", type: "media", hint: "Shown on the project. Upload or paste a URL." },
      { name: "featured", label: "Featured on the home page", type: "checkbox" },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Title", get: (r) => s(r.title) },
      { header: "Category", get: (r) => s(r.category) },
      { header: "Featured", get: (r) => (r.featured ? "★" : "") },
    ],
    list: () => prisma.project.findMany({ orderBy: [{ order: "asc" }, { title: "asc" }] }),
    find: (id) => prisma.project.findUnique({ where: { id } }),
    save: saveProject,
  },

  events: {
    key: "events",
    singular: "event",
    plural: "Events",
    model: "event",
    canPublish: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text" },
      { name: "dateText", label: "Date text", type: "text", hint: 'e.g. "Monthly" or "21 November 2026"' },
      { name: "status", label: "Status", type: "select", options: ["UPCOMING", "PAST"] },
      { name: "summary", label: "Summary", type: "textarea", rows: 4 },
      { name: "body", label: "Body (Markdown, optional)", type: "textarea", rows: 6 },
      {
        name: "statsJson",
        label: "Stats (JSON array, optional)",
        type: "textarea",
        rows: 3,
        hint: '[{"num":"267","label":"Sign-ups"}]',
      },
      {
        name: "videoUrl",
        label: "Feature video (optional)",
        type: "media",
        hint: "MP4/WebM upload or a YouTube/Vimeo link. Shown at the top of a past event.",
      },
      {
        name: "photos",
        label: "Photos & videos (slideshow)",
        type: "media-list",
        hint: "Upload or paste URLs. A few show on the page; the rest live in the album below.",
      },
      {
        name: "albumUrl",
        label: "Full album link (Google Photos, optional)",
        type: "url",
        hint: 'Adds a "See all photos →" button under the slideshow.',
      },
      {
        name: "posterUrl",
        label: "Full-screen poster (upcoming events)",
        type: "media",
        hint: "Portrait image. Fills the screen behind the BuildFest page as a fixed background.",
      },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Title", get: (r) => s(r.title) },
      { header: "When", get: (r) => s(r.dateText) },
      { header: "Status", get: (r) => s(r.status) },
    ],
    list: () => prisma.event.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.event.findUnique({ where: { id } }),
    save: saveEvent,
  },

  visits: {
    key: "visits",
    singular: "community visit",
    plural: "Community visits",
    model: "communityVisit",
    canPublish: true,
    fields: [
      { name: "label", label: "Label", type: "text", hint: 'e.g. "Visit I"' },
      { name: "place", label: "Place", type: "text", required: true },
      { name: "childrenCount", label: "Children reached (optional)", type: "number" },
      { name: "dateText", label: "Date text (optional)", type: "text" },
      { name: "summary", label: "Summary", type: "textarea", rows: 4 },
      {
        name: "photos",
        label: "Photos & videos",
        type: "media-list",
        hint: "A few show in the Impact gallery; link the full album below.",
      },
      {
        name: "albumUrl",
        label: "Full album link (Google Photos, optional)",
        type: "url",
      },
      {
        name: "address",
        label: "Location for the map",
        type: "text",
        hint: 'Address or place as you\'d type it into Google Maps, e.g. "Upendo Children\'s Home, Zimmerman, Nairobi".',
      },
      {
        name: "mapsUrl",
        label: "Exact Google Maps pin (optional)",
        type: "url",
        hint: "In Google Maps: find the place → Share → Copy link, and paste it here.",
      },
      {
        name: "websiteUrl",
        label: "The home's own website or Facebook page (optional)",
        type: "url",
        hint: "Lets visitors check the home is real. Shown as a button on the visit page.",
      },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Label", get: (r) => s(r.label) },
      { header: "Place", get: (r) => s(r.place) },
      { header: "Children", get: (r) => s(r.childrenCount) },
    ],
    list: () => prisma.communityVisit.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.communityVisit.findUnique({ where: { id } }),
    save: saveVisit,
  },

  schools: {
    key: "schools",
    singular: "school",
    plural: "Schools",
    model: "school",
    canPublish: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "note", label: "Note (optional)", type: "textarea", rows: 3 },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Name", get: (r) => s(r.name) },
      { header: "Note", get: (r) => s(r.note).slice(0, 60) },
    ],
    list: () => prisma.school.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.school.findUnique({ where: { id } }),
    save: saveSchool,
  },

  "sponsor-tiers": {
    key: "sponsor-tiers",
    singular: "sponsor tier",
    plural: "Sponsor tiers",
    model: "sponsorTier",
    canPublish: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "price", label: "Price", type: "text", hint: 'e.g. "KES TBC" or "KES 250,000"' },
      { name: "benefits", label: "Benefits", type: "list", hint: "One per line" },
      { name: "featured", label: "Featured (highlighted card)", type: "checkbox" },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Name", get: (r) => s(r.name) },
      { header: "Price", get: (r) => s(r.price) },
      { header: "Featured", get: (r) => (r.featured ? "★" : "") },
    ],
    list: () => prisma.sponsorTier.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.sponsorTier.findUnique({ where: { id } }),
    save: saveSponsorTier,
  },

  "wrc-tickets": {
    key: "wrc-tickets",
    singular: "ticket / package",
    plural: "WRC tickets & packages",
    model: "eventTicket",
    canPublish: true,
    fields: [
      { name: "group", label: "Section", type: "select", options: ["schools", "visitors", "companies"] },
      { name: "name", label: "Name", type: "text", required: true, hint: 'e.g. "School team (competing)"' },
      { name: "price", label: "Price", type: "text", hint: 'e.g. "KSh 4,000". Leave empty to show "Price coming soon".' },
      { name: "unit", label: "Per", type: "text", hint: 'e.g. "per team", "per learner" (optional)' },
      { name: "covers", label: "What it covers", type: "textarea", rows: 2 },
      { name: "waMessage", label: "WhatsApp message", type: "textarea", rows: 5, hint: "Pre-filled when someone taps Book. Leave empty for a standard message." },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Section", get: (r) => s(r.group) },
      { header: "Name", get: (r) => s(r.name) },
      { header: "Price", get: (r) => s(r.price) || "— (coming soon)" },
    ],
    list: () => prisma.eventTicket.findMany({ orderBy: [{ group: "desc" }, { order: "asc" }] }),
    find: (id) => prisma.eventTicket.findUnique({ where: { id } }),
    save: saveEventTicket,
  },

  stats: {
    key: "stats",
    singular: "stat",
    plural: "Stats",
    model: "siteStat",
    canPublish: false,
    fields: [
      { name: "key", label: "Key", type: "text", hint: "lowercase_with_underscores; unique" },
      { name: "num", label: "Number", type: "text", hint: 'e.g. "66" or "1,000+". The children_* stats are calculated automatically from Community visits, so whatever you type there is ignored.' },
      { name: "label", label: "Label", type: "text" },
      { name: "group", label: "Group", type: "select", options: ["home", "about", "partner"] },
      { name: "order", label: "Order", type: "number", hint: "Home page: the first 3 show in the top banner, the rest further down (so no number appears twice)." },
    ],
    columns: [
      { header: "Key", get: (r) => s(r.key) },
      { header: "Number", get: (r) => s(r.num) },
      { header: "Label", get: (r) => s(r.label) },
      { header: "Group", get: (r) => s(r.group) },
    ],
    list: () => prisma.siteStat.findMany({ orderBy: [{ group: "asc" }, { order: "asc" }] }),
    find: (id) => prisma.siteStat.findUnique({ where: { id } }),
    save: saveStat,
  },

  team: {
    key: "team",
    singular: "team member",
    plural: "Team",
    model: "teamMember",
    canPublish: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "role", label: "Role", type: "text", hint: 'e.g. "Founder & Robotics Engineer"' },
      { name: "photoUrl", label: "Photo", type: "media", hint: "Square headshot works best." },
      { name: "bio", label: "Short bio", type: "textarea", rows: 3 },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Name", get: (r) => s(r.name) },
      { header: "Role", get: (r) => s(r.role) },
    ],
    list: () => prisma.teamMember.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.teamMember.findUnique({ where: { id } }),
    save: saveTeamMember,
  },

  testimonials: {
    key: "testimonials",
    singular: "testimonial",
    plural: "Testimonials",
    model: "testimonial",
    canPublish: true,
    fields: [
      { name: "quote", label: "Quote", type: "textarea", rows: 4, required: true },
      { name: "name", label: "Name", type: "text", required: true },
      { name: "role", label: "Role / context", type: "text", hint: 'e.g. "Panelist" or "Attendee, Edition I"' },
      { name: "photoUrl", label: "Photo (optional)", type: "media" },
      {
        name: "eventTag",
        label: "Event tag",
        type: "text",
        hint: 'Which event this is about. Use "coffee-and-solder" to show it on the Events page.',
      },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Name", get: (r) => s(r.name) },
      { header: "Role", get: (r) => s(r.role) },
      { header: "Tag", get: (r) => s(r.eventTag) },
    ],
    list: () => prisma.testimonial.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.testimonial.findUnique({ where: { id } }),
    save: saveTestimonial,
  },

  partners: {
    key: "partners",
    singular: "partner",
    plural: "Partners",
    model: "partner",
    canPublish: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "logoUrl", label: "Logo", type: "media", hint: "Transparent PNG/SVG works best." },
      { name: "url", label: "Website (optional)", type: "url" },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Name", get: (r) => s(r.name) },
      { header: "Website", get: (r) => s(r.url) },
    ],
    list: () => prisma.partner.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.partner.findUnique({ where: { id } }),
    save: savePartner,
  },

  posts: {
    key: "posts",
    singular: "post",
    plural: "Blog & news",
    model: "post",
    canPublish: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", hint: "lowercase-with-hyphens; used in /blog/<slug>" },
      { name: "category", label: "Type", type: "select", options: ["blog", "news"] },
      { name: "excerpt", label: "Excerpt / summary", type: "textarea", rows: 3 },
      { name: "coverUrl", label: "Cover image", type: "media" },
      { name: "author", label: "Author (optional)", type: "text" },
      { name: "body", label: "Body (Markdown)", type: "textarea", rows: 16 },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order (rarely needed)", type: "number" },
    ],
    columns: [
      { header: "Title", get: (r) => s(r.title) },
      { header: "Type", get: (r) => s(r.category) },
      { header: "Published", get: (r) => (r.published ? "●" : "—") },
    ],
    list: () =>
      prisma.post.findMany({ orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }] }),
    find: (id) => prisma.post.findUnique({ where: { id } }),
    save: savePost,
  },

  cohorts: {
    key: "cohorts",
    singular: "class cohort",
    plural: "Class cohorts",
    model: "cohort",
    canPublish: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "program", label: "Program", type: "text", hint: 'e.g. "Coding", "Robotics", "Electronics", "Bootcamp"' },
      { name: "mode", label: "Mode", type: "select", options: ["PHYSICAL", "ONLINE", "HYBRID"] },
      { name: "status", label: "Status", type: "select", options: ["OPEN", "UPCOMING", "FULL", "CLOSED"] },
      { name: "startText", label: "Start", type: "text", hint: 'e.g. "Starts Saturday, 10 January 2026"' },
      { name: "scheduleText", label: "Schedule", type: "text", hint: 'e.g. "Saturdays, 9–11 AM · 8 weeks"' },
      { name: "location", label: "Location (physical / hybrid)", type: "text" },
      { name: "ageRange", label: "Age range", type: "text", hint: 'e.g. "Ages 8–13"' },
      { name: "priceKes", label: "Price (display text)", type: "text", hint: 'e.g. "KES 6,000" or "Free"' },
      { name: "priceAmountKes", label: "Price to charge (KES, 0 = free)", type: "number", hint: "Numeric amount collected via M-Pesa. 0 skips the payment step." },
      { name: "capacity", label: "Capacity (optional)", type: "number" },
      { name: "summary", label: "Summary", type: "textarea", rows: 3 },
      { name: "whatsappGroupUrl", label: "WhatsApp group invite link (optional)", type: "url", hint: "Shown to students once their payment is confirmed, e.g. https://chat.whatsapp.com/XXXXXXXXXX" },
      { name: "introVideoUrl", label: "Intro video (optional)", type: "media", hint: "A short clip (30–90 s) explaining the class: what they will build and learn. Shown on the class card so parents see it before booking. Upload an MP4 or paste a YouTube link." },
      { name: "introPosterUrl", label: "Intro video cover image (optional)", type: "media", hint: "Shown before the video plays. Without one, the first frame is used." },
      { name: "introFullUrl", label: "Full intro video link (optional)", type: "url", hint: "The longer version on TikTok, Instagram or YouTube." },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Title", get: (r) => s(r.title) },
      { header: "Mode", get: (r) => s(r.mode) },
      { header: "Start", get: (r) => s(r.startText) },
      { header: "Status", get: (r) => s(r.status) },
    ],
    list: () => prisma.cohort.findMany({ orderBy: { order: "asc" } }),
    find: (id) => prisma.cohort.findUnique({ where: { id } }),
    save: saveCohort,
  },

  "product-categories": {
    key: "product-categories",
    singular: "product category",
    plural: "Product categories",
    model: "productCategory",
    canPublish: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", hint: "lowercase-with-hyphens; used in shop.willarystem.com/c/<slug>" },
      { name: "summary", label: "Summary (optional)", type: "textarea", rows: 3 },
      { name: "imageUrl", label: "Category image (optional)", type: "media", hint: "Shown on the shop landing page." },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Name", get: (r) => s(r.name) },
      { header: "Slug", get: (r) => s(r.slug) },
    ],
    list: () =>
      prisma.productCategory.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] }),
    find: (id) => prisma.productCategory.findUnique({ where: { id } }),
    save: saveProductCategory,
  },

  products: {
    key: "products",
    singular: "product",
    plural: "Products",
    model: "product",
    canPublish: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", hint: "lowercase-with-hyphens; used in shop.willarystem.com/<slug>" },
      { name: "categoryId", label: "Category", type: "select", options: [""] },
      { name: "summary", label: "Summary", type: "textarea", rows: 3, hint: "Shown on product cards and the listing." },
      { name: "body", label: "Description (Markdown, optional)", type: "textarea", rows: 8 },
      { name: "priceKes", label: "Price (KES)", type: "number", hint: "Whole shillings." },
      { name: "compareKes", label: "Compare-at price (KES, optional)", type: "number", hint: 'Shows a strike-through "was" price. Only use a price you really charged before.' },
      { name: "noSale", label: "Leave this product out of the shop-wide sale", type: "checkbox" },
      { name: "brand", label: "Brand (optional)", type: "text", hint: "e.g. Arduino, Raspberry Pi, Keyestudio. Shown on cards and in the brand strip." },
      { name: "specs", label: "Specifications (optional)", type: "textarea", rows: 6, hint: 'One per line: Name | Value, e.g. "Voltage | 5 V" or "Interface | I2C".' },
      { name: "stockQty", label: "Stock quantity (optional)", type: "number", hint: "Leave blank if you don't track stock." },
      { name: "sku", label: "SKU (optional)", type: "text" },
      { name: "status", label: "Status", type: "select", options: ["AVAILABLE", "SOLD_OUT", "COMING_SOON"] },
      { name: "imageUrl", label: "Main image", type: "media", hint: "Upload or paste a URL." },
      { name: "images", label: "Gallery (optional)", type: "media-list", hint: "Extra photos shown on the product page." },
      { name: "featured", label: "Featured on the shop landing page", type: "checkbox" },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Name", get: (r) => s(r.name) },
      {
        header: "Category",
        get: (r) => s((r.category as { name?: string } | null)?.name),
      },
      { header: "Price", get: (r) => `KES ${s(r.priceKes)}${r.noSale ? " (no sale)" : ""}` },
      { header: "Status", get: (r) => s(r.status).toLowerCase().replace("_", " ") },
      { header: "Featured", get: (r) => (r.featured ? "★" : "") },
    ],
    list: () =>
      prisma.product.findMany({
        orderBy: [{ order: "asc" }, { name: "asc" }],
        include: { category: true },
      }),
    find: (id) =>
      prisma.product.findUnique({ where: { id }, include: { category: true } }),
    save: saveProduct,
  },

  openings: {
    key: "openings",
    singular: "opening",
    plural: "Team openings",
    model: "opening",
    canPublish: true,
    fields: [
      { name: "title", label: "Role title", type: "text", required: true, hint: 'e.g. "Customer & partnership outreach — WRC 2027"' },
      { name: "kind", label: "Type", type: "select", options: [
        { value: "VOLUNTEER", label: "Volunteer" },
        { value: "PAID", label: "Paid role" },
        { value: "TASK", label: "Paid task / contract (e.g. accounting, outreach)" },
      ] },
      { name: "status", label: "Applications", type: "select", options: [
        { value: "OPEN", label: "Open: taking applications" },
        { value: "CLOSED", label: "Closed: page stays, form is off" },
      ] },
      { name: "summary", label: "Short summary", type: "textarea", rows: 2, hint: "One or two sentences shown on the list of roles." },
      { name: "body", label: "About the role", type: "textarea", rows: 8, hint: "What they will do and what you're looking for. One point per line." },
      { name: "commitment", label: "Time commitment (optional)", type: "text", hint: 'e.g. "Part-time, Jan–Mar 2027" or "Event day only, 13 March"' },
      { name: "location", label: "Where (optional)", type: "text", hint: 'e.g. "Nairobi / remote"' },
      { name: "pay", label: "Pay (optional)", type: "text", hint: 'e.g. "KSh 15,000 per month" or "Commission". Leave empty to not show pay.' },
      { name: "certification", label: "Certificate", type: "select", options: [
        { value: "NONE", label: "Not needed" },
        { value: "OPTIONAL", label: "Optional: applicants may attach one" },
        { value: "REQUIRED", label: "Required: applicants must attach one" },
      ] },
      { name: "certNote", label: "Which certificate? (optional)", type: "text", hint: 'e.g. "CPA Part II or higher"' },
      { name: "closesText", label: "Apply by (optional)", type: "text", hint: 'e.g. "15 January 2027"' },
      { name: "slug", label: "Web address (optional)", type: "text", hint: "Made from the title if empty: willarystem.com/join/<this>" },
      { name: "published", label: "Published (show on willarystem.com/join)", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Role", get: (r) => s(r.title) },
      { header: "Type", get: (r) => KIND_LABEL[s(r.kind)] ?? s(r.kind) },
      { header: "Applications", get: (r) => (r.status === "OPEN" ? "Open" : "Closed") + ` · ${(r._count as { applications: number })?.applications ?? 0} received` },
    ],
    list: () => prisma.opening.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }], include: { _count: { select: { applications: true } } } }),
    find: (id) => prisma.opening.findUnique({ where: { id } }),
    save: saveOpening,
  },

  "wrc-documents": {
    key: "wrc-documents",
    singular: "document",
    plural: "WRC documents",
    model: "eventDocument",
    canPublish: true,
    fields: [
      { name: "section", label: "Section", type: "select", options: [
        { value: "schools", label: "Information for schools & teachers" },
        { value: "rules", label: "Category rules" },
        { value: "sponsors", label: "Sponsors & exhibitors" },
        { value: "invite", label: "Teacher invitation (not listed; emailed to confirmed teachers)" },
      ] },
      { name: "title", label: "Title", type: "text", required: true },
      { name: "description", label: "Short description (optional)", type: "textarea", rows: 2 },
      { name: "fileUrl", label: "File", type: "document", hint: "PDF (best), Word, PowerPoint or Excel, up to 25 MB. Replacing a file swaps it on the website straight away; the old file is deleted. Check the name (Willary Robotics Competition), date (13 March 2027) and email are right before uploading." },
      { name: "published", label: "Published (show on the WRC page)", type: "checkbox" },
      { name: "order", label: "Order", type: "number", hint: "Lower numbers show first within a section." },
    ],
    columns: [
      { header: "Section", get: (r) => ({ schools: "Schools & teachers", rules: "Category rules", sponsors: "Sponsors & exhibitors", invite: "Teacher invitation (emailed only)" } as Record<string, string>)[s(r.section)] ?? s(r.section) },
      { header: "Title", get: (r) => s(r.title) },
      { header: "File", get: (r) => (r.fileUrl ? docLabel(r.fileName as string, r.fileSize as number) : "— empty (shows “coming soon”)") },
    ],
    list: () => prisma.eventDocument.findMany({ orderBy: [{ order: "asc" }] }),
    find: (id) => prisma.eventDocument.findUnique({ where: { id } }),
    save: saveEventDocument,
  },

  "video-clips": {
    key: "video-clips",
    singular: "video clip",
    plural: "Video clips",
    model: "videoClip",
    canPublish: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true, hint: 'e.g. "Balloon combat — WRC Edition I"' },
      { name: "caption", label: "Caption (optional)", type: "textarea", rows: 2, hint: "One or two lines shown under the clip." },
      { name: "videoUrl", label: "Preview clip", type: "media", hint: "A short MP4 (15–60 s, ideally under 30 MB) or a YouTube link. It plays here on the site; the full video lives on social media." },
      { name: "posterUrl", label: "Cover image (optional)", type: "media", hint: "Shown before the clip plays. Without one, the first frame is used." },
      { name: "fullUrl", label: "Full video link", type: "url", hint: "The full video on TikTok, Instagram or YouTube. The button says where it goes." },
      { name: "pages", label: "Show on", type: "checks", options: CLIP_PAGES, hint: "Tick every page this clip should appear on." },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number", hint: "Lower numbers show first." },
    ],
    columns: [
      { header: "Title", get: (r) => s(r.title) },
      { header: "Shows on", get: (r) => ((r.pages as string[]) ?? []).join(", ") || "— (no page ticked)" },
      { header: "Full video", get: (r) => platformOf(r.fullUrl as string) ?? "—" },
    ],
    list: () => prisma.videoClip.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    find: (id) => prisma.videoClip.findUnique({ where: { id } }),
    save: saveVideoClip,
  },

  campaigns: {
    key: "campaigns",
    singular: "fundraising goal",
    plural: "Fundraising goals",
    model: "campaign",
    canPublish: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true, hint: 'e.g. "A 3D printer for the lab"' },
      { name: "slug", label: "Slug", type: "text", hint: "lowercase-with-hyphens; the page is /support/<slug>" },
      { name: "summary", label: "Short summary", type: "textarea", rows: 3, required: true, hint: "One or two sentences on the card: what it is and what it will let children do." },
      { name: "body", label: "Full story (Markdown, optional)", type: "textarea", rows: 10, hint: "Why it matters, what exactly you're buying, what it will be used for." },
      {
        name: "needs",
        label: "What we need (shopping list)",
        type: "textarea",
        rows: 6,
        hint: 'One item per line: name | price in KES | done. e.g. "3D printer (Bambu Lab A1) | 60000", "Shipping & import to Nairobi | 25000", or "Filament, 5 rolls | 12500 | done" once you have it. Supporters can choose to cover a single line, e.g. just the shipping.',
      },
      { name: "goalKes", label: "Goal (KES)", type: "number", required: true, hint: "Usually the total of the shopping list — include shipping and import costs as their own lines." },
      { name: "productName", label: "Exact machine / model (optional)", type: "text", hint: 'e.g. "Bambu Lab A1 Combo" — shown with a link so supporters can check it.' },
      { name: "productUrl", label: "Link to it on the seller's shop (optional)", type: "url", hint: "The product page on the official or reseller shop, so supporters see the real price and specs." },
      { name: "videoUrl", label: "Promo video (optional)", type: "media", hint: "Upload a short MP4 (plays silently as people scroll) or paste a YouTube link. Use the maker's official promo video if they allow it." },
      { name: "offlineRaisedKes", label: "Raised outside the website (KES)", type: "number", hint: "Cash, cheques, or items given in kind. Confirmed website donations are added automatically on top." },
      { name: "status", label: "Status", type: "select", options: ["ACTIVE", "FUNDED", "CLOSED"], hint: "ACTIVE = taking gifts · FUNDED = shows 'Fully funded' · CLOSED = hidden from the list" },
      { name: "imageUrl", label: "Main image", type: "media" },
      { name: "images", label: "More photos (optional)", type: "media-list", hint: "Add photos of the item in use once it's bought." },
      { name: "featured", label: "Featured (shown first, tagged 'Current goal')", type: "checkbox" },
      { name: "published", label: "Published", type: "checkbox" },
      { name: "order", label: "Order", type: "number" },
    ],
    columns: [
      { header: "Title", get: (r) => s(r.title) },
      { header: "Goal", get: (r) => `KES ${Number(r.goalKes ?? 0).toLocaleString("en-KE")}` },
      { header: "Status", get: (r) => s(r.status) },
      { header: "Featured", get: (r) => (r.featured ? "★" : "") },
    ],
    list: () => prisma.campaign.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    find: (id) => prisma.campaign.findUnique({ where: { id } }),
    save: saveCampaign,
  },
};

/** Turn an event row's `stats` JSON back into the textarea string. */
export function prefill(
  key: ContentKey,
  row: Record<string, unknown> | null,
): Record<string, unknown> {
  if (!row) return {};
  if (key === "events") {
    return { ...row, statsJson: row.stats ? JSON.stringify(row.stats, null, 2) : "" };
  }
  return row;
}
