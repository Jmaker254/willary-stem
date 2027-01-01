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

const isDev = process.env.NODE_ENV === "development";

/**
 * Content-Security-Policy ("without nonces" variant from the Next docs, so
 * pages stay statically generated). The main wins: no framing by other sites,
 * no plugins, no <base> hijack, forms can only post back to us, and scripts /
 * frames / connections are limited to an allowlist.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "frame-src https://www.google.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.tiktok.com https://challenges.cloudflare.com",
  "connect-src 'self' https://challenges.cloudflare.com https://*.blob.vercel-storage.com https://vercel.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      // Everything except class-material downloads gets the full set.
      { source: "/:path((?!learn/r/).*)", headers: SECURITY_HEADERS },
      // Class files (PDFs etc.) set their own CSP in the route — the page CSP can
      // stop browsers' built-in PDF viewers from rendering them inline.
      {
        source: "/learn/r/:id",
        headers: [
          ...SECURITY_HEADERS.filter((h) => h.key !== "Content-Security-Policy"),
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      // Never cache anything behind a login in shared caches.
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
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
    // Job applications carry a certificate / CV (max 3.5 MB together, see lib/join.ts).
    // Vercel itself caps request bodies at ~4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
