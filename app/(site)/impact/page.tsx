import type { Metadata } from "next";
import Link from "next/link";
import DeptEmail from "@/components/site/DeptEmail";
import PhotoWall from "@/components/site/PhotoWall";
import PageHero from "@/components/site/PageHero";
import MissionBand from "@/components/site/MissionBand";
import PlaceCards from "@/components/site/PlaceCards";
import { isVideoUrl } from "@/lib/media";
import {
  CHILDREN_GOAL,
  getCommunityVisits,
  getSettings,
  getPageImages,
} from "@/lib/content";
import VideoClips from "@/components/site/VideoClips";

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
  const collage = reached.flatMap((v) => v.photos.filter((u) => !isVideoUrl(u)).slice(0, 2)).slice(0, 4);
  const upcoming = visits.find((v) => !v.childrenCount);

  return (
    <>
      <PageHero bg={heroBg}>
        <div className={`impact-hero${collage.length ? "" : " impact-hero--solo"}`}>
          <div>
            <p className="breadcrumb">
              <Link href="/">Home</Link> » Community Impact
            </p>
            <h1 className="impact-hero__title">
              Robots, brought to children who&apos;d never touched one
            </h1>
            <p className="impact-hero__lead">
              We take working robots into children&apos;s homes and community centres — so every child gets the
              moment they realise <em>they</em> could build this too.
            </p>
            <p className="impact-hero__so-far">
              {reached.length} {reached.length === 1 ? "place" : "places"} so far · {fmt(total)} children ·
              always free for the children
            </p>
            <div className="hero-ctas">
              <a href="#places" className="btn btn--primary">See where we&apos;ve been</a>
              <Link href="/support" className="btn btn--light">Support the mission</Link>
            </div>
          </div>
          {collage.length > 0 && (
            <div className={`impact-hero__collage n${collage.length}`} aria-hidden>
              {collage.map((u) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={u} src={u} alt="" />
              ))}
            </div>
          )}
        </div>
      </PageHero>

      <section className="section" id="places">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Where we&apos;ve been</span>
            <h2>Every place we&apos;ve taken the robots</h2>
            <p>Hover over a place to see the day — click to see the full story, the location and the home itself.</p>
          </div>
          <PlaceCards
            places={reached.map((v) => ({
              slug: v.slug!,
              place: v.place,
              dateText: v.dateText,
              childrenCount: v.childrenCount,
              media: v.photos,
            }))}
            next={upcoming ? { place: upcoming.place, summary: upcoming.summary } : null}
          />
        </div>
      </section>

      <MissionBand
        total={total}
        goal={CHILDREN_GOAL}
        latest={latest}
        journey={journey}
      />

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

      <VideoClips page="impact" eyebrow="Watch" title="On the ground" intro="Short clips from our community visits. Tap a link for the full video." />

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
