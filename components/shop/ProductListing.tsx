import Link from "next/link";
import ProductCard from "./ProductCard";
import SortBar from "./SortBar";
import { SORTS, type ShopProduct } from "@/lib/shop";
import { mainHref } from "@/lib/sites";

/** Sort bar + product grid, shared by category and search pages. */
export default function ProductListing({
  products,
  sort,
  inStock,
  brand,
  brands,
  emptyText,
}: {
  products: ShopProduct[];
  sort: string;
  inStock: boolean;
  brand: string;
  brands: string[];
  emptyText: string;
}) {
  return (
    <>
      <SortBar sorts={SORTS} sort={sort} inStock={inStock} brands={brands} brand={brand} total={products.length} />
      {products.length === 0 ? (
        <div className="sempty sempty--small">
          <p>{emptyText}</p>
          <p>
            <Link className="btn btn--ghost btn--sm" href={mainHref("/contact")}>
              Ask us to find it
            </Link>
          </p>
        </div>
      ) : (
        <div className="pgrid">
          {products.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 4} />
          ))}
        </div>
      )}
    </>
  );
}
