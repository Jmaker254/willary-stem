import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/member-auth";
import { signOut } from "@/actions/members";
import { academyHref } from "@/lib/sites";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My account", robots: { index: false, follow: false }, };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; notTutor?: string }>;
}) {
  const me = await requireMember("/account");
  const sp = await searchParams;
  return (
    <section className="section">
      <div className="container account-home">
        {sp.reset && <p className="form-feedback is-ok">Your password has been changed.</p>}
        {sp.notTutor && (
          <p className="form-feedback is-error">
            The tutor studio is invite-only. If you&apos;d like to teach, email{" "}
            <a href="mailto:classes@willarystem.com">classes@willarystem.com</a>.
          </p>
        )}
        <span className="eyebrow">My account</span>
        <h1>Hi, {me.name.split(" ")[0]} 👋</h1>
        <p>Signed in as {me.email}.</p>

        <div className="account-tiles">
          <div className="account-tile">
            <h2>My classes</h2>
            <p>Notes, files and code for the classes you&apos;ve booked are in the Academy learner area.</p>
            <a href={academyHref("/learn")} className="btn btn--primary">Open my classes</a>
          </div>
          {me.tutorId && (
            <div className="account-tile">
              <h2>Teaching</h2>
              <p>Build your classes, see your students and track your earnings.</p>
              <Link href="/teach" className="btn btn--primary">Open tutor studio</Link>
            </div>
          )}
        </div>

        <form action={signOut} style={{ marginTop: 28 }}>
          <button type="submit" className="btn btn--ghost">Log out</button>
        </form>
      </div>
    </section>
  );
}
