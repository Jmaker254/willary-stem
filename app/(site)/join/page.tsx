import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import DeptEmail from "@/components/site/DeptEmail";
import { getOpenings, getSettings, getPageImages } from "@/lib/content";
import { KIND_LABEL, KIND_ORDER } from "@/lib/join";

export const metadata: Metadata = {
  title: "Join our team — volunteer or work with Willary STEM",
  description:
    "Volunteer, take on a paid role or deliver a task with Willary STEM in Nairobi. See the open roles and apply online.",
  alternates: { canonical: "/join" },
};

const KIND_INTRO: Record<string, string> = {
  PAID: "Paid positions on the team.",
  TASK: "Paid, one-off pieces of work, from event outreach to accounting.",
  VOLUNTEER: "Give your time and skills to help children learn to build with STEM.",
};

export default async function JoinPage() {
  const [openings, settings, pageImages] = await Promise.all([getOpenings(), getSettings(), getPageImages()]);
  const open = openings.filter((o) => o.status === "OPEN");
  const groups = KIND_ORDER.map((k) => ({ kind: k, items: open.filter((o) => o.kind === k) })).filter((g) => g.items.length > 0);

  return (
    <>
      <PageHero bg={pageImages["join_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » Join our team
        </p>
        <h1>Join our team</h1>
        <p>
          Help us put STEM in every child&apos;s hands. Volunteer, take on a role, or help with a task.
          Pick an opening below and apply online in a few minutes.
        </p>
      </PageHero>

      <section className="section">
        <div className="container" style={{ maxWidth: 960 }}>
          {groups.length === 0 ? (
            <div className="ac-empty">
              <p>There are no open roles right now. New ones are posted here first.</p>
              <p>
                Want to help anyway? <Link href="/contact">Tell us what you can do →</Link>
              </p>
            </div>
          ) : (
            groups.map((g) => (
              <div className="join-group" key={g.kind}>
                <h2>{KIND_LABEL[g.kind]}{g.items.length > 1 ? "s" : ""}</h2>
                <p className="join-group__intro">{KIND_INTRO[g.kind]}</p>
                <div className="join-list">
                  {g.items.map((o) => (
                    <Link className="card join-card" href={`/join/${o.slug}`} key={o.id}>
                      <span className={`join-kind is-${o.kind.toLowerCase()}`}>{KIND_LABEL[o.kind]}</span>
                      <h3>{o.title}</h3>
                      <p>{o.summary}</p>
                      <ul className="join-meta">
                        {o.commitment && <li>🕒 {o.commitment}</li>}
                        {o.location && <li>📍 {o.location}</li>}
                        {o.certification === "REQUIRED" && <li>📜 Certificate required</li>}
                        {o.closesText && <li>📅 Apply by {o.closesText}</li>}
                      </ul>
                      <span className="card-link">See the role and apply →</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))
          )}
          <DeptEmail topic="joining the team" email={settings.email} style={{ textAlign: "center", marginTop: 32 }} />
        </div>
      </section>
    </>
  );
}
