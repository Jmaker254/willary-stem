import Link from "next/link";
import type { SiteSettings } from "@/lib/types";
import SocialLinks from "@/components/site/SocialLinks";
import { academyHref, iotHref, mainHref, shopHref } from "@/lib/sites";

export default function IotFooter({ settings }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();
  const email = settings.emailProjects || settings.email;
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="mark-img" src="/brand/w-mark.png" alt="" width={34} height={34} />
              Willary STEM Lab &amp; IoT
            </div>
            <p>
              IoT monitoring systems, custom circuit boards, firmware and robots — designed and
              built in Nairobi, running in the field across Kenya.
            </p>
            <SocialLinks social={settings.social} />
          </div>
          <div>
            <h4>Lab &amp; IoT</h4>
            <ul>
              <li><Link href={iotHref("/#build")}>What we build</Link></li>
              <li><Link href={iotHref("/#work")}>Our work</Link></li>
              <li><Link href={iotHref("/#process")}>How we work</Link></li>
              <li><Link href={iotHref("/quote")}>Request a quote</Link></li>
            </ul>
          </div>
          <div>
            <h4>Willary STEM</h4>
            <ul>
              <li><Link href={mainHref("/")}>Main site</Link></li>
              <li><Link href={academyHref("/")}>Academy — classes</Link></li>
              <li><Link href={shopHref("/")}>Shop — kits &amp; parts</Link></li>
              <li><Link href={mainHref("/wrc")}>WRC 2027</Link></li>
              <li><Link href={mainHref("/partner")}>Partner with us</Link></li>
            </ul>
          </div>
          <div>
            <h4>Talk to the lab</h4>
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
