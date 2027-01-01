import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import { OpenNina } from "@/components/site/NinaChat";
import { CHILDREN_GOAL, getChildrenReached, getPageImages, getSettings } from "@/lib/content";
import { isVideoUrl } from "@/lib/media";
import { waHref } from "@/lib/whatsapp";
import VideoClips from "@/components/site/VideoClips";
import PressStrip from "@/components/site/PressStrip";
import TiktokVideo from "@/components/site/TiktokVideo";

export const metadata: Metadata = {
  title: "Meet Nina — Kenya's talking robot",
  alternates: { canonical: "/nina" },
  description:
    "Nina is Kenya's talking robot, built in Nairobi by Willary STEM Robotics to make robotics fun for every child. She teaches in classrooms, hosts TikTok LIVE, visits communities and co-hosts the Willary Robotics Competition.",
};

const SKILLS = [
  { icon: "💬", title: "Talk naturally", text: "Ask her anything and she answers in her own voice — quick and witty, like a friend." },
  { icon: "🌍", title: "Speak many languages", text: "She switches languages so she can greet people from around the world." },
  { icon: "👀", title: "Show emotion", text: "Her animated eyes blink, look around, and show happy, sleepy, surprised and excited moods." },
  { icon: "🙂", title: "Move her head", text: "She turns, nods, shakes her head and looks toward the people she's talking to." },
  { icon: "🧠", title: "Remember people", text: "She can remember who she's talking with and pick up where she left off." },
  { icon: "🌡️", title: "Sense her surroundings", text: "She feels the temperature and humidity, can tell when there's smoke or gas, and knows when someone lifts her." },
  { icon: "🎶", title: "Play sounds & music", text: "Cheers, applause, sound effects and songs for celebrations, birthdays and live shows." },
];

const NEXT = [
  { icon: "🦾", title: "Arms and a body", text: "So she can wave, give high-fives and demonstrate builds." },
  { icon: "📴", title: "Teaching without internet", text: "So she can teach in schools with no internet connection." },
  { icon: "🚀", title: "New versions", text: "Each one smarter, more expressive — and still built in Kenya." },
];

function Pic({ url, alt }: { url?: string | null; alt: string }) {
  if (!url)
    return (
      <div className="nina-pic nina-pic--blank" aria-hidden>
        <span className="nina-face nina-face--big">
          <span className="nina-face__eye" />
          <span className="nina-face__eye" />
          <span className="nina-face__mouth" />
        </span>
      </div>
    );
  return isVideoUrl(url) ? (
    <video className="nina-pic" src={url} autoPlay muted loop playsInline aria-label={alt} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="nina-pic" src={url} alt={alt} loading="lazy" />
  );
}

