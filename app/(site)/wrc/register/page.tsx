import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import DeptEmail from "@/components/site/DeptEmail";
import WrcSchoolForm from "@/components/forms/WrcSchoolForm";
import { getSettings, getPageImages } from "@/lib/content";

export const metadata: Metadata = {
  title: "Register your school — WRC 2027, Willary Robotics Competition",
  description:
    "Register your school's teams for WRC Edition II, the Willary Robotics Competition in Nairobi on Saturday 13 March 2027.",
  alternates: { canonical: "/wrc/register" },
};

export default async function WrcRegisterPage() {
  const [settings, pageImages] = await Promise.all([getSettings(), getPageImages()]);
  return (
    <>
      <PageHero bg={pageImages["wrc_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » <Link href="/wrc">WRC 2027</Link> » Register your school
        </p>
        <h1>Register your school for WRC 2027</h1>
        <p>
          Willary Robotics Competition, Edition II · Saturday 13 March 2027 · All Saints Cathedral School, Nairobi.
        </p>
      </PageHero>

      <section className="section">
        <div className="container contact-grid">
          <div>
            <span className="eyebrow">How it works</span>
            <h2>Three steps</h2>
            <ol className="wrc-steps">
              <li>
                <strong>Register online</strong>
                <span>Tell us about your school and how many teams you&apos;re bringing. It takes two minutes.</span>
              </li>
              <li>
                <strong>We confirm</strong>
                <span>We contact you with payment details and confirm your place once you&apos;ve paid.</span>
              </li>
              <li>
                <strong>Prepare your teams</strong>
                <span>
                  Use the concept notes and category rules in the{" "}
                  <Link href="/wrc#downloads">WRC downloads</Link> to get your learners ready.
                </span>
              </li>
            </ol>
            {settings.wrcRegistrationCloses && (
              <p className="wrc-deadline">
                📅 <strong>Registration closes {settings.wrcRegistrationCloses}.</strong>
                {settings.wrcEarlyBirdEnds ? ` Early bird ends ${settings.wrcEarlyBirdEnds}.` : ""}
              </p>
            )}
            <p className="hint">
              A teacher who&apos;d like to come but isn&apos;t registering a team?{" "}
              <Link href="/wrc/teachers">Join the teachers&apos; waitlist</Link>.
            </p>
            <DeptEmail topic="registering" email={settings.emailEvents} />
          </div>
          <WrcSchoolForm />
        </div>
      </section>
    </>
  );
}
