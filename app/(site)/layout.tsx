import type { ReactNode } from "react";
import Announce from "@/components/site/Announce";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import Motion from "@/components/site/Motion";
import NinaChat from "@/components/site/NinaChat";
import { getSettings } from "@/lib/content";
import { ninaEnabled } from "@/lib/nina";
import { waHref } from "@/lib/whatsapp";
import { SITE_URL } from "@/lib/site";
import { academyAbsolute, iotAbsolute, shopAbsolute } from "@/lib/sites";

// Content is DB-driven and editable from the admin — always render fresh.
export const dynamic = "force-dynamic";

export default async function SiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  const settings = await getSettings();
  return (
    <>
      <Motion />
      <Announce settings={settings} />
      <Header siteName={settings.siteName} logoUrl={settings.logoUrl || undefined} phone={settings.phone} />
      <main>{children}</main>
      <Footer settings={settings} />
      <NinaChat
        live={ninaEnabled()}
        links={{
          whatsapp: waHref(settings.phone, "Hi Willary STEM! I was chatting with Nina on the website."),
          tiktok: settings.social.tiktok || "https://www.tiktok.com/@willarystemrobotics1",
          academy: academyAbsolute("/"),
          wrc: `${SITE_URL}/wrc`,
          support: `${SITE_URL}/support`,
          impact: `${SITE_URL}/impact`,
          shop: shopAbsolute("/"),
          lab: iotAbsolute("/quote"),
          nina: `${SITE_URL}/nina`,
          contact: `${SITE_URL}/contact`,
        }}
      />
    </>
  );
}
