import Link from "next/link";
import type { SiteSettings } from "@/lib/types";
import SocialLinks from "@/components/site/SocialLinks";
import { academyHref, iotHref, mainHref, shopHref } from "@/lib/sites";

export default function ShopFooter({
  settings,
  categories,
}: {
  settings: SiteSettings;
  categories: { slug: string; name: string }[];
}) {
  const year = new Date().getFullYear();
  const email = settings.emailShop || settings.email;
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="mark-img" src="/brand/w-mark.png" alt="" width={34} height={34} />
              Willary STEM Shop
            </div>
            <p>
              Robot kits, boards, components and designs for your next build, from the team that
              builds and teaches robotics in Nairobi.
            </p>
            <SocialLinks social={settings.social} />
          </div>
          <div>
            <h4>Shop</h4>
            <ul>
              <li><Link href={shopHref("/")}>All products</Link></li>
              {categories.slice(0, 6).map((c) => (
                <li key={c.slug}><Link href={shopHref(`/c/${c.slug}`)}>{c.name}</Link></li>
              ))}
              <li><Link href={shopHref("/cart")}>Your cart</Link></li>
            </ul>
          </div>
          <div>
            <h4>Willary STEM</h4>
            <ul>
              <li><Link href={mainHref("/")}>Main site</Link></li>
              <li><Link href={academyHref("/")}>Academy — classes</Link></li>
              <li><Link href={iotHref("/")}>Lab &amp; IoT</Link></li>
              <li><Link href={mainHref("/wrc")}>WRC 2027</Link></li>
              <li><Link href={mainHref("/support")}>Support us</Link></li>
            </ul>
          </div>
          <div>
            <h4>Orders &amp; questions</h4>
            <ul>
              <li>📍 {settings.location}</li>
              <li>
                📞 <a href={`tel:${settings.phone.replace(/\s+/g, "")}`}>{settings.phone}</a>
              </li>
              {email && (
                <li>
                  ✉️ <a href={`mailto:${email}`}>{email}</a>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            &copy; {year} {settings.siteName} / Willarystem Robotics
          </span>
          <span>
            <Link href={mainHref("/terms")}>Terms</Link>
            <Link href={mainHref("/privacy")}>Privacy</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
