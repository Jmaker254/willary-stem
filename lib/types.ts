// Shared content types. Public pages read these shapes from lib/content.ts,
// which is backed by fixtures in phase 1 and by Prisma from phase 2 on.

export type ProjectCategory = "ROBOT" | "PCB" | "IOT";

export interface Project {
  slug: string;
  title: string;
  category: ProjectCategory;
  summary: string;
  body?: string | null;
  tech: string[];
  imageUrl?: string | null;
  featured: boolean;
  order: number;
}

export interface EventStat {
  num: string;
  label: string;
}

export interface SiteEvent {
  slug: string;
  title: string;
  dateText: string;
  status: "PAST" | "UPCOMING";
  summary: string;
  stats: EventStat[];
  photos: string[];
  videoUrl?: string | null;
  albumUrl?: string | null;
  posterUrl?: string | null;
  body?: string | null;
  order: number;
}

export interface CommunityVisit {
  label: string;
  place: string;
  childrenCount?: number | null;
  dateText?: string | null;
  summary: string;
  photos: string[];
  albumUrl?: string | null;
  order: number;
  /** URL slug for /impact/<slug>, derived from the place name. */
  slug?: string;
  address?: string | null;
  mapsUrl?: string | null;
  websiteUrl?: string | null;
}

export interface School {
  name: string;
  note?: string | null;
  order: number;
}

export interface SponsorTier {
  name: string;
  price: string;
  featured: boolean;
  benefits: string[];
  order: number;
}

export interface SiteStat {
  key: string;
  num: string;
  label: string;
  group: string;
  order: number;
}

export interface TeamMember {
  name: string;
  role: string;
  photoUrl?: string | null;
  bio?: string | null;
  order: number;
}

export interface Testimonial {
  name: string;
  role: string;
  quote: string;
  photoUrl?: string | null;
  eventTag: string;
  order: number;
}

export interface Partner {
  name: string;
  logoUrl?: string | null;
  url?: string | null;
  order: number;
}

export type PageImageMap = Record<
  string,
  { url: string | null; alt: string | null }
>;

export interface Post {
  slug: string;
  title: string;
  category: string; // "blog" | "news"
  excerpt: string;
  body: string;
  coverUrl?: string | null;
  author?: string | null;
  publishedAt?: string | null;
}

export interface Cohort {
  id: string;
  title: string;
  program: string;
  mode: "ONLINE" | "PHYSICAL" | "HYBRID";
  startText: string;
  scheduleText: string;
  location?: string | null;
  ageRange?: string | null;
  priceKes?: string | null;
  priceAmountKes: number;
  capacity?: number | null;
  summary: string;
  status: "OPEN" | "UPCOMING" | "FULL" | "CLOSED";
  whatsappGroupUrl?: string | null;
  introVideoUrl?: string | null;
  introPosterUrl?: string | null;
  introFullUrl?: string | null;
  order: number;
}

export type ProductStatus = "AVAILABLE" | "SOLD_OUT" | "COMING_SOON";

export interface ProductCategory {
  id: string;
  slug: string;
  name: string;
  summary?: string | null;
  imageUrl?: string | null;
  order: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  summary: string;
  body?: string | null;
  priceKes: number;
  compareKes?: number | null;
  noSale?: boolean;
  brand?: string | null;
  specs?: string | null;
  sku?: string | null;
  stockQty?: number | null;
  status: ProductStatus;
  imageUrl?: string | null;
  images: string[];
  featured: boolean;
  categorySlug?: string | null;
  categoryName?: string | null;
  order: number;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  phone: string;
  email: string;
  emailClasses: string;
  emailEvents: string;
  emailShop: string;
  emailProjects: string;
  emailPartners: string;
  location: string;
  regNo: string;
  announceText: string;
  announceLink: string;
  announceLinkLabel: string;
  buildFestDate: string;
  buildFestCapacity: number;
  buildFestTime: string;
  buildFestVenue: string;
  buildFestTicketKes: string;
  classPayInfo: string;
  classPaybillNumber: string;
  donateMpesaNumber: string;
  donateMpesaName: string;
  donatePaypalUrl: string;
  donateBankDetails: string;
  /** Crowdfunding page people already give through (e.g. M-Changa, GoFundMe). */
  donateCrowdfundUrl: string;
  donateCrowdfundLabel: string;
  /** KES per 1 USD, for showing approximate dollar amounts. */
  donateUsdRate: string;
  /** WRC 2027 key dates (text, shown as written). */
  wrcEarlyBirdEnds: string;
  wrcEarlyBirdNote: string;
  wrcRegistrationCloses: string;
  /** Academy FAQ, one "Question | Answer" per line. */
  academyFaq: string;
  /** Shop-wide sale: percent off (0 = off), banner label, optional last day (YYYY-MM-DD). */
  shopSalePercent: string;
  shopSaleLabel: string;
  shopSaleEnds: string;
  /** Standard class fee for families in Kenya (KES, digits only). */
  classFeeKes: string;
  /** Standard class fee for families outside Kenya (USD, digits only). */
  classFeeUsd: string;
  /** When parents can book calls, in Nairobi time, e.g. "Mon-Fri 18:00-21:00". */
  callHours: string;
  logoUrl: string;
  photosAlbumUrl: string;
  /** Press strip on Home and Nina: outlet name and article link (empty name hides it). */
  pressName: string;
  pressUrl: string;
  /** Link to Nina's best TikTok video, embedded on /nina and the media kit. */
  ninaTopTiktok: string;
  /** Optional downloadable media kit (PDF) for brands. */
  mediaKitPdf: string;
  social: {
    tiktok: string;
    instagram: string;
    linkedin: string;
    youtube: string;
    x: string;
    facebook: string;
  };
}
