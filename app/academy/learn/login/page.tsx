import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LearnLoginForm } from "@/components/academy/LearnForms";
import { getMember, safeNext } from "@/lib/member-auth";

export const metadata: Metadata = { title: "Learner login", robots: { index: false } };

export default async function LearnLoginPage({ searchParams }: { searchParams: Promise<{ next?: string; out?: string }> }) {
  const sp = await searchParams;
  if (await getMember()) redirect(safeNext(sp.next, "/learn"));
  return (
    <section className="section account-wrap">
      <div style={{ width: "100%", maxWidth: 440 }}>
        {sp.out && <p className="form-feedback is-ok" style={{ marginBottom: 16 }}>You&apos;re logged out.</p>}
        <LearnLoginForm next={sp.next} />
      </div>
    </section>
  );
}
