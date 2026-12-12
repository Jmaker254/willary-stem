import { SITE_URL } from "@/lib/site";

/**
 * The Willary STEM "family" of sites. They are all served by this one app:
 * academy.willarystem.com is rewritten onto app/academy/* (see next.config.ts).
 *
 * The subdomain went live on 2026-12-12. Set NEXT_PUBLIC_ACADEMY_URL="" to
 * fall back to willarystem.com/academy (e.g. for local development).
 */
export const ACADEMY_URL = (process.env.NEXT_PUBLIC_ACADEMY_URL ?? "https://academy.willarystem.com").replace(/\/+$/, "");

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
