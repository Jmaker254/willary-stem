import { SITE_URL } from "@/lib/site";

/**
 * The Willary STEM "family" of sites. They are all served by this one app:
 * academy.willarystem.com is rewritten onto app/academy/* (see next.config.ts).
 *
 * Until the subdomain's DNS is live, ACADEMY_URL is empty and the Academy is
 * served at willarystem.com/academy instead — every link goes through
 * academyHref() so flipping the switch is a one-line change.
 */
export const ACADEMY_URL = (process.env.NEXT_PUBLIC_ACADEMY_URL ?? "").replace(/\/+$/, "");

/** Link to a page of the Academy, e.g. academyHref("/call"). */
export function academyHref(path = "/"): string {
  const p = path.startsWith("/") ? path : `/${path}`; // "#faq" → "/#faq"
  if (ACADEMY_URL) return p === "/" ? ACADEMY_URL : `${ACADEMY_URL}${p}`;
  if (p === "/") return "/academy";
  return p.startsWith("/#") ? `/academy${p.slice(1)}` : `/academy${p}`;
}

/** Absolute Academy URL, for canonicals, sitemaps and emails. */
export function academyAbsolute(path = "/"): string {
  const href = academyHref(path);
  return href.startsWith("http") ? href : `${SITE_URL}${href}`;
}

/** Absolute link back to the main site (used from the Academy subdomain). */
export function mainHref(path = "/"): string {
  return ACADEMY_URL ? `${SITE_URL}${path}` : path;
}
