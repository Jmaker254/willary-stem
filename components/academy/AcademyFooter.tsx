import Link from "next/link";
import type { SiteSettings } from "@/lib/types";
import SocialLinks from "@/components/site/SocialLinks";
import { academyHref, iotHref, mainHref, shopHref } from "@/lib/sites";

export default function AcademyFooter({ settings }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();
  const email = settings.emailClasses || settings.email;
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="mark-img" src="/brand/w-mark.png" alt="" width={34} height={34} />
              Willary STEM Academy
            </div>
            <p>
              Hands-on coding, electronics and robotics classes, online and in person. We teach
              children to understand how things work, then build their own.
            </p>
            <SocialLinks social={settings.social} />
          </div>
          <div>
            <h4>Academy</h4>
            <ul>
              <li><Link href={academyHref("/#classes")}>Upcoming classes</Link></li>
              <li><Link href={academyHref("/call")}>Book a free call</Link></li>
              <li><Link href={academyHref("/#how")}>How it works</Link></li>
              <li><Link href={academyHref("/#faq")}>Questions</Link></li>
              <li><Link href={mainHref("/contact")}>School programs</Link></li>
            </ul>
          </div>
          <div>
            <h4>Willary STEM</h4>
            <ul>
              <li><Link href={mainHref("/")}>Main site</Link></li>
              <li><Link href={iotHref("/")}>Lab &amp; IoT</Link></li>
              <li><Link href={shopHref("/")}>Shop — kits &amp; parts</Link></li>
              <li><Link href={mainHref("/wrc")}>WRC 2027</Link></li>
              <li><Link href={mainHref("/support")}>Support us</Link></li>
            </ul>
          </div>
          <div>
            <h4>Talk to us</h4>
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
