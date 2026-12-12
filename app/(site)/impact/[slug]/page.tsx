import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHero from "@/components/site/PageHero";
import PhotoWall from "@/components/site/PhotoWall";
import { getCommunityVisit, getCommunityVisits } from "@/lib/content";
import { isVideoUrl } from "@/lib/media";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const v = await getCommunityVisit(slug);
  if (!v) return { title: "Not found" };
  const cover = v.photos.find((u) => !isVideoUrl(u));
  return {
    title: `${v.place} — Community Impact`,
    description: v.summary,
    alternates: { canonical: `/impact/${v.slug}` },
    openGraph: cover ? { images: [{ url: cover }] } : undefined,
  };
}

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};

export default async function VisitPage({ params }: Props) {
  const { slug } = await params;
  const v = await getCommunityVisit(slug);
  if (!v || !v.childrenCount) notFound();
  const others = (await getCommunityVisits()).filter((x) => x.childrenCount && x.slug !== v.slug).slice(0, 3);
  const cover = v.photos.find((u) => !isVideoUrl(u)) ?? null;
  const mapQuery = v.address?.trim();

  return (
    <>
      <PageHero bg={cover}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » <Link href="/impact">Community Impact</Link> » {v.place}
        </p>
        <h1>{v.place}</h1>
        <p>
          {v.dateText ? `${v.dateText} · ` : ""}a robot visit with {v.childrenCount.toLocaleString("en-US")} children
        </p>
      </PageHero>

      <section className="section">
        <div className="container visit-grid">
          <div>
            <span className="eyebrow">The visit</span>
            <h2>What happened</h2>
            <p className="visit-summary">{v.summary}</p>
            {v.photos.length > 0 && (
              <PhotoWall media={v.photos} albumUrl={v.albumUrl} limit={9} label={v.place} moreLabel="See the full album" />
            )}
          </div>

          <aside className="visit-where">
            <h3>Where it is</h3>
            {v.address && <p className="visit-where__addr">📍 {v.address}</p>}
            {mapQuery ? (
              <iframe
                className="visit-map"
                title={`Map of ${v.place}`}
                src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              !v.mapsUrl && <p className="muted-sm">Location details coming soon.</p>
            )}
            {v.mapsUrl && (
              <a className="btn btn--ghost btn--block" href={v.mapsUrl} target="_blank" rel="noopener noreferrer">
                Open the exact pin in Google Maps ↗
              </a>
            )}

            <h3 style={{ marginTop: 24 }}>See them for yourself</h3>
            {v.websiteUrl ? (
              <>
                <p className="muted-sm">
                  Learn about {v.place} on their own page — and support them directly if you wish.
                </p>
                <a className="btn btn--primary btn--block" href={v.websiteUrl} target="_blank" rel="noopener noreferrer">
                  Visit {host(v.websiteUrl)} ↗
                </a>
              </>
            ) : (
              <p className="muted-sm">Their website or page will be added here soon.</p>
            )}
          </aside>
        </div>
      </section>

      {others.length > 0 && (
        <section className="section section--alt">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">More places</span>
              <h2>Where else we&apos;ve been</h2>
            </div>
            <ul className="visit-more">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/impact/${o.slug}`}>
                    <strong>{o.place}</strong>
                    {o.dateText && <span>{o.dateText}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            <p style={{ marginTop: 20 }}>
              <Link href="/impact#places">All places →</Link>
            </p>
          </div>
        </section>
      )}

      <section className="section section--tint">
        <div className="container newsletter">
          <span className="eyebrow">Be part of the next one</span>
          <h2>Help us bring robots to the next home</h2>
          <p>Each visit needs transport, equipment and materials. Sponsors and supporters make them happen.</p>
          <p style={{ marginTop: 20 }}>
            <Link className="btn btn--primary" href="/support">Support the mission</Link>{" "}
            <Link className="btn btn--ghost" href="/partner" style={{ marginLeft: 10 }}>Sponsor a visit</Link>
          </p>
        </div>
      </section>
    </>
  );
}
