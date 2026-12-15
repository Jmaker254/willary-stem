import type { Metadata } from "next";
import Link from "next/link";
import PartnerForm from "@/components/forms/PartnerForm";
import PartnerWall from "@/components/site/PartnerWall";
import PageHero from "@/components/site/PageHero";
import TicketCards from "@/components/site/TicketCards";
import {
  getSettings,
  getSiteStats,
  getEventTickets,
  getPartners,
  getPageImages,
} from "@/lib/content";

export const metadata: Metadata = {
  alternates: { canonical: "/partner" },
  title: "Partner With Us",
  description:
    "Sponsor Willary STEM's school programs, community robot visits, and WRC 2027 — the Willary Robotics Competition Nairobi. Sponsor tiers, exhibitor pricing, and a partnership enquiry form.",
};

const WAYS = [
  { icon: "🏫", title: "Sponsor a school program", body: "Fund a term of coding, electronics, or robotics for a school that can't cover the cost." },
  { icon: "🌍", title: "Sponsor community visits", body: "Cover transport, equipment, and materials for robot visits toward the 1,000-child goal." },
  { icon: "🏆", title: "Sponsor WRC 2027", body: "Back the Willary Robotics Competition Nairobi on 13 March 2027 — learners from primary school to university, on stage and online." },
  { icon: "🔧", title: "Commission a build", body: "Custom PCB, robot, or IoT system designed and delivered by the Willary lab." },
  { icon: "🎁", title: "In-kind support", body: "Components, tools, prizes, venue, catering, or transport — all useful." },
  { icon: "🤝", title: "Long-term partner", body: "An annual partnership across programs, events, and content." },
];

export default async function PartnerPage() {
  const [settings, stats, tickets, partners, pageImages] = await Promise.all([
    getSettings(),
    getSiteStats("partner"),
    getEventTickets("wrc-2027"),
    getPartners(),
    getPageImages(),
  ]);

  // WRC 2027 company packages (prices set in Admin → Content → WRC tickets).
  const companies = tickets.filter((t) => t.group === "companies");
  const booths = companies.filter((t) => /booth/i.test(t.name));
  const sponsorships = companies.filter((t) => !/booth/i.test(t.name));

  return (
    <>
      <PageHero bg={pageImages["partner_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » Partner With Us
        </p>
        <h1>Partner With Us</h1>
        <p>
          Back real, visible STEM work in Kenya — school programs, community
          robot visits, and WRC 2027 — the Willary Robotics Competition Nairobi.
        </p>
      </PageHero>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Why Partner</span>
            <h2>Your support goes into work that ships</h2>
            <p>
              Willary STEM is a registered, tax-compliant business that delivers
              programs, publishes its builds, and runs events — sponsorship is
              spent on delivery, not overhead.
            </p>
          </div>
          <div className="statrow">
            {stats.map((s) => (
              <div key={s.key}>
                <div className="num">{s.num}</div>
                <div className="lbl">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Ways to Partner</span>
            <h2>Pick what fits your goals</h2>
          </div>
          <div className="grid grid--3">
            {WAYS.map((w) => (
              <article className="card" key={w.title}>
                <div className="icon">{w.icon}</div>
                <h3>{w.title}</h3>
                <p>{w.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {sponsorships.length > 0 && (
        <section className="section" id="sponsor">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Sponsorship · WRC 2027</span>
              <h2>Sponsor the Willary Robotics Competition</h2>
              <p>
                Back 1,000 young innovators on 13 March 2027. Packages can be tailored to your objectives and
                budget. <Link href="/wrc">About WRC 2027 →</Link>
              </p>
            </div>
            <TicketCards items={sponsorships} phone={settings.phone} />
          </div>
        </section>
      )}

      {booths.length > 0 && (
        <section className="section section--alt" id="exhibit">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Exhibition · WRC 2027</span>
              <h2>Exhibition booths</h2>
              <p>Show your product or project to learners, schools and families on the day.</p>
            </div>
            <TicketCards items={booths} phone={settings.phone} />
          </div>
        </section>
      )}

      {partners.length > 0 && (
        <section className="section">
          <div className="container section-head" style={{ maxWidth: 820 }}>
            <span className="eyebrow">In good company</span>
            <h2>Past partners &amp; collaborators</h2>
            <p>
              Organisations that have worked with Willary STEM on programs,
              events and builds. Sponsorship backs the event and Kenya&apos;s
              builder community as a whole.
            </p>
            <PartnerWall partners={partners} />
          </div>
        </section>
      )}

      <section className="section section--alt" id="enquiry">
        <div className="container contact-grid">
          <div>
            <span className="eyebrow">Partnership Enquiry</span>
            <h2>Tell us what you have in mind</h2>
            <p>
              Send a few details and we&apos;ll reply with the current
              partnership pack and a call time.
            </p>
            <ul className="contact-list">
              <li>
                <span className="icon">✉️</span>
                <div>
                  <h3>Email</h3>
                  <p>
                    <a href={`mailto:${settings.emailPartners}`}>{settings.emailPartners}</a>
                  </p>
                </div>
              </li>
              <li>
                <span className="icon">📞</span>
                <div>
                  <h3>Phone</h3>
                  <p>
                    <a href={`tel:${settings.phone.replace(/\s+/g, "")}`}>
                      {settings.phone}
                    </a>
                  </p>
                </div>
              </li>
              <li>
                <span className="icon">📍</span>
                <div>
                  <h3>Based in</h3>
                  <p>{settings.location}</p>
                </div>
              </li>
              <li>
                <span className="icon">🧾</span>
                <div>
                  <h3>Registered</h3>
                  <p>Reg. No. {settings.regNo} · KRA / eTIMS compliant</p>
                </div>
              </li>
            </ul>
          </div>
          <PartnerForm />
        </div>
      </section>
    </>
  );
}
