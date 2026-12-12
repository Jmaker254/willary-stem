import type { Metadata } from "next";
import Link from "next/link";
import type { GithubInvite, Resource } from "@prisma/client";
import { requireLearner, learnerClasses } from "@/lib/learn";
import { learnSignOut } from "@/actions/learn";
import { GithubAccessForm } from "@/components/academy/LearnForms";
import { extOf, formatBytes } from "@/lib/resource-files";
import { invitationsUrl, repoUrl } from "@/lib/github";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "My classes", robots: { index: false } };
export const dynamic = "force-dynamic";

function icon(r: Resource): string {
  if (r.kind === "GITHUB") return "💻";
  if (r.kind === "VIDEO") return "🎬";
  if (r.kind === "LINK") return "🔗";
  return extOf(r.fileName ?? "") === "pdf" ? "📄" : "📦";
}

function meta(r: Resource): string {
  if (r.kind === "FILE") {
    const ext = extOf(r.fileName ?? "").toUpperCase();
    return [ext, formatBytes(r.fileSize)].filter(Boolean).join(" · ");
  }
  if (r.kind === "VIDEO") return "Video";
  if (r.kind === "LINK") return "Link";
  return "Private GitHub repository";
}

function GithubBlock({ r, invite, username }: { r: Resource; invite?: GithubInvite; username: string | null }) {
  const repo = r.githubRepo ?? "";
  if (invite?.status === "INVITED") {
    return (
      <div className="learn-res__gh">
        <p className="learn-res__status is-ok">Invited as @{invite.username}.</p>
        <div className="learn-res__actions">
          <a className="btn btn--primary btn--sm" href={invitationsUrl(repo)} target="_blank" rel="noopener noreferrer">
            Accept invitation
          </a>
          <a className="btn btn--ghost btn--sm" href={repoUrl(repo)} target="_blank" rel="noopener noreferrer">
            Open repository
          </a>
        </div>
        <details className="learn-res__more">
          <summary>Wrong username?</summary>
          <GithubAccessForm resourceId={r.id} current={invite.username} />
        </details>
      </div>
    );
  }
  if (invite && (invite.status === "PENDING" || invite.status === "FAILED")) {
    return (
      <div className="learn-res__gh">
        <p className="learn-res__status">
          Request received for @{invite.username} — we&apos;ll add you shortly and GitHub will email you an invitation.
        </p>
        <details className="learn-res__more">
          <summary>Change username</summary>
          <GithubAccessForm resourceId={r.id} current={invite.username} />
        </details>
      </div>
    );
  }
  return <GithubAccessForm resourceId={r.id} current={username} />;
}

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [me, sp] = await Promise.all([requireLearner("/learn"), searchParams]);
  const [classes, profile] = await Promise.all([
    learnerClasses(me.id),
    prisma.member.findUnique({ where: { id: me.id }, select: { githubUsername: true } }),
  ]);

  return (
    <section className="section learn">
      <div className="container">
        <div className="learn__bar">
          <div>
            <span className="eyebrow">Learner area</span>
            <h1>Hi {me.name.split(/\s+/)[0]}</h1>
          </div>
          <form action={learnSignOut}>
            <button className="btn btn--ghost btn--sm">Log out</button>
          </form>
        </div>
        {sp.welcome && <p className="form-feedback is-ok">Your password is set — welcome to your classes.</p>}

        {!me.verified ? (
          <div className="learn-empty">
            <h2>Confirm your email to see your materials</h2>
            <p>
              For your security, class materials open once you&apos;ve confirmed this email address ({me.email}).
              We&apos;ll send you a link.
            </p>
            <Link className="btn btn--primary" href="/learn/forgot">Email me a link</Link>
          </div>
        ) : classes.length === 0 ? (
          <div className="learn-empty">
            <h2>No classes here yet</h2>
            <p>
              Your materials appear here once your class payment is confirmed. If you&apos;ve paid and they&apos;re
              missing, make sure you&apos;re logged in with the email you booked with ({me.email}), or contact us.
            </p>
            <Link className="btn btn--primary" href="/#classes">See classes</Link>
          </div>
        ) : (
          classes.map(({ cohort, learners }) => (
            <article key={cohort.id} className="learn-class">
              <header className="learn-class__head">
                <div>
                  <h2>{cohort.title}</h2>
                  <p className="learn-class__when">
                    {cohort.startText} · {cohort.scheduleText}
                    {cohort.location ? ` · ${cohort.location}` : ""}
                  </p>
                  {learners.length > 0 && (
                    <p className="learn-class__who">Learner{learners.length > 1 ? "s" : ""}: {learners.join(", ")}</p>
                  )}
                </div>
                {cohort.whatsappGroupUrl && (
                  <a className="btn btn--ghost btn--sm" href={cohort.whatsappGroupUrl} target="_blank" rel="noopener noreferrer">
                    Class WhatsApp group
                  </a>
                )}
              </header>

              {cohort.resources.length === 0 ? (
                <p className="learn-class__none">Materials will appear here as the class goes on.</p>
              ) : (
                <ul className="learn-res">
                  {cohort.resources.map((r) => (
                    <li key={r.id} className={`learn-res__item is-${r.kind.toLowerCase()}`}>
                      <span className="learn-res__icon" aria-hidden="true">{icon(r)}</span>
                      <div className="learn-res__body">
                        <h3>{r.title}</h3>
                        {r.description && <p className="learn-res__desc">{r.description}</p>}
                        <p className="learn-res__meta">{meta(r)}</p>
                        {r.kind === "GITHUB" ? (
                          <GithubBlock r={r} invite={r.invites[0]} username={profile?.githubUsername ?? null} />
                        ) : (
                          <div className="learn-res__actions">
                            <a
                              className="btn btn--primary btn--sm"
                              href={`/learn/r/${r.id}`}
                              {...(r.kind === "FILE" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                            >
                              {r.kind === "FILE" ? (extOf(r.fileName ?? "") === "pdf" ? "Open PDF" : "Download") : r.kind === "VIDEO" ? "Watch" : "Open link"}
                            </a>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))
        )}
        <p className="learn__note">
          These materials are for your own learning — please don&apos;t share them. Some files are marked with your name.
        </p>
      </div>
    </section>
  );
}
