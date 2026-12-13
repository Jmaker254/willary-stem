import type { Metadata } from "next";
import Link from "next/link";
import ConfirmEmailForm from "@/components/forms/ConfirmEmailForm";
import { confirmNewsletter } from "@/actions/verify-email";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Confirm your subscription", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ token?: string }> };

export default async function ConfirmSubscriptionPage({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  const sub = token.length >= 20 ? await prisma.subscriber.findUnique({ where: { token } }).catch(() => null) : null;
  return (
    <section className="section">
      <div className="container newsletter">
        <span className="eyebrow">Newsletter</span>
        {!sub || sub.status === "UNSUBSCRIBED" ? (
          <>
            <h1>This link isn&apos;t valid any more</h1>
            <p>You can subscribe again from the box at the bottom of any page.</p>
            <p style={{ marginTop: 20 }}><Link className="btn btn--primary" href="/">Back to home</Link></p>
          </>
        ) : (
          <>
            <h1>Confirm your subscription</h1>
            <p>Tap the button to confirm <strong>{sub.email}</strong> and start getting Willary STEM news.</p>
            <ConfirmEmailForm action={confirmNewsletter} fields={{ token }} label="Yes, subscribe me" />
            <p className="muted-sm" style={{ marginTop: 16 }}>Didn&apos;t sign up? Just close this page — you won&apos;t hear from us.</p>
          </>
        )}
      </div>
    </section>
  );
}
