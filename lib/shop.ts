import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { getSettings } from "./content";
import { currentSale, priceFor, type PriceInfo, type Sale } from "./shop-pricing";
import type { Product } from "./types";

/** A product ready for the storefront: its price (with sale) worked out. */
export type ShopProduct = Product & { price: PriceInfo; hoverImage: string | null };

export const SORTS = {
  featured: "Featured",
  new: "Newest",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  name: "Name A–Z",
} as const;
export type SortKey = keyof typeof SORTS;

export const getSale = cache(async (): Promise<Sale> => currentSale(await getSettings()));

type Row = Prisma.ProductGetPayload<{ include: { category: { select: { slug: true; name: true } } } }>;

function toShop(r: Row, sale: Sale): ShopProduct {
  const images = (r.images ?? []).filter((u) => u && u !== r.imageUrl);
  const p: Product = {
    id: r.id,
    slug: r.slug,
    name: r.name,
    summary: r.summary,
    body: r.body,
    priceKes: r.priceKes,
    compareKes: r.compareKes,
    noSale: r.noSale,
    brand: r.brand,
    specs: r.specs,
    sku: r.sku,
    stockQty: r.stockQty,
    status: r.status,
    imageUrl: r.imageUrl ?? images[0] ?? null,
    images: r.images ?? [],
    featured: r.featured,
    categorySlug: r.category?.slug ?? null,
    categoryName: r.category?.name ?? null,
    order: r.order,
  };
  return { ...p, price: priceFor(p, sale), hoverImage: r.imageUrl ? images[0] ?? null : images[1] ?? null };
}

const include = { category: { select: { slug: true, name: true } } } as const;

export interface ListOptions {
  category?: string;
  q?: string;
  brand?: string;
  inStock?: boolean;
  sort?: SortKey;
  take?: number;
}

export async function listProducts(o: ListOptions = {}): Promise<ShopProduct[]> {
  const sale = await getSale();
  const q = o.q?.trim().slice(0, 80);
  const where: Prisma.ProductWhereInput = {
    published: true,
    ...(o.category ? { category: { slug: o.category } } : {}),
    ...(o.brand ? { brand: { equals: o.brand, mode: "insensitive" } } : {}),
    ...(o.inStock ? { status: "AVAILABLE" } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { brand: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
            { category: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    o.sort === "new"
      ? [{ createdAt: "desc" }]
      : o.sort === "price-asc"
        ? [{ priceKes: "asc" }]
        : o.sort === "price-desc"
          ? [{ priceKes: "desc" }]
          : o.sort === "name"
            ? [{ name: "asc" }]
            : [{ featured: "desc" }, { order: "asc" }, { name: "asc" }];
  try {
    const rows = await prisma.product.findMany({ where, orderBy, include, take: o.take ?? 200 });
    // Sold-out / coming-soon items sink below what people can buy now.
    const out = rows.map((r) => toShop(r, sale));
    return o.sort && o.sort !== "featured" ? out : [...out].sort((a, b) => Number(a.status !== "AVAILABLE") - Number(b.status !== "AVAILABLE"));
  } catch {
    return [];
  }
}

export async function getShopProduct(slug: string): Promise<ShopProduct | null> {
  const sale = await getSale();
  try {
    const row = await prisma.product.findFirst({ where: { slug, published: true }, include });
    return row ? toShop(row, sale) : null;
  } catch {
    return null;
  }
}

/** Most ordered products (from real orders, cancelled ones excluded). */
export async function bestsellers(take = 8): Promise<ShopProduct[]> {
  try {
    const items = await prisma.orderItem.findMany({
      where: { productId: { not: null }, order: { status: { not: "CANCELLED" } } },
      select: { productId: true, quantity: true },
    });
    const sold = new Map<string, number>();
    for (const i of items) if (i.productId) sold.set(i.productId, (sold.get(i.productId) ?? 0) + i.quantity);
    const ids = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, take).map(([id]) => id);
    if (ids.length === 0) return [];
    const sale = await getSale();
    const rows = await prisma.product.findMany({ where: { id: { in: ids }, published: true }, include });
    const byId = new Map(rows.map((r) => [r.id, toShop(r, sale)]));
    return ids.map((id) => byId.get(id)).filter((p): p is ShopProduct => !!p);
  } catch {
    return [];
  }
}

export async function relatedProducts(p: ShopProduct, take = 8): Promise<ShopProduct[]> {
  if (!p.categorySlug) return [];
  return (await listProducts({ category: p.categorySlug, take: take + 1 })).filter((x) => x.id !== p.id).slice(0, take);
}

/** Brands that have at least one published product, most stocked first. */
export async function shopBrands(): Promise<{ name: string; count: number }[]> {
  try {
    const rows = await prisma.product.findMany({
      where: { published: true, brand: { not: null } },
      select: { brand: true },
    });
    const count = new Map<string, number>();
    for (const r of rows) {
      const b = r.brand?.trim();
      if (b) count.set(b, (count.get(b) ?? 0) + 1);
    }
    return [...count.entries()]
      .map(([name, n]) => ({ name, count: n }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

/** Published product count per category slug. */
export async function categoryCounts(): Promise<Record<string, number>> {
  try {
    const rows = await prisma.productCategory.findMany({
      where: { published: true },
      select: { slug: true, _count: { select: { products: { where: { published: true } } } } },
    });
    return Object.fromEntries(rows.map((r) => [r.slug, r._count.products]));
  } catch {
    return {};
  }
}

/** "Name | Value" lines → table rows. */
export function parseSpecs(text: string | null | undefined): { name: string; value: string }[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((l) => {
      const i = l.indexOf("|");
      if (i < 0) return null;
      const name = l.slice(0, i).trim();
      const value = l.slice(i + 1).trim();
      return name && value ? { name, value } : null;
    })
    .filter((x): x is { name: string; value: string } => !!x);
}
