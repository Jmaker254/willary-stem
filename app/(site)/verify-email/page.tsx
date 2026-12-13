import type { Metadata } from "next";
import ConfirmEmailForm from "@/components/forms/ConfirmEmailForm";
import { confirmEmail } from "@/actions/verify-email";
import { isVerified, readVerifyLink } from "@/lib/email-verify";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function VerifyEmailPage({ searchParams }: Props) {
  const q = await searchParams;
  const email = readVerifyLink(q);
  const done = email ? await isVerified(email) : false;
  return (
    <section className="section">
      <div className="container newsletter">
        <span className="eyebrow">Email check</span>
        {!email ? (
          <>
            <h1>This link has expired</h1>
            <p>No problem — just reply to the email we sent you, or contact us, and we&apos;ll take it from there.</p>
          </>
        ) : done ? (
          <>
            <h1>You&apos;re all set ✓</h1>
            <p><strong>{email}</strong> is already confirmed. Thank you!</p>
          </>
        ) : (
          <>
            <h1>Confirm your email</h1>
            <p>Please confirm that <strong>{email}</strong> is your email address, so we know our replies will reach you.</p>
            <ConfirmEmailForm action={confirmEmail} fields={{ e: q.e ?? "", x: q.x ?? "", s: q.s ?? "", v: q.v ?? "link" }} label="Yes, this is my email" />
            <p className="muted-sm" style={{ marginTop: 16 }}>Didn&apos;t fill in a form on our website? Just close this page — nothing will happen.</p>
          </>
        )}
      </div>
    </section>
  );
}
