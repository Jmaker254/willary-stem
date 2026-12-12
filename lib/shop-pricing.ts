/**
 * Shop prices, including the shop-wide sale set in Settings.
 *
 * The "was" price is always a real price (the product's own price, or its
 * compare-at price if staff set one), never invented. Used by pages AND the
 * checkout action, so customers are charged exactly what they were shown.
 */

export interface Sale {
  percent: number; // 0 = no sale
  label: string;
  ends: string | null; // "YYYY-MM-DD", last day (Nairobi)
}

export interface PriceInfo {
  now: number; // what the customer pays
  was: number | null; // strike-through price, if any
  percentOff: number; // rounded, for the badge
  onSale: boolean; // discounted by the shop-wide sale
}

/** Read the sale from settings; switches itself off after the end date. */
export function currentSale(
  s: { shopSalePercent: string; shopSaleLabel: string; shopSaleEnds: string },
  now = new Date(),
): Sale {
  const pct = Math.round(Number(String(s.shopSalePercent ?? "").replace(/[^\d.]/g, "")) || 0);
  const percent = Math.min(90, Math.max(0, pct));
  const ends = /^\d{4}-\d{2}-\d{2}$/.test(s.shopSaleEnds?.trim() ?? "") ? s.shopSaleEnds.trim() : null;
  const today = new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10); // Nairobi
  const over = ends !== null && today > ends;
  return { percent: over ? 0 : percent, label: s.shopSaleLabel?.trim() || "Sale", ends: over ? null : ends };
}

/** Round to the nearest 5 shillings so prices look tidy (6,120 not 6,117.3). */
const tidy = (n: number) => Math.max(0, Math.round(n / 5) * 5);

export function priceFor(
  p: { priceKes: number; compareKes?: number | null; noSale?: boolean },
  sale: Sale,
): PriceInfo {
  const base = p.priceKes;
  const compare = p.compareKes && p.compareKes > base ? p.compareKes : null;
  if (sale.percent > 0 && !p.noSale && base > 0) {
    // During the sale the "was" price is always today's normal price, so the
    // discount shown is exactly the sale percentage (no stacking on old prices).
    const now = tidy(base * (1 - sale.percent / 100));
    return { now, was: base, percentOff: Math.round(((base - now) / base) * 100), onSale: true };
  }
  if (compare) {
    return { now: base, was: compare, percentOff: Math.round(((compare - base) / compare) * 100), onSale: false };
  }
  return { now: base, was: null, percentOff: 0, onSale: false };
}

/** "Ends Sun 31 Dec" for banners. */
export function saleEndsText(sale: Sale): string {
  if (!sale.ends) return "";
  const d = new Date(`${sale.ends}T12:00:00+03:00`);
  return `Ends ${d.toLocaleDateString("en-GB", { timeZone: "Africa/Nairobi", weekday: "short", day: "numeric", month: "short" })}`;
}
