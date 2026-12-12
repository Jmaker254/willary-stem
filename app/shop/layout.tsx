import type { Metadata } from "next";
import type { ReactNode } from "react";
import CartProvider from "@/components/shop/CartProvider";
import ShopHeader from "@/components/shop/ShopHeader";
import ShopFooter from "@/components/shop/ShopFooter";
import Motion from "@/components/site/Motion";
import { getProductCategories, getSettings } from "@/lib/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Willary STEM Shop — Robot Kits, Boards & Components",
    template: "%s — Willary STEM Shop",
  },
};

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [settings, cats] = await Promise.all([getSettings(), getProductCategories()]);
  const categories = cats.map((c) => ({ slug: c.slug, name: c.name }));
  return (
    <CartProvider>
      <div className="shop-site">
        <Motion />
        <ShopHeader categories={categories} phone={settings.phone} />
        <main>{children}</main>
        <ShopFooter settings={settings} categories={categories} />
      </div>
    </CartProvider>
  );
}
