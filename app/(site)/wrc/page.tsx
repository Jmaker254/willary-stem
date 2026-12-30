import { jsonLd } from "@/lib/json-ld";
import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import DeptEmail from "@/components/site/DeptEmail";
import { getSettings, getPageImages, getEventTickets, getEventDocuments, getEvents } from "@/lib/content";
import TicketCards from "@/components/site/TicketCards";
import DocumentList from "@/components/site/DocumentList";
import VideoClips from "@/components/site/VideoClips";
import { SITE_URL } from "@/lib/site";

const TITLE = "WRC Edition II — Willary Robotics Competition Nairobi 2027";
const DESCRIPTION =
  "Engineering Sustainable Cities Through Robotics and AI. 1,000 learners, from primary to university, build robots that tackle real city problems. Saturday 13 March 2027 at All Saints Cathedral School, Nairobi. Sponsors and partners wanted.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/wrc" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/wrc" },
};

const CATEGORIES = [
  { icon: "🎈", name: "Eco Balloon Combat" },
  { icon: "🧭", name: "Robo Missions" },
  { icon: "⚽", name: "Soccer Bots" },
  { icon: "🥋", name: "Sumo Bots" },
  { icon: "🌱", name: "Eco Challenge", isNew: true },
];

const EXPECT = [
  { icon: "🏆", title: "Five competition categories", body: "Learners build, program and battle robots across five categories, from Sumo Bots to the new Eco Challenge." },
  { icon: "🏙️", title: "Robots for real city problems", body: "Teams design robots that tackle the challenges our cities face every day, like waste and floods." },
  { icon: "🧪", title: "Exhibitions", body: "Projects, prototypes and builds from schools, universities and makers on display." },
  { icon: "🎓", title: "A live robotics class", body: "A hands-on session on the day, open to learners who are just getting started." },
  { icon: "🎤", title: "Nina co-hosting on stage", body: "Nina joins us to co-host the day's competitions and showcases." },
];

const ASKS = [
  { icon: "🤝", title: "Sponsors", body: "Back 1,000 young innovators. Sponsorship covers kits, materials, prizes and getting learners to the competition." },
  { icon: "🌍", title: "Partners", body: "Organisations and individuals who believe every child deserves a chance to build with STEM." },
];

const TICKET_GROUPS = [
  { key: "schools", icon: "🏫", title: "Schools", intro: "Bring a team to compete, or bring learners to watch, learn and meet Nina." },
  { key: "visitors", icon: "👨‍👩‍👧", title: "Parents, visitors & teachers", intro: "Come and cheer the teams on." },
  { key: "companies", icon: "🏢", title: "Companies & sponsors", intro: "Exhibit on the day, or sponsor 1,000 young innovators." },
];

