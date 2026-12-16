import { jsonLd } from "@/lib/json-ld";
import type { Metadata } from "next";
import Link from "next/link";
import Testimonials from "@/components/site/Testimonials";
import DeptEmail from "@/components/site/DeptEmail";
import CohortBookingForm from "@/components/forms/CohortBookingForm";
import { getSchools, getPageImages, getCohorts, getTestimonials, getSettings } from "@/lib/content";
import { parseFaq } from "@/lib/academy";
import { academyAbsolute, academyHref, mainHref } from "@/lib/sites";
import { DEFAULT_OG_IMAGE } from "@/lib/site";
import { waHref } from "@/lib/whatsapp";
import VideoClips from "@/components/site/VideoClips";
import ClipPlayer from "@/components/site/ClipPlayer";
import { fullVideoLabel } from "@/lib/video-clips";

const DESCRIPTION =
  "Hands-on coding, electronics and robotics classes for children, teens and adults — online or in person in Nairobi. See upcoming classes, book a place, or book a free call.";

export const metadata: Metadata = {
  title: { absolute: "Willary STEM Academy — Coding & Robotics Classes for Kids" },
  description: DESCRIPTION,
  alternates: { canonical: academyAbsolute("/") },
  openGraph: {
    title: "Willary STEM Academy — Coding & Robotics Classes",
    description: DESCRIPTION,
    url: academyAbsolute("/"),
    images: [DEFAULT_OG_IMAGE],
  },
};

const MODE_LABEL: Record<string, string> = { ONLINE: "Online", PHYSICAL: "In person", HYBRID: "Hybrid" };

const LEARN = [
  {
    icon: "🧩",
    title: "Coding",
    body: "Block-based programming with Scratch and PictoBlocks — logic, loops, events, then their own games and animations.",
    chips: ["Scratch", "PictoBlocks", "Ages 8+"],
  },
  {
    icon: "⚡",
    title: "Electronics",
    body: "Circuits, components, soldering and safe hands-on practice — the foundation every robotics student needs.",
    chips: ["Circuits", "Soldering", "Breadboarding"],
  },
  {
    icon: "🤖",
    title: "ESP32 / Arduino robotics",
    body: "Building and programming real robots: sensors, motors, wireless control and autonomous behaviour.",
    chips: ["ESP32", "Arduino", "Sensors & motors"],
  },
  {
    icon: "🚀",
    title: "Bootcamps & competitions",
    body: "Intensive holiday builds for keen students and teams, including preparation for robotics competitions.",
    chips: ["Holiday intensives", "Competition prep", "Team builds"],
  },
];

