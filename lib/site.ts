/**
 * The site's public address (no trailing slash). Set NEXT_PUBLIC_SITE_URL in
 * Vercel to the live domain; this fallback is only used when it's missing.
 * Feeds canonical URLs, the sitemap, robots.txt, share previews, structured
 * data and links in emails, so it must point at a domain we control.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.willarystem.com"
).replace(/\/+$/, "");

/**
 * The default share-preview image (app/opengraph-image.tsx). Pages that set
 * their own `openGraph` replace the inherited one entirely, so they must list
 * this explicitly or they share without a picture.
 */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Willary STEM — Building Problem-Solvers, Not Certificate Holders",
};
