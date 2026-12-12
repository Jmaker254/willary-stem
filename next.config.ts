import type { NextConfig } from "next";

/**
 * The Willary STEM sites. Each subdomain is served by this same app: its paths
 * are rewritten onto app/<dir>/*. Shared paths (assets, API, admin, accounts,
 * booking status pages, and every site's own folder) are left alone so they
 * keep working on any host. On other hosts, /<dir>/... redirects to the
 * subdomain. Addresses can be overridden per environment (see lib/sites.ts).
 */
const SUBSITES = [
  { dir: "academy", host: "academy", url: process.env.NEXT_PUBLIC_ACADEMY_URL ?? "https://academy.willarystem.com" },
  { dir: "shop", host: "shop", url: process.env.NEXT_PUBLIC_SHOP_URL ?? "https://shop.willarystem.com" },
  { dir: "iot", host: "iot", url: process.env.NEXT_PUBLIC_IOT_URL ?? "https://iot.willarystem.com" },
].map((s) => ({ ...s, url: s.url.replace(/\/+$/, "") }));

const SHARED = [
  ...SUBSITES.map((s) => s.dir),
  "_next", "api", "admin", "account", "booking", "brand", "newsletter", "teach",
  "favicon\\.ico", "opengraph-image", "robots\\.txt", "sitemap\\.xml",
].join("|");

const hostIs = (h: string) => [{ type: "host" as const, value: `${h}\\..+` }];
const ACADEMY_URL = SUBSITES[0].url;

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: SUBSITES.flatMap((site) => [
        { source: "/", has: hostIs(site.host), destination: `/${site.dir}` },
        { source: `/:path((?!${SHARED}).+)`, has: hostIs(site.host), destination: `/${site.dir}/:path` },
      ]),
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // Old main-site pages that now live on a subdomain.
      { source: "/programs", destination: ACADEMY_URL || "/academy", permanent: true },
      { source: "/lab", destination: SUBSITES[2].url || "/iot", permanent: true },
      ...SUBSITES.filter((site) => site.url).flatMap((site) => [
        { source: `/${site.dir}`, missing: hostIs(site.host), destination: site.url, permanent: true },
        { source: `/${site.dir}/:path*`, missing: hostIs(site.host), destination: `${site.url}/:path*`, permanent: true },
      ]),
    ];
  },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: {
    // Serve modern formats; Vercel's image CDN handles resize + caching.
    formats: ["image/avif", "image/webp"],
    // Uploaded media can live on Vercel Blob or any https host the admin pastes.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  experimental: {
    // The admin proxy (middleware) otherwise truncates request bodies at 10MB,
    // which breaks video uploads to /admin/media/upload. Match the 64MB cap in
    // lib/upload.ts with headroom.
    proxyClientMaxBodySize: "128mb",
  },
};

export default nextConfig;
