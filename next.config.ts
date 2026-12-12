import type { NextConfig } from "next";

// academy.willarystem.com is served by this same app: its paths are rewritten
// onto app/academy/*. Shared things (assets, API, admin, account, booking
// status pages, the shop) are left alone so they keep working on any host.
const ACADEMY_HOST = [{ type: "host" as const, value: "academy\\..+" }];
const SHARED =
  "academy|_next|api|admin|account|booking|shop|brand|favicon\\.ico|opengraph-image|robots\\.txt|sitemap\\.xml|newsletter|teach";
// The live Academy address (see lib/sites.ts).
const ACADEMY_URL = (process.env.NEXT_PUBLIC_ACADEMY_URL ?? "https://academy.willarystem.com").replace(/\/+$/, "");

// shop.willarystem.com → app/shop/*. "shop" itself stays shared so old
// /shop/... links keep working on that host too.
const SHOP_HOST = [{ type: "host" as const, value: "shop\\..+" }];
const SHOP_SHARED =
  "shop|academy|_next|api|admin|account|booking|brand|favicon\\.ico|opengraph-image|robots\\.txt|sitemap\\.xml|newsletter|teach";
const SHOP_URL = (process.env.NEXT_PUBLIC_SHOP_URL ?? "https://shop.willarystem.com").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", has: ACADEMY_HOST, destination: "/academy" },
        { source: `/:path((?!${SHARED}).+)`, has: ACADEMY_HOST, destination: "/academy/:path" },
        { source: "/", has: SHOP_HOST, destination: "/shop" },
        { source: `/:path((?!${SHOP_SHARED}).+)`, has: SHOP_HOST, destination: "/shop/:path" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    const toAcademy = ACADEMY_URL || "/academy";
    return [
      // The old programs page now lives in the Academy.
      { source: "/programs", destination: toAcademy, permanent: true },
      ...(ACADEMY_URL
        ? [
            { source: "/academy", missing: ACADEMY_HOST, destination: ACADEMY_URL, permanent: true },
            { source: "/academy/:path*", missing: ACADEMY_HOST, destination: `${ACADEMY_URL}/:path*`, permanent: true },
          ]
        : []),
      ...(SHOP_URL
        ? [
            { source: "/shop", missing: SHOP_HOST, destination: SHOP_URL, permanent: true },
            { source: "/shop/:path*", missing: SHOP_HOST, destination: `${SHOP_URL}/:path*`, permanent: true },
          ]
        : []),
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