export default async function WrcPage() {
  const [settings, pageImages, tickets, docs, events] = await Promise.all([
    getSettings(),
    getPageImages(),
    getEventTickets("wrc-2027"),
    getEventDocuments("wrc-2027"),
    getEvents(),
  ]);
  const poster = events.find((e) => e.slug === "wrc-2027")?.posterUrl || null;
  const schoolDocs = docs.filter((d) => d.section === "schools");
  const ruleDocs = docs.filter((d) => d.section === "rules");
  const sponsorDocs = docs.filter((d) => d.section === "sponsors");
  const ticketGroups = TICKET_GROUPS.map((g) => ({ ...g, items: tickets.filter((t) => t.group === g.key) })).filter((g) => g.items.length > 0);
  const phoneDigits = settings.phone.replace(/\D/g, "").replace(/^0/, "254");
  const waText = encodeURIComponent(
    "Hello William, I'd like to support WRC Edition II (Willary Robotics Competition Nairobi, 13 March 2027).",
  );
  const wa = `https://wa.me/${phoneDigits}?text=${waText}`;

  // Google wants "offers" on an Event. Each ticket/package becomes an Offer; a
  // price is only included once it has been set in Admin → WRC tickets (never a
  // made-up or zero price). Without any tickets, the registration page is the offer.
  const priced = (t: (typeof tickets)[number]) => {
    const n = Number(t.price.replace(/[^\d.]/g, ""));
    return /\d/.test(t.price) && n > 0 ? n : null;
  };
  const offers = (tickets.length ? tickets : [null]).map((t) => {
    const price = t ? priced(t) : null;
    return {
      "@type": "Offer",
      ...(t ? { name: t.name } : { name: "School registration" }),
      url: `${SITE_URL}${t?.group === "schools" || !t ? "/wrc/register" : "/wrc#tickets"}`,
      ...(price ? { price, priceCurrency: "KES" } : {}),
      availability: "https://schema.org/InStock",
      validFrom: "2026-12-01",
    };
  });

  const eventJsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: "WRC Edition II — Willary Robotics Competition Nairobi",
    description: DESCRIPTION,
    startDate: "2027-03-13",
    // A one-day event: it ends on the same day it starts.
    endDate: "2027-03-13",
    ...(poster ? { image: [poster] } : {}),
    offers,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: "All Saints Cathedral School",
      address: { "@type": "PostalAddress", addressLocality: "Nairobi", addressCountry: "KE" },
    },
    organizer: { "@type": "Organization", name: "Willary STEM Robotics", url: SITE_URL },
    url: `${SITE_URL}/wrc`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(eventJsonLd) }}
      />
      <PageHero bg={pageImages["wrc_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » <Link href="/events">Events</Link> » WRC 2027
        </p>
        <span className="wrc-kicker">WRC Edition II · Willary Robotics Competition Nairobi</span>
        <h1>Engineering Sustainable Cities Through Robotics and AI</h1>
        <p>
          Learners from primary school to university build robots that take on
          the problems our cities face, like waste and floods, and compete to
          show what they can do.
        </p>
        <ul className="wrc-facts">
          <li><strong>Sat 13 March 2027</strong><span>Save the date</span></li>
          <li><strong>All Saints Cathedral School</strong><span>Nairobi</span></li>
          <li><strong>Primary → University</strong><span>Learners of every level</span></li>
          <li><strong>5 categories</strong><span>{CATEGORIES.map((c) => c.name).join(" · ")}</span></li>
        </ul>
        <p className="wrc-hero-cta">
          <Link className="btn btn--primary" href="/wrc/register">Register your school</Link>
          <Link className="btn wrc-ghost" href="/wrc/teachers">Teachers&apos; waitlist</Link>
          {ticketGroups.length > 0 && (
            <a className="btn wrc-ghost" href="#tickets">Tickets &amp; packages</a>
          )}
          <a className="btn wrc-ghost" href="#downloads">Downloads</a>
          <a className="btn wrc-ghost" href="#sponsors">Sponsor or exhibit</a>
          <a className="btn wrc-ghost" href={wa} target="_blank" rel="noopener noreferrer">
            WhatsApp William
          </a>
        </p>
      </PageHero>

      <section className="section">
        <div className="container" style={{ maxWidth: 860 }}>
          <span className="eyebrow">Why it matters</span>
          <h2>Young people building the cities they want to live in</h2>
          <p>
            Every child who builds a robot learns that problems can be solved,
            and that they can be the ones to solve them. WRC Edition II brings
            1,000 learners together to design, build and test robots aimed at
            real urban challenges, from managing waste to responding to floods.
          </p>
          <p>
            Edition I brought student and hobbyist teams together to build and
            compete. Edition II grows that into a day for learners across
            Kenya, at every level.{" "}
            <Link href="/events">See Edition I →</Link>
          </p>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Competition categories</span>
            <h2>Five ways to compete</h2>
          </div>
          <ul className="wrc-cats">
            {CATEGORIES.map((c) => (
              <li key={c.name}>
                <span className="wrc-cats__icon" aria-hidden>{c.icon}</span>
                <span>{c.name}</span>
                {c.isNew && <span className="badge is-new">New</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">On the day</span>
            <h2>What to expect</h2>
          </div>
          <div className="grid grid--3">
            {EXPECT.map((x) => (
              <article className="card" key={x.title}>
                <div className="icon" aria-hidden>{x.icon}</div>
                <h3>{x.title}</h3>
                <p>{x.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <VideoClips page="wrc" eyebrow="Watch" title="From the arena" intro="Short clips from WRC. Tap a link for the full video." />

      {(schoolDocs.length > 0 || ruleDocs.length > 0) && (
        <section className="section section--alt" id="downloads">
          <div className="container" style={{ maxWidth: 900 }}>
            <div className="section-head">
              <span className="eyebrow">Downloads</span>
              <h2>For schools and teachers</h2>
              <p>Everything you need to bring a team: what the competition is, how to prepare, and the rules for each category.</p>
            </div>
            {schoolDocs.length > 0 && (
              <div className="doc-group">
                <h3>Information for schools &amp; teachers</h3>
                <DocumentList docs={schoolDocs} />
              </div>
            )}
            {ruleDocs.length > 0 && (
              <div className="doc-group">
                <h3>Category rules</h3>
                <DocumentList docs={ruleDocs} />
              </div>
            )}
            <p style={{ textAlign: "center", marginTop: 28 }}>
              <Link className="btn btn--primary" href="/wrc/register">Register your school online</Link>{" "}
              <Link className="btn btn--ghost" href="/wrc/teachers">Teachers: join the waitlist</Link>
            </p>
          </div>
        </section>
      )}

      {ticketGroups.length > 0 && (
        <section className="section wrc-tickets" id="tickets">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Tickets &amp; packages</span>
              <h2>Book your place at WRC 2027</h2>
              <p>
                Tap <strong>Book on WhatsApp</strong>: a message opens, ready to send. We reply with payment
                details and confirm your place once you&apos;ve paid.
              </p>
            </div>
            {(settings.wrcEarlyBirdEnds || settings.wrcRegistrationCloses) && (
              <ul className="wrc-dates">
                {settings.wrcEarlyBirdEnds && (
                  <li>
                    <span aria-hidden>⏰</span>
                    <span>
                      <strong>Early bird ends {settings.wrcEarlyBirdEnds}.</strong>
                      {settings.wrcEarlyBirdNote ? ` ${settings.wrcEarlyBirdNote}` : ""}
                    </span>
                  </li>
                )}
                {settings.wrcRegistrationCloses && (
                  <li>
                    <span aria-hidden>📅</span>
                    <span>
                      <strong>Registration closes {settings.wrcRegistrationCloses}.</strong>
                    </span>
                  </li>
                )}
              </ul>
            )}
            {ticketGroups.map((g) => (
              <div className="wrc-tickets__group" key={g.key}>
                <h3>
                  <span aria-hidden>{g.icon}</span> {g.title}
                </h3>
                <p className="wrc-tickets__intro">{g.intro}</p>
                <TicketCards items={g.items} phone={settings.phone} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section section--alt" id="sponsors">
        <div className="container" style={{ maxWidth: 900 }}>
          <div className="section-head">
            <span className="eyebrow">Sponsors and exhibitors</span>
            <h2>Put your brand in front of 1,000 young innovators</h2>
            <p>
              Read the prospectus and exhibitor proposal, then see the{" "}
              <Link href="/partner#sponsor">sponsorship packages</Link> and{" "}
              <Link href="/partner#exhibit">exhibition booths</Link>.
            </p>
          </div>
          {sponsorDocs.length > 0 && <DocumentList docs={sponsorDocs} />}
        </div>
      </section>

      <section className="section section--tint" id="support">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Our call</span>
            <h2>Help us put 1,000 young innovators on the stage</h2>
            <p>We&apos;re looking for people and organisations to make Edition II happen.</p>
          </div>
          <div className="grid grid--3">
            {ASKS.map((x) => (
              <article className="card" key={x.title}>
                <div className="icon" aria-hidden>{x.icon}</div>
                <h3>{x.title}</h3>
                <p>{x.body}</p>
              </article>
            ))}
          </div>
          <div className="newsletter" style={{ marginTop: 36 }}>
            <p>
              <strong>To join, call or WhatsApp William on {settings.phone}.</strong>
            </p>
            <p style={{ marginTop: 16 }}>
              <a className="btn btn--primary" href={wa} target="_blank" rel="noopener noreferrer">
                WhatsApp William
              </a>{" "}
              <a
                className="btn btn--ghost"
                href={`tel:+${phoneDigits}`}
                style={{ marginLeft: 10 }}
              >
                Call {settings.phone}
              </a>
            </p>
            <DeptEmail topic="sponsoring or partnering" email={settings.emailPartners} />
            <DeptEmail topic="taking part" email={settings.emailEvents} style={{ marginTop: 4 }} />
          </div>
        </div>
      </section>
    </>
  );
}
