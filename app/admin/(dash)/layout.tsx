import type { ReactNode } from "react";
import { headers } from "next/headers";
import { needsTwoFactor, requireUser, SETUP_PATH } from "@/lib/auth";
import AdminNav from "@/components/admin/AdminNav";
import LogoutButton from "@/components/admin/LogoutButton";
import Link from "next/link";
import SecurityPage from "./security/page";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function DashLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireUser("VIEWER", { setup: true });
  const mustSetUp = needsTwoFactor(user);
  // Until 2-step login is on, every admin page shows the setup screen instead.
  // (Rendered in place rather than redirected: a redirect here can't be
  // followed while a sign-in action is still rendering its response.)
  const path = mustSetUp ? ((await headers()).get("x-admin-path") ?? "") : "";
  const showSetup = mustSetUp && path !== SETUP_PATH;

  return (
    <div className={mustSetUp ? "admin is-setup" : "admin"}>
      {!mustSetUp && <AdminNav role={user.role} teamOnly={user.teamOnly} />}
      <div className="admin-main">
        <div className="admin-topbar">
          <div style={{ fontSize: "0.85rem", color: "var(--body)" }}>
            Signed in as <strong>{user.name}</strong> · {user.teamOnly ? "team" : user.role}
          </div>
          <LogoutButton />
        </div>
        {mustSetUp && (
          <div className="security-nudge is-required" role="alert">
            <span>
              <strong>One more step:</strong> 2-step login is required for every staff account. Set it up below to open the admin.
            </span>
          </div>
        )}
        {!mustSetUp && !user.totpEnabled && (
          <div className="security-nudge" role="note">
            <span>
              <strong>Protect your account:</strong> turn on 2-step login so a stolen password alone can&apos;t get in.
            </span>
            <Link className="btn btn--sm btn--primary" href="/admin/security">Set it up (2 min)</Link>
          </div>
        )}
        {showSetup ? <SecurityPage /> : children}
      </div>
    </div>
  );
}
