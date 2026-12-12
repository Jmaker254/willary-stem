import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/member-auth";
import { LearnSetPasswordForm } from "@/components/academy/LearnForms";

export const metadata: Metadata = { title: "Set your password", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LearnWelcomePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const row = token
    ? await prisma.passwordReset.findUnique({
        where: { tokenHash: hashToken(token) },
        include: { member: { select: { email: true } } },
      })
    : null;
  const valid = row && !row.usedAt && row.expiresAt > new Date();
  return (
    <section className="section account-wrap">
      <div style={{ width: "100%", maxWidth: 440 }}>
        {valid ? (
          <LearnSetPasswordForm token={token} email={row.member.email} />
        ) : (
          <div className="form-card account-card">
            <h1>This link has expired</h1>
            <p className="form-note">
              Links work once and expire after a while. Request a fresh one and we&apos;ll email it to you.
            </p>
            <Link className="btn btn--primary btn--block" href="/learn/forgot">
              Send me a new link
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
