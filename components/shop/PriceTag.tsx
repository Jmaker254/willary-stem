import type { PriceInfo } from "@/lib/shop-pricing";
import { formatKes } from "@/lib/money";

/** Now / was price. `size="lg"` on the product page adds "You save". */
export default function PriceTag({ price, size = "md" }: { price: PriceInfo; size?: "md" | "lg" }) {
  return (
    <div className={`ptag ptag--${size}`}>
      <span className="ptag__now">{formatKes(price.now)}</span>
      {price.was && (
        <>
          <s className="ptag__was" aria-label={`Was ${formatKes(price.was)}`}>
            {formatKes(price.was)}
          </s>
          {size === "lg" && (
            <span className="ptag__save">
              You save {formatKes(price.was - price.now)} ({price.percentOff}%)
            </span>
          )}
        </>
      )}
    </div>
  );
}
