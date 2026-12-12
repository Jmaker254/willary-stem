import type { Metadata } from "next";
import { LearnForgotForm } from "@/components/academy/LearnForms";

export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };

export default function LearnForgotPage() {
  return (
    <section className="section account-wrap">
      <div style={{ width: "100%", maxWidth: 440 }}>
        <LearnForgotForm />
      </div>
    </section>
  );
}
