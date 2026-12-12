"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

/** Sort / filter controls for category + search pages (URL query based). */
export default function SortBar({
  sorts,
  sort,
  inStock,
  brands,
  brand,
  total,
}: {
  sorts: Record<string, string>;
  sort: string;
  inStock: boolean;
  brands: string[];
  brand: string;
  total: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  };
  return (
    <div className="sbar">
      <p className="sbar__count">
        {total} product{total === 1 ? "" : "s"}
      </p>
      <label className="sbar__check">
        <input type="checkbox" checked={inStock} onChange={(e) => set("stock", e.target.checked ? "1" : "")} />
        In stock only
      </label>
      {brands.length > 1 && (
        <label className="sbar__field">
          <span>Brand</span>
          <select value={brand} onChange={(e) => set("brand", e.target.value)}>
            <option value="">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="sbar__field">
        <span>Sort by</span>
        <select value={sort} onChange={(e) => set("sort", e.target.value === "featured" ? "" : e.target.value)}>
          {Object.entries(sorts).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
