import type { Metadata } from "next";
import type { ReactNode } from "react";
import CartProvider from "@/components/shop/CartProvider";
import ShopHeader from "@/components/shop/ShopHeader";
import ShopFooter from "@/components/shop/ShopFooter";
import Motion from "@/components/site/Motion";
import { getProductCategories, getSettings } from "@/lib/content";
import { getSale } from "@/lib/shop";
import { saleEndsText } from "@/lib/shop-pricing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Willary STEM Shop — Robot Kits, Boards & Components",
    template: "%s — Willary STEM Shop",
  },
};

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [settings, cats, sale] = await Promise.all([getSettings(), getProductCategories(), getSale()]);
  const ribbon = sale.percent > 0
    ? [`${sale.percent}% off everything`, sale.label, saleEndsText(sale)].filter(Boolean).join(" · ")
    : undefined;
  const categories = cats.map((c) => ({ slug: c.slug, name: c.name }));
  return (
    <CartProvider>
      <div className="shop-site">
        <Motion />
        <ShopHeader categories={categories} phone={settings.phone} ribbon={ribbon} />
        <main>{children}</main>
        <ShopFooter settings={settings} categories={categories} />
      </div>
    </CartProvider>
  );
}
