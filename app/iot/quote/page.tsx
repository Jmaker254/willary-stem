import type { Metadata } from "next";
import Link from "next/link";
import ProjectEnquiryForm from "@/components/forms/ProjectEnquiryForm";
import { getSettings } from "@/lib/content";
import { PROJECT_KINDS } from "@/lib/iot";
import { iotAbsolute, iotHref } from "@/lib/sites";
import { DEFAULT_OG_IMAGE } from "@/lib/site";
import { waHref } from "@/lib/whatsapp";

const DESCRIPTION =
  "Tell Willary STEM about your IoT, electronics or robotics project — monitoring systems, automation, custom PCBs and prototypes. We reply with questions and a quote.";

export const metadata: Metadata = {
  title: "Request a quote",
  description: DESCRIPTION,
  alternates: { canonical: iotAbsolute("/quote") },
  openGraph: {
    title: "Request a quote — Willary STEM Lab & IoT",
    description: DESCRIPTION,
    url: iotAbsolute("/quote"),
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function QuotePage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const [settings, sp] = await Promise.all([getSettings(), searchParams]);
  const defaultKind = (PROJECT_KINDS as readonly string[]).includes(sp.kind ?? "") ? sp.kind! : "";

  return (
    <section className="section call-page">
      <div className="container call-grid">
        <div className="call-intro">
          <p className="breadcrumb">
            <Link href={iotHref("/")}>Lab &amp; IoT</Link> » Request a quote
          </p>
          <span className="eyebrow">Start a project</span>
          <h1>Tell us what you need built</h1>
          <p className="lead">
            A few lines is enough to start. We&apos;ll reply with questions, a suggested approach
            and a quote.
          </p>
          <ul className="call-points">
            <li>
              <span aria-hidden>🌾</span>
              <div>
                <strong>Farms &amp; water</strong>
                <p>Irrigation, soil and weather sensing, tank levels, metered dispensing.</p>
              </div>
            </li>
            <li>
              <span aria-hidden>🏫</span>
              <div>
                <strong>Schools &amp; buildings</strong>
                <p>Detection and alert systems, access control, monitoring dashboards.</p>
              </div>
            </li>
            <li>
              <span aria-hidden>🔧</span>
              <div>
                <strong>Products &amp; prototypes</strong>
                <p>Custom boards, firmware and working prototypes for your idea.</p>
              </div>
            </li>
          </ul>
          {settings.phone && (
            <p className="call-wa">
              Rather talk it through?{" "}
              <a
                href={waHref(settings.phone, "Hi Willary STEM! I'd like to talk about an IoT / hardware project.")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Message us on WhatsApp
              </a>
            </p>
          )}
        </div>
        <div>
          <ProjectEnquiryForm defaultKind={defaultKind} />
        </div>
      </div>
    </section>
  );
}
