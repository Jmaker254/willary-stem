import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import AdminNav from "@/components/admin/AdminNav";
import LogoutButton from "@/components/admin/LogoutButton";
import Link from "next/link";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function DashLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireUser("VIEWER");

  return (
    <div className="admin">
      <AdminNav role={user.role} />
      <div className="admin-main">
        <div className="admin-topbar">
          <div style={{ fontSize: "0.85rem", color: "var(--body)" }}>
            Signed in as <strong>{user.name}</strong> · {user.role}
          </div>
          <LogoutButton />
        </div>
        {!user.totpEnabled && (
          <div className="security-nudge" role="note">
            <span>
              <strong>Protect your account:</strong> turn on 2-step login so a stolen password alone can&apos;t get in.
            </span>
            <Link className="btn btn--sm btn--primary" href="/admin/security">Set it up (2 min)</Link>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
