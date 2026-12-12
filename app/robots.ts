import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/api",
          "/newsletter/confirm",
          "/newsletter/unsubscribe",
          "/shop/cart",
          "/shop/checkout",
          "/cart",
          "/checkout",
          "/booking",
          "/account",
          "/teach",
          "/dashboard",
          "/welcome",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
