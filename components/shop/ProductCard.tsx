import Link from "next/link";
import Image from "next/image";
import type { ShopProduct } from "@/lib/shop";
import { shopHref } from "@/lib/sites";
import PriceTag from "./PriceTag";
import QuickAdd from "./QuickAdd";

export default function ProductCard({ product: p, priority = false }: { product: ShopProduct; priority?: boolean }) {
  const href = shopHref(`/${p.slug}`);
  const buyable = p.status === "AVAILABLE";
  const lowStock = buyable && p.stockQty != null && p.stockQty > 0 && p.stockQty <= 3;
  return (
    <article className={`pcard${buyable ? "" : " is-unavailable"}`}>
      <Link href={href} className="pcard__media" aria-label={p.name}>
        {p.imageUrl ? (
          <>
            <Image src={p.imageUrl} alt={p.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 260px" priority={priority} className="pcard__img" />
            {p.hoverImage && (
              <Image src={p.hoverImage} alt="" fill sizes="260px" className="pcard__img pcard__img--hover" aria-hidden />
            )}
          </>
        ) : (
          <span className="pcard__noimg" aria-hidden>
            📦
          </span>
        )}
        <span className="pcard__badges">
          {p.price.percentOff > 0 && buyable && <span className="pbadge pbadge--sale">−{p.price.percentOff}%</span>}
          {p.status === "SOLD_OUT" && <span className="pbadge pbadge--out">Sold out</span>}
          {p.status === "COMING_SOON" && <span className="pbadge pbadge--soon">Coming soon</span>}
          {lowStock && <span className="pbadge pbadge--low">Only {p.stockQty} left</span>}
        </span>
      </Link>
      <div className="pcard__body">
        {p.brand && <p className="pcard__brand">{p.brand}</p>}
        <h3 className="pcard__name">
          <Link href={href}>{p.name}</Link>
        </h3>
        <PriceTag price={p.price} />
        {buyable ? (
          <QuickAdd
            item={{ productId: p.id, slug: p.slug, name: p.name, priceKes: p.price.now, imageUrl: p.imageUrl }}
          />
        ) : (
          <Link href={href} className="pcard__add pcard__add--ghost">
            View details
          </Link>
        )}
      </div>
    </article>
  );
}
