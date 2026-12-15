import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Willary BuildFest 2026 — Cancelled",
  robots: { index: false },
};

/** BuildFest 2026 was cancelled: registration is closed. */
export default function RegisterPage() {
  redirect("/build-fest");
}
