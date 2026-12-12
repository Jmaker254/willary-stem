import type { Metadata } from "next";
import Link from "next/link";
import CallBookingForm from "@/components/forms/CallBookingForm";
import { getSettings } from "@/lib/content";
import { academyAbsolute, academyHref } from "@/lib/sites";
import { DEFAULT_OG_IMAGE } from "@/lib/site";
import { waHref } from "@/lib/whatsapp";
import { availableSlots } from "@/lib/calls";
import { describeHours, parseHours } from "@/lib/call-slots";

// Open slots change as people book, so render fresh each time.
export const dynamic = "force-dynamic";

const DESCRIPTION =
  "Book a free call with Willary STEM Academy on Zoom, phone or WhatsApp. Tell us about your child and we'll recommend the right coding or robotics class.";

export const metadata: Metadata = {
  title: "Book a free call",
  description: DESCRIPTION,
  alternates: { canonical: academyAbsolute("/call") },
  openGraph: {
    title: "Book a free call — Willary STEM Academy",
    description: DESCRIPTION,
    url: academyAbsolute("/call"),
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function CallPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const [settings, sp] = await Promise.all([getSettings(), searchParams]);
  const slots = await availableSlots(settings.callHours);
  // eslint-disable-next-line react-hooks/purity -- request-time timestamp on a dynamic page
  const renderedAt = Date.now();
  const defaultInterest = sp.for === "school" ? "A program for my school" : "";

  return (
    <section className="section call-page">
      <div className="container call-grid">
        <div className="call-intro">
          <p className="breadcrumb">
            <Link href={academyHref("/")}>Academy</Link> » Book a call
          </p>
          <span className="eyebrow">Free · No obligation</span>
          <h1>Let&apos;s talk about your child&apos;s learning</h1>
          <p className="lead">
            Pick a time that suits you. We show it in your own time zone and convert it to
            Nairobi time for us, so nobody misses the call.
          </p>
          <ul className="call-points">
            <li>
              <span aria-hidden>🎯</span>
              <div>
                <strong>The right class</strong>
                <p>We&apos;ll match your child&apos;s age and experience to the right class.</p>
              </div>
            </li>
            <li>
              <span aria-hidden>💬</span>
              <div>
                <strong>All your questions</strong>
                <p>Schedules, fees, online vs in person, what your child needs.</p>
              </div>
            </li>
            <li>
              <span aria-hidden>🤝</span>
              <div>
                <strong>Agree a plan</strong>
                <p>When you&apos;re ready, we&apos;ll help you book a place.</p>
              </div>
            </li>
          </ul>
          {settings.phone && (
            <p className="call-wa">
              Prefer to text?{" "}
              <a
                href={waHref(settings.phone, "Hi Willary STEM! I'd like to ask about classes.")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Message us on WhatsApp
              </a>
            </p>
          )}
        </div>
        <div>
          <CallBookingForm
            defaultInterest={defaultInterest}
            slots={slots.map((s) => s.toISOString())}
            feeKes={settings.classFeeKes}
            feeUsd={settings.classFeeUsd}
            renderedAt={renderedAt}
            hours={describeHours(parseHours(settings.callHours))}
          />
        </div>
      </div>
    </section>
  );
}
