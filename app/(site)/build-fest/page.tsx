import type { Metadata } from "next";
import Link from "next/link";
import DeptEmail from "@/components/site/DeptEmail";
import { getSettings } from "@/lib/content";

export const metadata: Metadata = {
  title: "Willary BuildFest 2026 — Cancelled",
  description:
    "Willary BuildFest 2026 has been cancelled. Our next big event is the Willary Robotics Competition (WRC) Edition II on Saturday 13 March 2027.",
  alternates: { canonical: "/build-fest" },
};

export default async function BuildFestPage() {
  const s = await getSettings();
  return (
    <>
      <section className="page-hero" style={{ minHeight: "60vh" }}>
        <div className="container">
          <p className="breadcrumb">
            <Link href="/">Home</Link> » <Link href="/events">Events</Link> » Willary BuildFest 2026
          </p>
          <span className="cancelled-badge">Cancelled</span>
          <h1>Willary BuildFest 2026 has been cancelled</h1>
          <p style={{ maxWidth: "60ch" }}>
            BuildFest 2026 will not go ahead, and registration and enquiries for it are closed.
            Thank you to everyone who showed interest. If you registered or got in touch about
            BuildFest and have a question, please email us and we&apos;ll get back to you.
          </p>
          <p style={{ maxWidth: "60ch" }}>
            Our next big event is the <strong>Willary Robotics Competition (WRC) Edition II</strong>{" "}
            on Saturday 13 March 2027, with school teams, visitors and company packages.
          </p>
          <p style={{ marginTop: 24 }}>
            <Link className="btn btn--light" href="/wrc">
              See WRC 2027
            </Link>{" "}
            <Link
              className="btn btn--ghost"
              href="/events"
              style={{ marginLeft: 10, color: "#fff", borderColor: "rgba(255,255,255,.5)" }}
            >
              All events
            </Link>
          </p>
          <DeptEmail topic="BuildFest" email={s.emailEvents} />
        </div>
      </section>
    </>
  );
}