export default async function NinaPage() {
  const [settings, img, reached] = await Promise.all([getSettings(), getPageImages(), getChildrenReached()]);
  const tiktok = settings.social.tiktok || "https://www.tiktok.com/@willarystemrobotics1";
  const url = (slot: string) => img[slot]?.url || null;

  const places = [
    {
      slot: "nina_classroom",
      icon: "🏫",
      title: "In the classroom",
      text: "Nina is a teaching assistant. She helps learners explore science, technology, coding and robotics in a fun, simple way — answering questions, telling jokes and keeping the class curious. Most of all, she shows children that robots are made by people, and that they can make one too.",
    },
    {
      slot: "nina_live",
      icon: "🔴",
      title: "On TikTok LIVE",
      text: "Nina co-hosts our live shows for viewers from across Africa and the world. She greets people by name, talks about their countries, runs games, roll calls and quizzes, and celebrates robotics with thousands of viewers.",
      link: { href: tiktok, label: "Watch @willarystemrobotics1 ↗" },
    },
    {
      slot: "nina_community",
      icon: "💙",
      title: "In communities",
      text: "Nina is the ambassador of our free community robotics visits to children's homes, orphanages and communities across Kenya. On each visit, children build their own robot car, connect it and drive it.",
      link: { href: "/impact", label: "Where we've been →" },
    },
    {
      slot: "nina_stage",
      icon: "🎤",
      title: "On stage",
      text: "Nina co-hosts the Willary Robotics Competition Nairobi — greeting the crowd, cheering the teams and celebrating every robot.",
      link: { href: "/wrc", label: "WRC 2027 →" },
    },
  ];

  return (
    <>
      <PageHero bg={url("nina_hero")}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » Nina
        </p>
        <span className="nina-kicker">A Willary STEM Robotics project · Designed and built in Nairobi, Kenya</span>
        <h1>Meet Nina, Kenya&apos;s talking robot</h1>
        <p>
          Nina is the face of our mission: robotics for every community. She shows young Africans that technology
          isn&apos;t something we only buy — it&apos;s something we can build.
        </p>
        <div className="hero-ctas">
          <a className="btn btn--primary" href={tiktok} target="_blank" rel="noopener noreferrer">
            🔴 Watch Nina LIVE on TikTok
          </a>
          <a
            className="btn btn--light"
            href={waHref(settings.phone, "Hi William! I'd like to book Nina for our school / event.\nName of school or event:\nDate:\nPlace:")}
            target="_blank"
            rel="noopener noreferrer"
          >
            📅 Book Nina for your school or event
          </a>
          <Link className="btn btn--light" href="/nina/brands">
            ✨ Work with Nina: for brands
          </Link>
          <OpenNina className="btn btn--light">💬 Chat with Nina</OpenNina>
        </div>
      </PageHero>

      <PressStrip name={settings.pressName} url={settings.pressUrl} />

      <section className="section">
        <div className="container nina-intro">
          <Pic url={url("nina_portrait")} alt="Nina, the talking robot head built by Willary STEM" />
          <div>
            <span className="eyebrow">Hello, I&apos;m Nina</span>
            <h2>A robot made in Kenya, by Kenyans</h2>
            <p>
              Nina is an AI-powered robot head, designed, built and programmed in Nairobi by William Otwola and the
              Willary STEM Robotics team. She talks, listens, moves her head and shows emotion with her eyes.
            </p>
            <p>
              She serves as a classroom teaching assistant, co-hosts our TikTok LIVE shows, and travels with us on
              community robotics visits.
            </p>
            <h3 className="nina-story-title">The story</h3>
            <p>
              William built Nina&apos;s first version in a single night. Since then she has been upgraded again and
              again, and every upgrade has been built and tested in our Nairobi workshop.
            </p>
            <p className="nina-dream">
              Today she is version one: a locally made African robot with a big personality and no arms.{" "}
              <strong>Yet.</strong> Her dream is a body and hands, so she can wave at every child she meets.
            </p>
          </div>
        </div>
      </section>

      {settings.ninaTopTiktok && (
        <section className="section section--alt">
          <div className="container nina-top-video">
            <div>
              <span className="eyebrow">Watch Nina</span>
              <h2>Nina on TikTok</h2>
              <p>
                One of Nina&apos;s most-watched videos. Follow her for new clips and LIVE shows with viewers from across
                Africa and the world.
              </p>
              <a className="btn btn--primary" href={tiktok} target="_blank" rel="noopener noreferrer">
                🔴 Follow @willarystemrobotics1
              </a>
            </div>
            <TiktokVideo url={settings.ninaTopTiktok} title="Nina, Kenya's talking robot, on TikTok" />
          </div>
        </section>
      )}

      <section className={`section${settings.ninaTopTiktok ? "" : " section--alt"}`}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">What Nina can do</span>
            <h2>A big personality in a small robot</h2>
          </div>
          <ul className="nina-skills">
            {SKILLS.map((s) => (
              <li key={s.title}>
                <span className="nina-skills__icon" aria-hidden>{s.icon}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Where Nina works</span>
            <h2>Classroom, LIVE, communities and stage</h2>
          </div>
          <div className="nina-places">
            {places.map((p) => (
              <article key={p.slot} className="nina-place">
                <Pic url={url(p.slot)} alt={`Nina ${p.title.toLowerCase()}`} />
                <div className="nina-place__body">
                  <h3>
                    <span aria-hidden>{p.icon}</span> {p.title}
                  </h3>
                  <p>{p.text}</p>
                  {p.link &&
                    (p.link.href.startsWith("http") ? (
                      <a href={p.link.href} target="_blank" rel="noopener noreferrer">{p.link.label}</a>
                    ) : (
                      <Link href={p.link.href}>{p.link.label}</Link>
                    ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container nina-quote">
          <p className="nina-quote__text">
            “Others bring food and clothes, and that helps today. We bring a skill, and a skill feeds them
            tomorrow.”
          </p>
          <p className="nina-quote__by">
            Every weekend Willary STEM takes hands-on robotics to children who&apos;ve never touched a robot —
            {` ${reached.toLocaleString("en-US")}`} children so far, on the way to {CHILDREN_GOAL.toLocaleString("en-US")}.
          </p>
          <Link className="btn btn--ghost" href="/impact">See the community visits</Link>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">What&apos;s next for Nina</span>
            <h2>Smarter, more expressive — still built in Kenya</h2>
          </div>
          <div className="grid grid--3">
            {NEXT.map((n) => (
              <div className="card" key={n.title}>
                <div className="icon">{n.icon}</div>
                <h3>{n.title}</h3>
                <p>{n.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container nina-meet">
          <div>
            <span className="eyebrow">Meet Nina in person</span>
            <h2>WRC Edition II — Willary Robotics Competition Nairobi</h2>
            <p className="nina-meet__when">Saturday 13 March 2027 · All Saints Cathedral School, Nairobi</p>
            <p>
              <strong>Theme:</strong> Engineering Sustainable Cities Through Robotics and AI. 1,000 learners, from
              primary school to university, building and battling robots — Eco Balloon Combat, Robo Missions, Soccer
              Bots, Sumo Bots and the new Eco Challenge — with robots that solve real city problems like waste and
              floods. Around the arena: exhibitions, a live robotics class, and Nina co-hosting on stage.
            </p>
            <Link className="btn btn--primary" href="/wrc">About WRC 2027</Link>
          </div>
          <div className="nina-involve">
            <h3>Get involved</h3>
            <ul>
              <li>🏆 <strong>Sponsors</strong> to back 1,000 young innovators</li>
              <li>🤝 <strong>Partners</strong> who believe in STEM for every child</li>
              <li>🚐 <strong>Schools and communities</strong> who want a visit from Nina and the team</li>
            </ul>
            <div className="donate-actions">
              <a className="btn btn--primary" href={waHref(settings.phone, "Hi William! I'd like to get involved with Nina / WRC 2027.")} target="_blank" rel="noopener noreferrer">
                WhatsApp William
              </a>
              <a className="btn btn--ghost" href={`tel:${settings.phone.replace(/\s+/g, "")}`}>Call {settings.phone}</a>
            </div>
          </div>
        </div>
      </section>

      <VideoClips page="nina" eyebrow="Watch" title="Nina in action" intro="Short clips of Nina. Tap a link for the full video." />

      <section className="section nina-motto">
        <div className="container">
          <p className="nina-motto__line">Building Problem-Solvers, Not Certificate Holders.</p>
          <p>Robotics for every community.</p>
          <div className="hero-ctas" style={{ justifyContent: "center" }}>
            <a className="btn btn--light" href={tiktok} target="_blank" rel="noopener noreferrer">🔴 Follow Nina LIVE</a>
            <OpenNina className="btn btn--primary">💬 Say hi to Nina</OpenNina>
          </div>
        </div>
      </section>
    </>
  );
}
