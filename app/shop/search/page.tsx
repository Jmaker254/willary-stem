import type { Metadata } from "next";
import Link from "next/link";
import ProductListing from "@/components/shop/ProductListing";
import { shopHref } from "@/lib/sites";
import { listProducts, shopBrands, SORTS, type SortKey } from "@/lib/shop";

export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

type SP = Promise<{ q?: string; sort?: string; stock?: string; brand?: string }>;

export default async function ShopSearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const sort = (sp.sort && sp.sort in SORTS ? sp.sort : "featured") as SortKey;
  const inStock = sp.stock === "1";
  const brand = (sp.brand ?? "").slice(0, 80);
  const [products, brands] = await Promise.all([
    q || brand ? listProducts({ q: q || undefined, sort, inStock, brand: brand || undefined }) : Promise.resolve([]),
    shopBrands(),
  ]);
  const title = q ? `Results for “${q}”` : brand ? brand : "Search the shop";

  return (
    <section className="section section--tight">
      <div className="container">
        <p className="breadcrumb scrumb">
          <Link href={shopHref("/")}>Shop</Link> › Search
        </p>
        <div className="shead shead--page">
          <h1>{title}</h1>
        </div>
        {q || brand ? (
          <ProductListing
            products={products}
            sort={sort}
            inStock={inStock}
            brand={brand}
            brands={brands.map((b) => b.name)}
            emptyText={`Nothing matched${q ? ` “${q}”` : ""}. Try a shorter word, or ask us — we can usually source it.`}
          />
        ) : (
          <p>Type what you&apos;re looking for in the search box above, e.g. “Arduino”, “servo” or “ESP32”.</p>
        )}
      </div>
    </section>
  );
}
