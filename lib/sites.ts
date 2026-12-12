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

/** The Shop: shop.willarystem.com, rewritten onto app/shop/* (live 2026-12-12). */
export const SHOP_URL = (process.env.NEXT_PUBLIC_SHOP_URL ?? "https://shop.willarystem.com").replace(/\/+$/, "");

/** Link to a page of the Shop, e.g. shopHref("/cart") or shopHref(`/${slug}`). */
export function shopHref(path = "/"): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  if (SHOP_URL) return p === "/" ? SHOP_URL : `${SHOP_URL}${p}`;
  return p === "/" ? "/shop" : `/shop${p}`;
}

/** Absolute Shop URL, for canonicals, sitemaps and structured data. */
export function shopAbsolute(path = "/"): string {
  const href = shopHref(path);
  return href.startsWith("http") ? href : `${SITE_URL}${href}`;
}

/** Lab & IoT: iot.willarystem.com, rewritten onto app/iot/* (live 2026-12-12). */
export const IOT_URL = (process.env.NEXT_PUBLIC_IOT_URL ?? "https://iot.willarystem.com").replace(/\/+$/, "");

/** Link to a page of the IoT site, e.g. iotHref("/quote") or iotHref("/#willarybot"). */
export function iotHref(path = "/"): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  if (IOT_URL) return p === "/" ? IOT_URL : `${IOT_URL}${p}`;
  if (p === "/") return "/iot";
  return p.startsWith("/#") ? `/iot${p.slice(1)}` : `/iot${p}`;
}

export function iotAbsolute(path = "/"): string {
  const href = iotHref(path);
  return href.startsWith("http") ? href : `${SITE_URL}${href}`;
}

/** Absolute link back to the main site (used from the subdomain sites). */
export function mainHref(path = "/"): string {
  return `${SITE_URL}${path}`;
}
