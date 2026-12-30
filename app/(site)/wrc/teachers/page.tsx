import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import DeptEmail from "@/components/site/DeptEmail";
import TeacherWaitlistForm from "@/components/forms/TeacherWaitlistForm";
import { getSettings, getPageImages } from "@/lib/content";

export const metadata: Metadata = {
  title: "Teachers' waitlist — WRC 2027, Willary Robotics Competition",
  description:
    "Teachers: join the waitlist for WRC Edition II, the Willary Robotics Competition, on Saturday 13 March 2027 at All Saints Cathedral School, Nairobi.",
  alternates: { canonical: "/wrc/teachers" },
};

export default async function WrcTeachersPage() {
  const [settings, pageImages] = await Promise.all([getSettings(), getPageImages()]);
  return (
    <>
      <PageHero bg={pageImages["wrc_hero"]?.url || null}>
        <p className="breadcrumb">
          <Link href="/">Home</Link> » <Link href="/wrc">WRC 2027</Link> » Teachers&apos; waitlist
        </p>
        <h1>Teachers: join the WRC 2027 waitlist</h1>
        <p>
          Willary Robotics Competition, Edition II · Saturday 13 March 2027 · All Saints Cathedral School, Nairobi.
        </p>
      </PageHero>

      <section className="section">
        <div className="container contact-grid">
          <div>
            <span className="eyebrow">How it works</span>
            <h2>Four steps</h2>
            <p>Places for teachers are limited, so we confirm everyone personally.</p>
            <ol className="wrc-steps">
              <li>
                <strong>Join the waitlist</strong>
                <span>Tell us your name, your school, your phone number and your email.</span>
              </li>
              <li>
                <strong>Confirm your email</strong>
                <span>We email you a link. Tap it so we know the address is yours.</span>
              </li>
              <li>
                <strong>We call you</strong>
                <span>Someone from our team calls to check your details and your school.</span>
              </li>
              <li>
                <strong>We confirm your place</strong>
                <span>We let you know by email or WhatsApp, and send your invitation.</span>
              </li>
            </ol>
            <p className="hint">
              Bringing a team to compete? <Link href="/wrc/register">Register your school</Link> instead.
            </p>
            <DeptEmail topic="the teachers' waitlist" email={settings.emailEvents} />
          </div>
          <TeacherWaitlistForm />
        </div>
      </section>
    </>
  );
}
