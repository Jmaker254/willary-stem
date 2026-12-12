import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductListing from "@/components/shop/ProductListing";
import { shopHref, shopAbsolute } from "@/lib/sites";
import { getProductCategory } from "@/lib/content";
import { listProducts, SORTS, type SortKey } from "@/lib/shop";

type SP = Promise<{ sort?: string; stock?: string; brand?: string }>;

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const cat = await getProductCategory(category);
  if (!cat) return { title: "Category not found" };
  return {
    title: cat.name,
    description: cat.summary ?? `${cat.name} from the Willary STEM shop.`,
    alternates: { canonical: shopAbsolute(`/c/${cat.slug}`) },
  };
}

export default async function ShopCategoryPage({ params, searchParams }: { params: Promise<{ category: string }>; searchParams: SP }) {
  const [{ category }, sp] = await Promise.all([params, searchParams]);
  const cat = await getProductCategory(category);
  if (!cat) notFound();

  const sort = (sp.sort && sp.sort in SORTS ? sp.sort : "featured") as SortKey;
  const inStock = sp.stock === "1";
  const brand = (sp.brand ?? "").slice(0, 80);
  const [all, products] = await Promise.all([
    listProducts({ category: cat.slug }),
    listProducts({ category: cat.slug, sort, inStock, brand: brand || undefined }),
  ]);
  const brands = [...new Set(all.map((p) => p.brand).filter((b): b is string => !!b))].sort();

  return (
    <section className="section section--tight">
      <div className="container">
        <p className="breadcrumb scrumb">
          <Link href={shopHref("/")}>Shop</Link> › {cat.name}
        </p>
        <div className="shead shead--page">
          <h1>{cat.name}</h1>
          {cat.summary && <p>{cat.summary}</p>}
        </div>
        <ProductListing
          products={products}
          sort={sort}
          inStock={inStock}
          brand={brand}
          brands={brands}
          emptyText={all.length === 0 ? "Nothing in this category yet. We're adding products now." : "No products match these filters."}
        />
      </div>
    </section>
  );
}
