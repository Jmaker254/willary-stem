import type { Metadata } from "next";
import { PortalForgotForm } from "@/components/iot/PortalForms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <section className="section account-wrap">
      <div style={{ width: "100%", maxWidth: 440 }}>
        <PortalForgotForm />
      </div>
    </section>
  );
}
