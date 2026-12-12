import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import DeptEmail from "@/components/site/DeptEmail";
import ProductCard from "@/components/shop/ProductCard";
import ProductTabs from "@/components/shop/ProductTabs";
import HeroSlider, { type Slide } from "@/components/shop/HeroSlider";
import { shopHref, shopAbsolute, mainHref } from "@/lib/sites";
import { getProductCategories, getPageImages, getSettings } from "@/lib/content";
import { bestsellers, categoryCounts, getSale, listProducts, shopBrands, type ShopProduct } from "@/lib/shop";
import { saleEndsText } from "@/lib/shop-pricing";
import { waHref } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: { absolute: "Willary STEM Shop — Robot Kits, Arduino & Components in Kenya" },
  description:
    "Robotics kits, Arduino and microcontrollers, electronic components, sensors, 3D designs and power gear from Willary STEM — Nairobi, Kenya.",
  alternates: { canonical: shopAbsolute("/") },
};

function Grid({ products }: { products: ShopProduct[] }) {
  return (
    <div className="pgrid">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 4} />
      ))}
    </div>
  );
}

export default async function ShopPage() {
  const [categories, counts, featured, newest, best, brands, sale, pageImages, settings] = await Promise.all([
    getProductCategories(),
    categoryCounts(),
    listProducts({ sort: "featured", take: 8 }),
    listProducts({ sort: "new", take: 8 }),
    bestsellers(8),
    shopBrands(),
    getSale(),
    getPageImages(),
    getSettings(),
  ]);
  const hasProducts = featured.length > 0;

  // Banners: the sale first, then categories that have a photo.
  const slides: Slide[] = [];
  if (sale.percent > 0) {
    slides.push({
      key: "sale",
      tone: "sale",
      eyebrow: [sale.label, saleEndsText(sale)].filter(Boolean).join(" · "),
      title: `${sale.percent}% off everything`,
      text: "Kits, boards, sensors and components. The discount is already in every price.",
      href: hasProducts ? "#products" : mainHref("/contact"),
      cta: hasProducts ? "Shop the sale" : "Ask about a part",
      image: pageImages["shop_hero"]?.url,
    });
  }
  for (const c of categories.filter((c) => c.imageUrl && (counts[c.slug] ?? 0) > 0).slice(0, 3)) {
    slides.push({
      key: c.slug,
      tone: "dark",
      eyebrow: "Shop by category",
      title: c.name,
      text: c.summary ?? undefined,
      href: shopHref(`/c/${c.slug}`),
      cta: `Shop ${c.name}`,
      image: c.imageUrl,
    });
  }
  if (slides.length === 0) {
    slides.push({
      key: "welcome",
      tone: "brand",
      eyebrow: "Willary STEM Shop",
      title: "Parts and kits for your next build",
      text: "Robot kits, boards, sensors and components from the team that builds and teaches robotics in Nairobi.",
      href: mainHref("/contact"),
      cta: "Ask about a part",
      image: pageImages["shop_hero"]?.url,
    });
  }

  const tabs = [
    featured.length > 0 && { key: "featured", label: "Featured", content: <Grid products={featured} /> },
    best.length > 0 && { key: "best", label: "Bestselling", content: <Grid products={best} /> },
    newest.length > 0 && { key: "new", label: "New arrivals", content: <Grid products={newest} /> },
  ].filter(Boolean) as { key: string; label: string; content: React.ReactNode }[];

  return (
    <>
      <section className="shop-home-hero">
        <div className="container">
          <HeroSlider slides={slides} />
        </div>
      </section>

      <section className="strust" aria-label="Why shop with us">
        <div className="container strust__grid">
          <div>
            <span aria-hidden>📱</span>
            <p>
              <strong>Pay with M-Pesa</strong>
              <small>After we confirm your order</small>
            </p>
          </div>
          <div>
            <span aria-hidden>🚚</span>
            <p>
              <strong>Delivery across Kenya</strong>
              <small>Or pick up in Nairobi</small>
            </p>
          </div>
          <div>
            <span aria-hidden>🛠️</span>
            <p>
              <strong>Advice from engineers</strong>
              <small>Ask which part fits your project</small>
            </p>
          </div>
          <div>
            <span aria-hidden>💬</span>
            <p>
              <strong>Help on WhatsApp</strong>
              <small>Not sure what you need? Ask us</small>
            </p>
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="section section--tight">
          <div className="container">
            <div className="shead">
              <h2>Shop by category</h2>
            </div>
            <div className="stiles">
              {categories.map((c) => (
                <Link key={c.slug} href={shopHref(`/c/${c.slug}`)} className="stile">
                  <span className="stile__img">
                    {c.imageUrl ? (
                      <Image src={c.imageUrl} alt="" fill sizes="(max-width: 640px) 45vw, 180px" />
                    ) : (
                      <span aria-hidden>📦</span>
                    )}
                  </span>
                  <span className="stile__name">{c.name}</span>
                  <span className="stile__count">
                    {counts[c.slug] ? `${counts[c.slug]} product${counts[c.slug] === 1 ? "" : "s"}` : "Coming soon"}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section section--tight" id="products">
        <div className="container">
          {hasProducts ? (
            <ProductTabs tabs={tabs} />
          ) : (
            <div className="sempty">
              <span aria-hidden>🧰</span>
              <h2>We&apos;re stocking the shelves</h2>
              <p>
                Products are being added now. Need something today? Tell us what you&apos;re building and we&apos;ll
                find the part.
              </p>
              <p className="sempty__actions">
                <Link className="btn btn--primary" href={mainHref("/contact")}>
                  Ask about a part
                </Link>
                {settings.phone && (
                  <a
                    className="btn btn--ghost"
                    href={waHref(settings.phone, "Hi Willary STEM! I'm looking for a part.")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp us
                  </a>
                )}
              </p>
            </div>
          )}
        </div>
      </section>

      {brands.length > 0 && (
        <section className="section section--tight">
          <div className="container">
            <div className="shead">
              <h2>Shop by brand</h2>
            </div>
            <ul className="sbrands">
              {brands.slice(0, 16).map((b) => (
                <li key={b.name}>
                  <Link href={shopHref(`/search?brand=${encodeURIComponent(b.name)}`)}>
                    {b.name}
                    <small>{b.count}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container newsletter">
          <p className="eyebrow">Need something specific?</p>
          <h2>Can&rsquo;t find a part?</h2>
          <p>Tell us what you need and we&rsquo;ll source it or point you the right way.</p>
          <p style={{ marginTop: 20 }}>
            <Link className="btn btn--primary" href={mainHref("/contact")}>
              Get in touch
            </Link>
          </p>
          <DeptEmail topic="an order or a part" email={settings.emailShop} />
        </div>
      </section>
    </>
  );
}
