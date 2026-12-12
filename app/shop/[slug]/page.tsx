import { jsonLd as ldJson } from "@/lib/json-ld";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCartButton from "@/components/shop/AddToCartButton";
import ProductGallery from "@/components/shop/ProductGallery";
import ProductCard from "@/components/shop/ProductCard";
import PriceTag from "@/components/shop/PriceTag";
import InfoTabs from "@/components/shop/InfoTabs";
import { getSettings } from "@/lib/content";
import { getShopProduct, parseSpecs, relatedProducts } from "@/lib/shop";
import { renderMarkdown } from "@/lib/markdown";
import { formatKes } from "@/lib/money";
import { DEFAULT_OG_IMAGE } from "@/lib/site";
import { shopHref, shopAbsolute } from "@/lib/sites";
import { waHref } from "@/lib/whatsapp";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getShopProduct(slug);
  if (!product) return { title: "Not found" };
  return {
    title: product.name,
    description: product.summary,
    alternates: { canonical: shopAbsolute(`/${product.slug}`) },
    openGraph: {
      type: "website",
      title: product.name,
      description: product.summary,
      url: shopAbsolute(`/${product.slug}`),
      images: product.imageUrl ? [{ url: product.imageUrl }] : [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getShopProduct(slug);
  if (!product) notFound();
  const [related, settings] = await Promise.all([relatedProducts(product), getSettings()]);

  const gallery = [product.imageUrl, ...product.images].filter(
    (v, i, a): v is string => Boolean(v) && a.indexOf(v) === i,
  );
  const buyable = product.status === "AVAILABLE";
  const specs = parseSpecs(product.specs);
  const stockText = !buyable
    ? product.status === "SOLD_OUT"
      ? "Sold out"
      : "Coming soon"
    : product.stockQty == null
      ? "In stock"
      : product.stockQty <= 0
        ? "Ask about availability"
        : product.stockQty <= 3
          ? `Only ${product.stockQty} left`
          : "In stock";
  const url = shopAbsolute(`/${product.slug}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.summary,
    image: gallery.length ? gallery : undefined,
    sku: product.sku ?? undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    category: product.categoryName ?? undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "KES",
      price: product.price.now,
      availability: buyable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url,
    },
  };

  const tabs = [
    product.body && {
      key: "desc",
      label: "Description",
      content: <article className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(product.body) }} />,
    },
    specs.length > 0 && {
      key: "specs",
      label: "Specifications",
      content: (
        <table className="pspecs">
          <tbody>
            {specs.map((s) => (
              <tr key={s.name}>
                <th>{s.name}</th>
                <td>{s.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ),
    },
    {
      key: "delivery",
      label: "Delivery & payment",
      content: (
        <ul className="pinfo">
          <li>Checkout sends us an order request. Nothing is charged online.</li>
          <li>We confirm stock, delivery and the total by email or phone, then you pay by M-Pesa.</li>
          <li>Delivery across Kenya, or pick up in Nairobi.</li>
          <li>Not sure this is the right part? Ask us on WhatsApp before you order.</li>
        </ul>
      ),
    },
  ].filter(Boolean) as { key: string; label: string; content: React.ReactNode }[];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(jsonLd) }} />

      <section className="section section--tight">
        <div className="container">
          <p className="breadcrumb scrumb">
            <Link href={shopHref("/")}>Shop</Link>
            {product.categorySlug && product.categoryName && (
              <>
                {" "}
                › <Link href={shopHref(`/c/${product.categorySlug}`)}>{product.categoryName}</Link>
              </>
            )}{" "}
            › <span>{product.name}</span>
          </p>

          <div className="pdp">
            <ProductGallery
              images={gallery}
              name={product.name}
              badge={product.price.percentOff > 0 && buyable ? `−${product.price.percentOff}%` : undefined}
            />

            <div className="pdp__buy">
              {product.brand && (
                <Link className="pdp__brand" href={shopHref(`/search?brand=${encodeURIComponent(product.brand)}`)}>
                  {product.brand}
                </Link>
              )}
              <h1 className="pdp__name">{product.name}</h1>
              {product.sku && <p className="pdp__sku">SKU: {product.sku}</p>}
              <PriceTag price={product.price} size="lg" />
              {product.price.onSale && (
                <p className="pdp__salenote">Sale price applied. You pay {formatKes(product.price.now)} each.</p>
              )}
              <p className={`pdp__stock ${buyable ? "is-in" : "is-out"}`}>
                <span aria-hidden>{buyable ? "●" : "○"}</span> {stockText}
              </p>
              <p className="pdp__summary">{product.summary}</p>

              <div className="pdp__cta">
                <AddToCartButton
                  product={{
                    productId: product.id,
                    slug: product.slug,
                    name: product.name,
                    priceKes: product.price.now,
                    imageUrl: product.imageUrl,
                  }}
                  className="btn btn--primary btn--lg"
                  disabled={!buyable}
                />
              </div>
              {settings.phone && (
                <a
                  className="btn btn--ghost btn--block pdp__wa"
                  href={waHref(
                    settings.phone,
                    `Hi Willary STEM! I'd like to order: ${product.name} (${formatKes(product.price.now)}). ${url}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  💬 Order or ask on WhatsApp
                </a>
              )}
              <ul className="pdp__trust">
                <li>📱 Pay with M-Pesa after we confirm</li>
                <li>🚚 Delivery across Kenya</li>
              </ul>
            </div>
          </div>

          <InfoTabs tabs={tabs} />

          {related.length > 0 && (
            <div className="prelated">
              <div className="shead">
                <h2>You may also like</h2>
              </div>
              <div className="pgrid pgrid--row">
                {related.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