export default async function AcademyHome() {
  const [schools, pageImages, cohorts, studentQuotes, settings] = await Promise.all([
    getSchools(),
    getPageImages(),
    getCohorts(),
    getTestimonials("students"),
    getSettings(),
  ]);
  const heroBg = pageImages["programs_hero"]?.url || null;
  const upcoming = cohorts.filter((c) => c.status !== "CLOSED");
  const faq = parseFaq(settings.academyFaq);
  const faqJsonLd =
    faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }
      : null;

  return (
    <>
      {/* Hero — answers "can my child learn here, and what do I do next?" */}
      <section
        className={`ac-hero${heroBg ? " has-photo" : ""}`}
        style={heroBg ? { backgroundImage: `url(${heroBg})` } : undefined}
      >
        <div className="ac-hero__orbs" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="container ac-hero__grid">
          <div className="ac-hero__copy">
            <span className="eyebrow">Willary STEM Academy · {settings.location}</span>
            <h1>
              Your child can <span className="grad-text">build real robots.</span>
            </h1>
            <p className="lead">
              Hands-on coding, electronics and robotics classes — online or in person. We
              don&apos;t just teach screens: students take things apart, understand how they work,
              and build their own.
            </p>
            <div className="hero-cta">
              <Link className="btn btn--primary btn--lg" href="#classes">
                See classes &amp; book
              </Link>
              <Link className="btn btn--ghost btn--lg" href={academyHref("/call")}>
                📞 Book a free call
              </Link>
            </div>
            <ul className="ac-trust">
              <li>🎒 Ages 8 to adult</li>
              <li>🌍 Online or in person</li>
              <li>🛠️ Real hardware, real builds</li>
              <li>📱 Pay by M-Pesa</li>
            </ul>
          </div>

          <aside className="ac-start" aria-label="Start here">
            <p className="ac-start__title">Start here</p>
            <Link className="ac-path" href="#classes">
              <span className="ac-path__icon" aria-hidden>📚</span>
              <span>
                <strong>I&apos;m ready to join</strong>
                <small>Pick an upcoming class and book a place</small>
              </span>
              <span className="ac-path__go" aria-hidden>→</span>
            </Link>
            <Link className="ac-path" href={academyHref("/call")}>
              <span className="ac-path__icon" aria-hidden>📞</span>
              <span>
                <strong>I have questions first</strong>
                <small>Book a free call — Zoom, phone or WhatsApp</small>
              </span>
              <span className="ac-path__go" aria-hidden>→</span>
            </Link>
            <Link className="ac-path" href={academyHref("/call?for=school")}>
              <span className="ac-path__icon" aria-hidden>🏫</span>
              <span>
                <strong>I&apos;m a school</strong>
                <small>Term programs, bootcamps &amp; coaching</small>
              </span>
              <span className="ac-path__go" aria-hidden>→</span>
            </Link>
          </aside>
        </div>
      </section>

      {/* What they learn */}
      <section className="section" id="learn">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">What They Learn</span>
            <h2>From first code to working robots</h2>
            <p>Every class ends with something your child built and can explain.</p>
          </div>
          <div className="grid grid--4 ac-learn">
            {LEARN.map((l) => (
              <article className="card" key={l.title}>
                <div className="icon">{l.icon}</div>
                <h3>{l.title}</h3>
                <p>{l.body}</p>
                <ul className="chips">
                  {l.chips.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="section section--alt" id="how">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How It Works</span>
            <h2>Joining takes a few minutes</h2>
          </div>
          <ol className="ac-steps">
            <li>
              <span className="ac-steps__n">1</span>
              <h3>Pick a class</h3>
              <p>Choose an upcoming class below that fits your child&apos;s age and schedule.</p>
            </li>
            <li>
              <span className="ac-steps__n">2</span>
              <h3>Book &amp; pay</h3>
              <p>Fill in the short form, send the fee by M-Pesa and paste the confirmation message.</p>
            </li>
            <li>
              <span className="ac-steps__n">3</span>
              <h3>Get confirmed</h3>
              <p>We confirm by email and add you to the class WhatsApp group for schedules and reminders.</p>
            </li>
            <li>
              <span className="ac-steps__n">4</span>
              <h3>Start building</h3>
              <p>Classes are hands-on from day one. Not sure yet? <Link href={academyHref("/call")}>Book a free call</Link>.</p>
            </li>
          </ol>

          <div className="ac-method">
            <p className="ac-method__title">How a Willary class runs</p>
            <div className="steps">
              <div className="step">
                <h3>Chess &amp; thinking</h3>
                <p>Sessions open with chess and structured problem-solving.</p>
              </div>
              <div className="step">
                <h3>Take it apart</h3>
                <p>Reverse-engineer a working device to uncover the fundamentals.</p>
              </div>
              <div className="step">
                <h3>Rebuild locally</h3>
                <p>Rebuild with parts students can source and afford.</p>
              </div>
              <div className="step">
                <h3>Ship a project</h3>
                <p>Each block ends with a working build they can demo and explain.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <VideoClips page="academy" eyebrow="Watch" title="Inside our classes" intro="See what a class looks like before you book. Tap a link for the full video." />

      {/* Upcoming classes — bookable cohorts */}
      <section className="section" id="classes">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Upcoming Classes</span>
            <h2>Book a place</h2>
            <p>Online and in-person classes. Pick one and request a place below.</p>
          </div>

          {upcoming.length === 0 ? (
            <div className="ac-empty">
              <p>No class dates are open right now.</p>
              <Link className="btn btn--primary" href={academyHref("/call")}>
                Book a call — we&apos;ll tell you when the next class opens
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid--3" style={{ marginBottom: 40 }}>
                {upcoming.map((c) => (
                  <article className="card cohort-card" key={c.id}>
                    <div className="cohort-tags">
                      <span className={`cohort-mode is-${c.mode.toLowerCase()}`}>{MODE_LABEL[c.mode]}</span>
                      {c.status === "FULL" && <span className="cohort-mode is-full">Full — waitlist</span>}
                      {c.status === "UPCOMING" && <span className="cohort-mode">Dates soon</span>}
                    </div>
                    {c.introVideoUrl && (
                      <div className="cohort-intro">
                        <ClipPlayer src={c.introVideoUrl} poster={c.introPosterUrl} title={`${c.title}: class intro`} shape="wide" />
                        {c.introFullUrl && (
                          <a className="cohort-intro__full" href={c.introFullUrl} target="_blank" rel="noopener noreferrer">
                            {fullVideoLabel(c.introFullUrl)} →
                          </a>
                        )}
                      </div>
                    )}
                    <h3>{c.title}</h3>
                    <p>{c.summary}</p>
                    <ul className="facts" style={{ margin: "14px 0 0", fontSize: "0.9rem" }}>
                      <li>{c.startText}</li>
                      <li>{c.scheduleText}</li>
                      {c.location && <li>{c.location}</li>}
                      {c.ageRange && <li>{c.ageRange}</li>}
                      {c.priceKes && <li>{c.priceKes}</li>}
                    </ul>
                    <a className="card-link" href="#book">
                      Book this class →
                    </a>
                  </article>
                ))}
              </div>

              <div style={{ maxWidth: 640, margin: "0 auto" }}>
                <CohortBookingForm cohorts={upcoming} sitePhone={settings.phone} />
                <DeptEmail topic="booking or payment" email={settings.emailClasses} style={{ textAlign: "center" }} />
              </div>
            </>
          )}
        </div>
      </section>

      {studentQuotes.length > 0 && (
        <section className="section section--alt">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Student Voices</span>
              <h2>What students say</h2>
            </div>
            <Testimonials items={studentQuotes} />
          </div>
        </section>
      )}

      {/* FAQ */}
      {faq.length > 0 && (
        <section className="section" id="faq">
          <div className="container" style={{ maxWidth: 780 }}>
            <div className="section-head">
              <span className="eyebrow">Questions Parents Ask</span>
              <h2>Good to know</h2>
            </div>
            <div className="support-faq ac-faq">
              {faq.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
          {faqJsonLd && (
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd) }} />
          )}
        </section>
      )}

      {/* Call band */}
      <section className="section">
        <div className="container">
          <div className="cta-band ac-callband">
            <span className="eyebrow" style={{ color: "#ffe2b8" }}>
              Still deciding?
            </span>
            <h2>Talk to us one-on-one</h2>
            <p>
              Book a free call on Zoom, phone or WhatsApp. Tell us about your child and
              we&apos;ll recommend the right class.
            </p>
            <p style={{ marginTop: 20, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link className="btn btn--light" href={academyHref("/call")}>
                Book a free call
              </Link>
              {settings.phone && (
                <a
                  className="btn btn--ghost"
                  style={{ color: "#fff", borderColor: "rgba(255,255,255,.55)" }}
                  href={waHref(settings.phone, "Hi Willary STEM! I'd like to ask about classes.")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Chat on WhatsApp
                </a>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Where we've delivered */}
      {schools.length > 0 && (
        <section className="section section--alt">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">For Schools</span>
              <h2>Schools &amp; academies we&apos;ve worked with</h2>
              <p>
                Term-time programs, holiday bootcamps and competition coaching.{" "}
                <Link href={academyHref("/call?for=school")}>Book a call</Link> or{" "}
                <Link href={mainHref("/contact")}>send us your timetable</Link>.
              </p>
            </div>
            <div className="grid grid--2">
              {schools.map((s) => (
                <article className="card" key={s.name}>
                  <h3>{s.name}</h3>
                  <p>{s.note}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
