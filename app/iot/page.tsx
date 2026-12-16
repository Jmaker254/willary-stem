import type { Metadata } from "next";
import Link from "next/link";
import Media from "@/components/site/Media";
import DeptEmail from "@/components/site/DeptEmail";
import { getProjects, getPageImages, getSettings } from "@/lib/content";
import type { Project } from "@/lib/types";
import { iotAbsolute, iotHref } from "@/lib/sites";
import { DEFAULT_OG_IMAGE } from "@/lib/site";
import VideoClips from "@/components/site/VideoClips";

const DESCRIPTION =
  "Willary STEM designs and builds IoT monitoring systems, custom PCBs, firmware and robots in Nairobi — from prototype to devices running on farms, in schools and in buildings across Kenya.";

export const metadata: Metadata = {
  title: { absolute: "Willary STEM Lab & IoT — IoT Systems, Custom PCBs & Robots in Kenya" },
  description: DESCRIPTION,
  alternates: { canonical: iotAbsolute("/") },
  openGraph: {
    title: "Willary STEM Lab & IoT",
    description: DESCRIPTION,
    url: iotAbsolute("/"),
    images: [DEFAULT_OG_IMAGE],
  },
};

const BUILD = [
  {
    icon: "📡",
    title: "IoT monitoring systems",
    body: "Sensors in the field, data in the cloud, a dashboard you can open anywhere — with alerts when something needs attention.",
    chips: ["Wi-Fi / GSM", "Dashboards", "Alerts"],
    kind: "IoT monitoring system (sensors + dashboard)",
  },
  {
    icon: "⚙️",
    title: "Automation & control",
    body: "Switch pumps, valves, locks and lights from your phone or on a schedule, with relays and MOSFET boards we design ourselves.",
    chips: ["Relays", "Remote control", "Scheduling"],
    kind: "Automation / remote control",
  },
  {
    icon: "🔌",
    title: "Custom PCBs & electronics",
    body: "From schematic to finished board: power, I/O and microcontroller boards designed for your product or classroom.",
    chips: ["PCB design", "Prototyping", "Small batches"],
    kind: "Custom PCB / electronics",
  },
  {
    icon: "🤖",
    title: "Robots & prototypes",
    body: "Working prototypes and robots — ESP32 and Arduino based, with firmware, wireless control and sensors built in.",
    chips: ["ESP32", "Firmware", "Prototypes"],
    kind: "Robot or prototype",
  },
];

const SECTIONS: { key: Project["category"]; eyebrow: string; heading: string }[] = [
  { key: "IOT", eyebrow: "IoT Deployments", heading: "Systems running in the field" },
  { key: "ROBOT", eyebrow: "Robot Builds", heading: "Robots designed and built in-house" },
  { key: "PCB", eyebrow: "Custom PCB & Hardware", heading: "Board design and fabrication" },
];

