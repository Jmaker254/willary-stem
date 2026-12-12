import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireTutor } from "@/lib/member-auth";
import { TutorProfileForm } from "@/components/forms/MemberForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tutor studio", robots: { index: false, follow: false }, };

export default async function TeachPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const me = await requireTutor();
  const { welcome } = await searchParams;
  const tutor = await prisma.tutorProfile.findUniqueOrThrow({ where: { id: me.tutorId! } });

  return (
    <section className="section">
      <div className="container account-home">
        {welcome && (
          <p className="form-feedback is-ok">
            Welcome aboard! Start by completing your profile — students see it on your classes.
          </p>
        )}
        <span className="eyebrow">Tutor studio</span>
        <h1>Hi, {me.name.split(" ")[0]}</h1>

        <div className="account-tiles">
          <div className="account-tile">
            <h2>My classes</h2>
            <p>Creating classes (recorded lessons and live sessions) opens here next.</p>
            <p className="form-note">Coming in the next update.</p>
          </div>
          <div className="account-tile">
            <h2>Earnings</h2>
            <p>Your share of every paid enrolment will be tracked here, along with payouts.</p>
          </div>
        </div>

        <h2 style={{ marginTop: 36 }}>Your tutor profile</h2>
        <TutorProfileForm
          initial={{
            name: me.name,
            headline: tutor.headline,
            bio: tutor.bio,
            photoUrl: tutor.photoUrl ?? "",
            mpesaNumber: tutor.mpesaNumber ?? "",
          }}
        />
      </div>
    </section>
  );
}
