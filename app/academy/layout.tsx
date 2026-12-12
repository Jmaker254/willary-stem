import type { Metadata } from "next";
import type { ReactNode } from "react";
import AcademyHeader from "@/components/academy/AcademyHeader";
import AcademyFooter from "@/components/academy/AcademyFooter";
import Motion from "@/components/site/Motion";
import { getSettings } from "@/lib/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Willary STEM Academy — Coding & Robotics Classes",
    template: "%s — Willary STEM Academy",
  },
};

export default async function AcademyLayout({ children }: { children: ReactNode }) {
  const settings = await getSettings();
  return (
    <div className="academy">
      <Motion />
      <AcademyHeader phone={settings.phone} />
      <main>{children}</main>
      <AcademyFooter settings={settings} />
    </div>
  );
}