export default async function IotHome() {
  const [projects, pageImages, settings] = await Promise.all([getProjects(), getPageImages(), getSettings()]);
  const heroBg = pageImages["lab_hero"]?.url || null;
  const iotCount = projects.filter((p) => p.category === "IOT").length;

  return (
    <>
      {/* Hero */}
      <section
        className={`iot-hero${heroBg ? " has-photo" : ""}`}
        style={heroBg ? { backgroundImage: `url(${heroBg})` } : undefined}
      >
        <div className="iot-hero__grid-bg" aria-hidden />
        <div className="container iot-hero__inner">
          <div>
            <span className="eyebrow">Willary STEM Lab &amp; IoT · {settings.location}</span>
            <h1>
              Hardware that <span className="iot-hero__accent">works in the field.</span>
            </h1>
            <p className="lead">
              We design and build IoT monitoring systems, custom circuit boards and robots — from the
              first prototype to devices running on farms, in schools and in buildings across Kenya.
            </p>
            <div className="hero-cta">
              <Link className="btn btn--primary btn--lg" href={iotHref("/quote")}>
                Request a quote
              </Link>
              <Link className="btn btn--ghost btn--lg iot-ghost" href="#work">
                See our work
              </Link>
            </div>
          </div>

          {/* Illustration of the kind of dashboard we build — not live data. */}
          <div className="iot-panel" aria-label="Example of a monitoring dashboard">
            <div className="iot-panel__head">
              <span className="iot-dot" /> Example dashboard
              <span className="iot-panel__tag">Illustration</span>
            </div>
            <div className="iot-panel__tiles">
              <div className="iot-tile">
                <span>Soil moisture</span>
                <strong>
                  42<small>%</small>
                </strong>
                <i className="iot-bar" style={{ ["--v" as string]: "42%" }} />
              </div>
              <div className="iot-tile">
                <span>Tank level</span>
                <strong>
                  78<small>%</small>
                </strong>
                <i className="iot-bar" style={{ ["--v" as string]: "78%" }} />
              </div>
              <div className="iot-tile">
                <span>Temperature</span>
                <strong>
                  27<small>°C</small>
                </strong>
                <i className="iot-bar" style={{ ["--v" as string]: "55%" }} />
              </div>
              <div className="iot-tile is-alert">
                <span>Pump</span>
                <strong>ON</strong>
                <i className="iot-pulse" />
              </div>
            </div>
            <svg className="iot-spark" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id="iotg" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#2A7BEF" stopOpacity=".45" />
                  <stop offset="1" stopColor="#2A7BEF" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 50 C30 40 50 55 80 42 S130 20 160 30 S210 52 240 34 S280 18 300 22 L300 70 L0 70Z" fill="url(#iotg)" />
              <path className="iot-spark__line" d="M0 50 C30 40 50 55 80 42 S130 20 160 30 S210 52 240 34 S280 18 300 22" fill="none" stroke="#5ea0ff" strokeWidth="2.5" />
            </svg>
            <p className="iot-panel__foot">Readings every few minutes · history · alerts by SMS / email</p>
          </div>
        </div>
      </section>

      {/* What we build */}
      <section className="section" id="build">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">What We Build</span>
            <h2>From idea to installed device</h2>
            <p>One team for the electronics, the firmware, the cloud and the dashboard.</p>
          </div>
          <div className="grid grid--4">
            {BUILD.map((b) => (
              <article className="card iot-build" key={b.title}>
                <div className="icon">{b.icon}</div>
                <h3>{b.title}</h3>
                <p>{b.body}</p>
                <ul className="chips">
                  {b.chips.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <Link className="card-link" href={iotHref(`/quote?kind=${encodeURIComponent(b.kind)}`)}>
                  Ask about this →
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Work */}
      <div id="work" className="iot-work-anchor" />
      {SECTIONS.map((sec, i) => {
        const items = projects.filter((p) => p.category === sec.key);
        if (items.length === 0) return null;
        return (
          <section key={sec.key} className={`section${i % 2 === 0 ? " section--alt" : ""}`}>
            <div className="container">
              <div className="section-head">
                <span className="eyebrow">{sec.eyebrow}</span>
                <h2>{sec.heading}</h2>
                {sec.key === "IOT" && iotCount > 0 && (
                  <p>Real deployments for farms, schools and organisations — not demos.</p>
                )}
              </div>
              {sec.key === "IOT" ? (
                <div className="grid grid--3">
                  {items.map((p) => (
                    <article className="card iot-proj" key={p.slug} id={p.slug}>
                      {p.imageUrl && <Media src={p.imageUrl} label={p.title} variant="wide" />}
                      <h3>{p.title}</h3>
                      <p>{p.summary}</p>
                      {p.tech.length > 0 && (
                        <ul className="chips">
                          {p.tech.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                items.map((p) => (
                  <div className="project" key={p.slug} id={p.slug}>
                    <Media src={p.imageUrl} label={p.title} />
                    <div>
                      <h3>{p.title}</h3>
                      <p>{p.summary}</p>
                      {p.tech.length > 0 && (
                        <ul className="chips">
                          {p.tech.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        );
      })}

      {/* Process */}
      <section className="section" id="process">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How We Work</span>
            <h2>Four steps, one team</h2>
          </div>
          <ol className="ac-steps">
            <li>
              <span className="ac-steps__n">1</span>
              <h3>Understand</h3>
              <p>We talk through what you need to measure or control, where, and your budget.</p>
            </li>
            <li>
              <span className="ac-steps__n">2</span>
              <h3>Prototype</h3>
              <p>A working prototype you can see and test before committing to a full build.</p>
            </li>
            <li>
              <span className="ac-steps__n">3</span>
              <h3>Build &amp; test</h3>
              <p>Boards, enclosures, firmware and dashboard — tested on the bench and on site.</p>
            </li>
            <li>
              <span className="ac-steps__n">4</span>
              <h3>Install &amp; support</h3>
              <p>We install, train your team, and stay on hand for maintenance and upgrades.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* Client dashboard teaser */}
      <section className="section section--alt" id="portal">
        <div className="container">
          <div className="iot-portal">
            <div>
              <span className="eyebrow">For our clients</span>
              <h2>Your own client dashboard</h2>
              <p>
                Every system we install comes with a private dashboard: live readings, history
                charts, and an email the moment something goes outside its limits or a device goes
                offline — on any phone or computer.
              </p>
              <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link className="btn btn--primary" href={iotHref("/dashboard")}>
                  Client login
                </Link>
                <Link className="btn btn--ghost" href={iotHref("/quote")}>
                  Ask about monitoring for your site
                </Link>
              </p>
            </div>
            <div className="iot-portal__login" aria-hidden>
              <p className="iot-portal__title">Client login</p>
              <span className="iot-portal__field">Email</span>
              <span className="iot-portal__field">Password</span>
              <span className="iot-portal__btn">Log in</span>
            </div>
          </div>
        </div>
      </section>

      <VideoClips page="iot" eyebrow="Watch" title="Builds in action" intro="Short clips of projects we've built. Tap a link for the full video." />

      {/* CTA */}
      <section className="section">
        <div className="container">
          <div className="cta-band">
            <span className="eyebrow" style={{ color: "#bcd6ff" }}>
              Build with us
            </span>
            <h2>Have something that needs building?</h2>
            <p>
              Tell us what it should do. We&apos;ll come back with questions, an approach and a
              quote — usually within two working days.
            </p>
            <p style={{ marginTop: 20 }}>
              <Link className="btn btn--light" href={iotHref("/quote")}>
                Request a quote
              </Link>
            </p>
          </div>
          <DeptEmail topic="a custom build" email={settings.emailProjects} style={{ textAlign: "center", marginTop: 18 }} />
        </div>
      </section>
    </>
  );
}
