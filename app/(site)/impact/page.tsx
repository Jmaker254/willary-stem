import type { Metadata } from "next";
import Link from "next/link";
import DeptEmail from "@/components/site/DeptEmail";
import PhotoWall from "@/components/site/PhotoWall";
import PageHero from "@/components/site/PageHero";
import MissionBand from "@/components/site/MissionBand";
import {
  CHILDREN_GOAL,
  getCommunityVisits,
  getSettings,
  getPageImages,
} from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const visits = await getCommunityVisits();
  const total = visits.reduce((n, v) => n + (v.childrenCount ?? 0), 0);
  return {
    title: "Community Impact",
    alternates: { canonical: "/impact" },
    description: `Willary STEM takes robots into children's homes and community centres across Kenya. ${total.toLocaleString("en-US")} children reached so far, on the way to ${CHILDREN_GOAL.toLocaleString("en-US")}+.`,
  };
}

export default async function ImpactPage() {
  const [visits, settings, pageImages] = await Promise.all([
    getCommunityVisits(),
    getSettings(),
    getPageImages(),
  ]);
  const albumUrl =
    visits.find((v) => v.albumUrl)?.albumUrl || settings.photosAlbumUrl;
  const media = visits.flatMap((v) => v.photos);
  const heroBg = pageImages["impact_hero"]?.url || null;
  const reached = visits.filter((v) => v.childrenCount);
  const total = reached.reduce((n, v) => n + (v.childrenCount ?? 0), 0);
  const latest = reached.slice(0, 2).map((v) => ({
    place: v.place,
    childrenCount: v.childrenCount ?? 0,
    photo: v.photos.find((u) => !/\.(mp4|webm|mov)$/i.test(u)) ?? null,
  }));
  // Oldest visit first, for the journey bar.
  const journey = [...reached].reverse().map((v) => ({
    place: v.place,
    dateText: v.dateText,
    childrenCount: v.childrenCount ?? 0,
  }));
  const fmt = (n: number) => n.toLocaleString("en-US");

  return (
    <>
      <PageHero bg={heroBg}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » Community Impact
        </p>
        <h1>Community Impact</h1>
        <p>
          Robots don&apos;t only belong in well-resourced schools. We take them
          to children&apos;s homes, community centres and estates where children
          have never had
          hands-on access.
        </p>
      </PageHero>

      <MissionBand
        total={total}
        goal={CHILDREN_GOAL}
        latest={latest}
        journey={journey}
      />

      <section className="section">
        <div className="container" style={{ maxWidth: 820 }}>
          <div>
            <span className="eyebrow">Robot Visits</span>
            <h2>Hands-on robotics, brought to the neighbourhood</h2>
            <p>
              Each visit brings working robots, hands-on stations, and a demo
              children can touch, drive, and ask questions about. The aim is
              simple: spark the moment a child realises they could build this
              too.
            </p>
            <p>
              So far we&apos;ve reached <strong>{fmt(total)} children</strong>{" "}
              across {reached.length} visit{reached.length === 1 ? "" : "s"}.
              We&apos;re building toward{" "}
              <strong>{fmt(CHILDREN_GOAL)}+ children</strong> reached through
              community visits.
            </p>
            <Link className="btn btn--primary" href="/partner">
              Sponsor a visit
            </Link>
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">From the Visits</span>
            <h2>Photos &amp; videos</h2>
            <p>A few moments from the community robot visits.</p>
          </div>
          <PhotoWall
            media={media}
            albumUrl={albumUrl}
            limit={6}
            label="Community visit"
            moreLabel="See the full album"
          />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Visit Log</span>
            <h2>Where we&apos;ve been</h2>
          </div>
          <div className="timeline">
            {visits.map((v) => (
              <div className="timeline-item" key={v.label}>
                <div className="when">
                  {v.dateText || v.label}
                  {v.childrenCount ? ` · ${fmt(v.childrenCount)} children` : ""}
                </div>
                <h3>{v.place}</h3>
                <p>{v.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container newsletter">
          <span className="eyebrow">Help Us Get to 1,000</span>
          <h2>Sponsor a community robot visit</h2>
          <p>
            A sponsored visit puts working robots in front of a room full of
            children who&apos;ve never touched one. Corporate and individual
            sponsors welcome.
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
          <DeptEmail topic="sponsoring a visit" email={settings.emailPartners} />
        </div>
      </section>
    </>
  );
}
