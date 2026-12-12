import type { Metadata } from "next";
import type { ReactNode } from "react";
import IotHeader from "@/components/iot/IotHeader";
import IotFooter from "@/components/iot/IotFooter";
import Motion from "@/components/site/Motion";
import { getSettings } from "@/lib/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Willary STEM Lab & IoT — IoT Systems, PCBs & Robots in Kenya",
    template: "%s — Willary STEM Lab & IoT",
  },
};

export default async function IotLayout({ children }: { children: ReactNode }) {
  const settings = await getSettings();
  return (
    <div className="iot-site">
      <Motion />
      <IotHeader phone={settings.phone} />
      <main>{children}</main>
      <IotFooter settings={settings} />
    </div>
  );
}
