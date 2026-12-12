import type { Metadata } from "next";
import Link from "next/link";
import SlotImage from "@/components/site/SlotImage";
import PartnerWall from "@/components/site/PartnerWall";
import HeroBgSlides from "@/components/site/HeroBgSlides";
import MissionBand from "@/components/site/MissionBand";
import { academyHref, iotHref, shopHref } from "@/lib/sites";
import { DEFAULT_OG_IMAGE } from "@/lib/site";
import {
  getSettings,
  getSiteStats,
  getFeaturedProjects,
  getSchools,
  getPartners,
  getPageImages,
  getCommunityVisits,
  CHILDREN_GOAL,
} from "@/lib/content";

export const metadata: Metadata = {
  title: "Willary STEM — Robotics, Coding & Clean-Tech in Nairobi",
  description:
    "Willary STEM teaches coding & robotics to children, teens and adults, builds real robots and IoT hardware, takes robots into Nairobi communities, and hosts the World Robotics Competition (WRC 2027).",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Willary STEM — Robotics, Coding & Clean-Tech in Nairobi",
    description:
      "Coding & robotics classes, robot & IoT builds, community robot visits, and WRC 2027.",
    url: "/",
    images: [DEFAULT_OG_IMAGE],
  },
};

const CAT_ICON: Record<string, string> = { ROBOT: "🤖", PCB: "🔌", IOT: "📡" };

