import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHero from "@/components/site/PageHero";
import DeptEmail from "@/components/site/DeptEmail";
import ApplicationForm from "@/components/forms/ApplicationForm";
import { getOpening, getSettings, getPageImages } from "@/lib/content";
import { KIND_LABEL } from "@/lib/join";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const o = await getOpening((await params).slug);
  if (!o) return { title: "Role not found" };
  return {
    title: `${o.title} — Join Willary STEM`,
    description: o.summary,
    alternates: { canonical: `/join/${o.slug}` },
  };
}

export default async function OpeningPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [o, settings, pageImages] = await Promise.all([getOpening(slug), getSettings(), getPageImages()]);
  if (!o) notFound();
  const points = o.body.split("\n").map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  const isOpen = o.status === "OPEN";

  return (
    <>
      <PageHero bg={pageImages["join_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » <Link href="/join">Join our team</Link> » {o.title}
        </p>
        <span className={`join-kind is-${o.kind.toLowerCase()}`}>{KIND_LABEL[o.kind]}</span>
        <h1>{o.title}</h1>
        <p>{o.summary}</p>
      </PageHero>

      <section className="section">
        <div className="container contact-grid">
          <div>
            <ul className="join-facts">
              {o.commitment && <li><strong>Time</strong><span>{o.commitment}</span></li>}
              {o.location && <li><strong>Where</strong><span>{o.location}</span></li>}
              {o.pay && <li><strong>Pay</strong><span>{o.pay}</span></li>}
              <li>
                <strong>Certificate</strong>
                <span>
                  {o.certification === "REQUIRED"
                    ? `Required${o.certNote ? `: ${o.certNote}` : ""}`
                    : o.certification === "OPTIONAL"
                      ? `Optional${o.certNote ? `: ${o.certNote}` : ""}`
                      : "Not needed"}
                </span>
              </li>
              {o.closesText && <li><strong>Apply by</strong><span>{o.closesText}</span></li>}
            </ul>
            {points.length > 0 && (
              <>
                <h2 style={{ fontSize: "1.3rem", marginTop: 28 }}>About the role</h2>
                <ul className="facts">
                  {points.map((p) => (
                    <li key={p}><span>{p}</span></li>
                  ))}
                </ul>
              </>
            )}
            <DeptEmail topic="this role" email={settings.email} />
          </div>
          {isOpen ? (
            <ApplicationForm
              openingId={o.id}
              title={o.title}
              certification={o.certification}
              certNote={o.certNote}
              askCv={o.kind !== "VOLUNTEER"}
            />
          ) : (
            <div className="form-card">
              <h2 style={{ fontSize: "1.3rem" }}>Applications are closed</h2>
              <p>This role isn&apos;t taking applications any more.</p>
              <Link className="btn btn--primary" href="/join">See open roles</Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
