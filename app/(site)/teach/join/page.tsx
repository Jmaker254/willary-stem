import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/member-auth";
import { AcceptInviteForm } from "@/components/forms/MemberForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tutor invitation", robots: { index: false, follow: false }, };

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const invite = token
    ? await prisma.tutorInvite.findUnique({ where: { tokenHash: hashToken(token) } })
    : null;
  const valid = invite && !invite.acceptedAt && invite.expiresAt > new Date();
  const hasAccount = valid
    ? !!(await prisma.member.findUnique({ where: { email: invite.email }, select: { id: true } }))
    : false;

  return (
    <section className="section account-wrap">
      {valid ? (
        <AcceptInviteForm token={token!} email={invite.email} name={invite.name ?? ""} hasAccount={hasAccount} />
      ) : (
        <div className="form-card account-card">
          <h1>Invitation not valid</h1>
          <p>
            This invitation has expired or was already used. Ask Willary STEM to send a new one at{" "}
            <a href="mailto:classes@willarystem.com">classes@willarystem.com</a>.
          </p>
        </div>
      )}
    </section>
  );
}
