import type { Metadata } from "next";
import { ForgotForm } from "@/components/forms/MemberForms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false, follow: false }, };

export default function ForgotPage() {
  return (
    <section className="section account-wrap">
      <ForgotForm />
    </section>
  );
}
