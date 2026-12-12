import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/forms/MemberForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false }, };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <section className="section account-wrap">
      {token ? (
        <ResetForm token={token} />
      ) : (
        <div className="form-card account-card">
          <h1>Link incomplete</h1>
          <p>Open the link from your email again, or <Link href="/account/forgot">request a new one</Link>.</p>
        </div>
      )}
    </section>
  );
}