export default async function HomePage() {
  const [settings, stats, featured, schools, partners, pageImages, visits] =
    await Promise.all([
      getSettings(),
      getSiteStats("home"),
      getFeaturedProjects(),
      getSchools(),
      getPartners(),
      getPageImages(),
      getCommunityVisits(),
    ]);

  const visited = visits.filter((v) => v.childrenCount);
  const childrenReached = visited.reduce((n, v) => n + (v.childrenCount ?? 0), 0);
  const latestVisits = visited.slice(0, 2).map((v) => ({
    place: v.place,
    childrenCount: v.childrenCount ?? 0,
    photo: v.photos.find((u) => !/\.(mp4|webm|mov)$/i.test(u)) ?? null,
  }));

  // Oldest visit first, for the journey bar.
  const journey = [...visited].reverse().map((v) => ({
    place: v.place,
    dateText: v.dateText,
    childrenCount: v.childrenCount ?? 0,
  }));
  const homeSlides = ["home_hero", "home_hero_2", "home_hero_3", "home_hero_4"]
    .map((slot) => pageImages[slot]?.url)
    .filter((url): url is string => Boolean(url));

  return (
    <>
      {/* Hero */}
      <section className={`hero${homeSlides.length > 0 ? " has-slides" : ""}`}>
        {homeSlides.length > 0 && <HeroBgSlides images={homeSlides} />}
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">
              STEM Education &amp; Robotics · {settings.location}
            </span>
            <h1>{settings.tagline}</h1>
            <p className="lead">
              Willary STEM runs school workshops, builds real robots and
              hardware, and takes robotics into communities across Kenya —
              teaching fundamentals through reverse-engineering, locally
              available materials, and chess for critical thinking.
            </p>
            <div className="hero-cta">
              <Link className="btn btn--primary" href={academyHref("/")}>
                Find a class
              </Link>
              <Link className="btn btn--ghost" href={iotHref("/")}>
                See our work
              </Link>
            </div>
            <div className="hero-stats">
              {stats.slice(0, 3).map((s) => (
                <div key={s.key}>
                  <div className="num">{s.num}</div>
                  <div className="lbl">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          {homeSlides.length === 0 && (
            <SlotImage
              images={pageImages}
              slot="home_hero"
              label="Students building robots with local materials"
              variant="tall"
              priority
            />
          )}
        </div>
      </section>

      {/* Doors — send each visitor straight to what they came for */}
      <section className="doors-wrap" aria-label="Where would you like to go?">
        <div className="container">
          <div className="doors">
            <Link className="door door--academy" href={academyHref("/")}>
              <span className="door__icon" aria-hidden>🎓</span>
              <span className="door__kicker">Academy</span>
              <strong>My child wants to learn</strong>
              <span className="door__sub">Coding &amp; robotics classes · book a free call</span>
              <span className="door__go" aria-hidden>→</span>
            </Link>
            <Link className="door" href={iotHref("/")}>
              <span className="door__icon" aria-hidden>🔬</span>
              <span className="door__kicker">Lab &amp; IoT</span>
              <strong>I need a build</strong>
              <span className="door__sub">Robots, custom PCBs, IoT systems</span>
              <span className="door__go" aria-hidden>→</span>
            </Link>
            <Link className="door" href={shopHref("/")}>
              <span className="door__icon" aria-hidden>🛍️</span>
              <span className="door__kicker">Shop</span>
              <strong>I want kits &amp; parts</strong>
              <span className="door__sub">Robot kits, boards, components</span>
              <span className="door__go" aria-hidden>→</span>
            </Link>
            <Link className="door" href="/wrc">
              <span className="door__icon" aria-hidden>🏆</span>
              <span className="door__kicker">Events</span>
              <strong>WRC 2027</strong>
              <span className="door__sub">World Robotics Competition · 13 March</span>
              <span className="door__go" aria-hidden>→</span>
            </Link>
            <Link className="door" href="/support">
              <span className="door__icon" aria-hidden>💙</span>
              <span className="door__kicker">Support</span>
              <strong>I want to help</strong>
              <span className="door__sub">Donate, sponsor or partner</span>
              <span className="door__go" aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Mission 1,000 — children reached by community visits */}
      <MissionBand
        total={childrenReached}
        goal={CHILDREN_GOAL}
        latest={latestVisits}
        journey={journey}
        variant="compact"
      />

      {/* Quick stats */}
      <section className="section section--alt">
        <div className="container">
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

      {/* WRC 2027 banner */}
      <section className="section">
        <div className="container">
          <div className="cta-band">
            <span className="eyebrow" style={{ color: "#ffe2b8" }}>
              Headline event · Edition II
            </span>
            <h2>WRC 2027 — Engineering Sustainable Cities Through Robotics and AI</h2>
            <p>
              Saturday 13 March 2027, Nairobi. Learners from primary school to university build
              robots that take on real city problems, like waste and floods.
            </p>
            <p style={{ marginTop: 18 }}>
              <Link className="btn btn--light" href="/wrc">
                Explore WRC 2027
              </Link>{" "}
              <Link
                className="btn btn--ghost"
                href={academyHref("/call?for=school")}
                style={{ marginLeft: 10, color: "#fff", borderColor: "rgba(255,255,255,.5)" }}
              >
                Prepare a team
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Philosophy */}
      <section className="section">
        <div className="container highlight">
          <div>
            <span className="eyebrow">Our Approach</span>
            <h2>Understanding before certificates</h2>
            <p>
              We teach the way builders actually learn — by taking things apart,
              rebuilding them with what&apos;s on hand, and thinking clearly
              before touching a keyboard.
            </p>
            <ul className="facts">
              <li>
                <span>
                  <strong>Locally available materials</strong> — projects use
                  parts a Kenyan student can actually source and afford.
                </span>
              </li>
              <li>
                <span>
                  <strong>Reverse-engineering</strong> — pull a system apart to
                  teach the fundamentals behind it.
                </span>
              </li>
              <li>
                <span>
                  <strong>Chess first</strong> — critical thinking and planning
                  before the technical content begins.
                </span>
              </li>
            </ul>
            <Link className="btn btn--primary" href="/about">
              Read our story
            </Link>
          </div>
          <SlotImage
            images={pageImages}
            slot="home_philosophy"
            label="Reverse-engineering session"
          />
        </div>
      </section>

      {/* Selected work */}
      <section className="section section--alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Selected Work</span>
            <h2>A sample of what we&apos;ve built</h2>
            <p>
              From AI-controlled robots to deployed farm irrigation — see the
              full catalogue in the lab.
            </p>
          </div>
          <div className="grid grid--4">
            {featured.map((p) => (
              <article className="card" key={p.slug}>
                <div className="icon">{CAT_ICON[p.category]}</div>
                <h3>{p.title}</h3>
                <p>{p.summary.split(". ")[0]}.</p>
                <Link className="card-link" href={iotHref(`/#${p.slug}`)}>
                  Details →
                </Link>
              </article>
            ))}
          </div>
          <p style={{ textAlign: "center", marginTop: 32 }}>
            <Link className="btn btn--ghost" href={iotHref("/")}>
              See all projects
            </Link>
          </p>
        </div>
      </section>

      {/* Schools */}
      <section className="section">
        <div className="container section-head">
          <span className="eyebrow">Trusted By</span>
          <h2>Schools &amp; academies we&apos;ve worked with</h2>
          <ul className="chips" style={{ justifyContent: "center" }}>
            {schools.map((s) => (
              <li key={s.name}>{s.name}</li>
            ))}
          </ul>
          {partners.length > 0 && (
            <>
              <p className="eyebrow" style={{ marginTop: 36 }}>
                Partners &amp; collaborators
              </p>
              <PartnerWall partners={partners} bare />
            </>
          )}
        </div>
      </section>

      {/* Partner CTA */}
      <section className="section section--tint">
        <div className="container newsletter">
          <span className="eyebrow">Work With Us</span>
          <h2>Bring Willary STEM to your school, or sponsor the work</h2>
          <p>
            School programs, hardware and IoT builds, community visits, and
            Willary BuildFest 2026 partnerships.
          </p>
          <p style={{ marginTop: 20 }}>
            <Link className="btn btn--primary" href="/partner">
              Partner With Us
            </Link>{" "}
            <Link
              className="btn btn--ghost"
              href="/contact"
              style={{ marginLeft: 10 }}
            >
              Contact
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
