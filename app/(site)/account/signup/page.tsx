import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/forms/MemberForms";
import { getMember, safeNext } from "@/lib/member-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false }, };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getMember()) redirect(safeNext(next));
  return (
    <section className="section account-wrap">
      <SignUpForm next={next} />
    </section>
  );
}
