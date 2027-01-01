import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import TiktokVideo from "@/components/site/TiktokVideo";
import { getChildrenReached, getPageImages, getSettings, getSiteStats } from "@/lib/content";
import { waHref } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Work with Nina — media kit for brands",
  alternates: { canonical: "/nina/brands" },
  description:
    "Nina is Kenya's talking robot, with a large TikTok following and LIVE shows watched across Africa. Brand partnerships: LIVE segments, product features, event appearances and WRC 2027.",
};

const WAYS = [
  {
    icon: "🔴",
    title: "A segment on TikTok LIVE",
    text: "Nina introduces your brand to the audience of her LIVE shows, with a quiz, giveaway or shout-out built around it.",
  },
  {
    icon: "🎬",
    title: "A short video with Nina",
    text: "A clip where Nina presents, reviews or plays with your product, posted on our TikTok.",
  },
  {
    icon: "🎤",
    title: "Nina at your event",
    text: "Nina greets guests, talks with the crowd and co-hosts at your launch, activation or school tour.",
  },
  {
    icon: "🏆",
    title: "WRC 2027 with Nina on stage",
    text: "Sponsor the Willary Robotics Competition on 13 March 2027, where Nina co-hosts in front of 1,000 learners and their families.",
    link: { href: "/partner#sponsor", label: "See the sponsor packages →" },
  },
  {
    icon: "💙",
    title: "Community visits",
    text: "Back the free robotics visits Nina makes to children's homes and communities, and share the story with your customers.",
    link: { href: "/impact", label: "Where we've been →" },
  },
  {
    icon: "🤝",
    title: "Something of your own",
    text: "A campaign, a series or a long-term ambassador role. Tell us what you have in mind.",
  },
];

export default async function NinaBrandsPage() {
  const [settings, img, stats, reached] = await Promise.all([
    getSettings(),
    getPageImages(),
    getSiteStats("home"),
    getChildrenReached(),
  ]);
  const tiktok = settings.social.tiktok || "https://www.tiktok.com/@willarystemrobotics1";
  const followers = stats.find((s) => s.key.startsWith("tiktok"))?.num;
  const wa = waHref(
    settings.phone,
    "Hi William! I'd like to work with Nina for our brand.\nBrand:\nWhat we have in mind:\nTiming:",
  );
  const mail = `mailto:${settings.emailPartners}?subject=${encodeURIComponent("Working with Nina — brand partnership")}`;

  const numbers = [
    followers && { num: followers, label: "TikTok followers" },
    { num: "LIVE", label: "Regular shows, viewers across Africa and the world" },
    reached > 0 && { num: reached.toLocaleString("en-US"), label: "Children met on community visits" },
    { num: "1,000", label: "Learners at WRC 2027, with Nina on stage" },
  ].filter(Boolean) as { num: string; label: string }[];

  return (
    <>
      <PageHero bg={img["nina_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » <Link href="/nina">Nina</Link> » For brands
        </p>
        <span className="nina-kicker">Media kit</span>
        <h1>Work with Nina</h1>
        <p>
          Nina is Kenya&apos;s talking robot: a locally built robot with a big personality and a big audience. Bring
          your brand to the people who watch her, in a way that&apos;s fun and good for children.
        </p>
        <div className="hero-ctas">
          <a className="btn btn--primary" href={wa} target="_blank" rel="noopener noreferrer">
            💬 WhatsApp us about a partnership
          </a>
          <a className="btn btn--light" href={mail}>
            ✉️ {settings.emailPartners}
          </a>
          {settings.mediaKitPdf && (
            <a className="btn btn--light" href={settings.mediaKitPdf} target="_blank" rel="noopener noreferrer">
              ⬇ Download the media kit (PDF)
            </a>
          )}
        </div>
      </PageHero>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Audience</span>
            <h2>Who watches Nina</h2>
            <p>
              Families, students, teachers and tech fans from Kenya and across Africa, on TikTok, in classrooms and at
              our events.
            </p>
          </div>
          <div className={`statrow${numbers.length === 3 ? " statrow--3" : ""}`}>
            {numbers.map((n) => (
              <div key={n.label}>
                <div className="num">{n.num}</div>
                <div className="lbl">{n.label}</div>
              </div>
            ))}
          </div>
          {settings.pressName && (
            <p className="brands-press">
              As seen on <strong>{settings.pressName}</strong>
              {settings.pressUrl && (
                <>
                  {" · "}
                  <a href={settings.pressUrl} target="_blank" rel="noopener noreferrer">
                    Read the story ↗
                  </a>
                </>
              )}
            </p>
          )}
        </div>
      </section>

      {settings.ninaTopTiktok && (
        <section className="section section--alt">
          <div className="container nina-top-video">
            <div>
              <span className="eyebrow">See her in action</span>
              <h2>One of Nina&apos;s most-watched videos</h2>
              <p>This is what your audience gets: a robot that talks back, jokes, and keeps people watching.</p>
              <a className="btn btn--ghost" href={tiktok} target="_blank" rel="noopener noreferrer">
                More on TikTok ↗
              </a>
            </div>
            <TiktokVideo url={settings.ninaTopTiktok} title="Nina on TikTok" />
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Ways to work together</span>
            <h2>Pick a format, or ask for your own</h2>
          </div>
          <div className="grid grid--3">
            {WAYS.map((w) => (
              <article className="card" key={w.title}>
                <div className="icon">{w.icon}</div>
                <h3>{w.title}</h3>
                <p>{w.text}</p>
                {w.link && (
                  <Link className="card-link" href={w.link.href}>
                    {w.link.label}
                  </Link>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2>From first message to going live</h2>
          </div>
          <ol className="steps steps--3">
            <li className="step">
              <h3>Tell us about your brand</h3>
              <p>What you&apos;d like people to know, who you want to reach, and when.</p>
            </li>
            <li className="step">
              <h3>We suggest a format</h3>
              <p>We reply with ideas that fit Nina and your goal, plus rates.</p>
            </li>
            <li className="step">
              <h3>Create it together</h3>
              <p>You see the plan or script first. Then Nina does what she does best.</p>
            </li>
          </ol>
          <p className="brands-note">
            Nina&apos;s audience includes children, so we only take on partnerships that are right for them.
          </p>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container newsletter">
          <span className="eyebrow">Let&apos;s talk</span>
          <h2>Bring your brand to Nina&apos;s audience</h2>
          <p>
            WhatsApp or call {settings.phone}, or email{" "}
            <a href={mail}>{settings.emailPartners}</a>.
          </p>
          <div className="hero-ctas" style={{ justifyContent: "center" }}>
            <a className="btn btn--primary" href={wa} target="_blank" rel="noopener noreferrer">
              WhatsApp William
            </a>
            <Link className="btn btn--ghost" href="/nina">
              Meet Nina
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
