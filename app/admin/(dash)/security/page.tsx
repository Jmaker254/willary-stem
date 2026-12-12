import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { newTotpSecret, otpauthUrl, prettySecret, sealSecret } from "@/lib/totp";
import { signOutOtherDevices } from "@/actions/admin/security";
import {
  ChangePasswordForm,
  DisableTwoFactorForm,
  EnableTwoFactorForm,
  RegenerateCodesForm,
} from "@/components/admin/SecurityForms";
import ConfirmButton from "@/components/admin/ConfirmButton";

export const metadata = { title: "Security" };
export const dynamic = "force-dynamic";

const fmt = (d: Date) =>
  d.toLocaleString("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });

export default async function SecurityPage() {
  const me = await requireUser("VIEWER", { setup: true });
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: me.id },
    select: { email: true, totpEnabledAt: true, recoveryCodes: true },
  });
  const logins = await prisma.auditLog.findMany({
    where: { userId: me.id, action: { in: ["login", "password-change", "2fa-enable", "2fa-disable", "2fa-recovery-code-used", "sign-out-everywhere"] } },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  // A fresh secret for setup; only saved once the user confirms a code.
  let setup: { qr: string; manual: string; sealed: string } | null = null;
  if (!user.totpEnabledAt) {
    const secret = newTotpSecret();
    const svg = await QRCode.toString(otpauthUrl(secret, user.email), { type: "svg", margin: 1, width: 200 });
    setup = {
      qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
      manual: prettySecret(secret),
      sealed: sealSecret(secret),
    };
  }

  return (
    <>
      <h1>Security</h1>
      <p className="muted" style={{ marginTop: -8 }}>Your own sign-in settings.</p>

      <div className="panel">
        <h2>
          2-step login{" "}
          {user.totpEnabledAt ? <span className="badge is-ok">On</span> : <span className="badge is-pending">Off</span>}
        </h2>
        {user.totpEnabledAt ? (
          <>
            <p>
              On since {fmt(user.totpEnabledAt)}. After your password, you&apos;ll be asked for the
              6-digit code from your authenticator app. You have{" "}
              <strong>{user.recoveryCodes.length}</strong> unused recovery code
              {user.recoveryCodes.length === 1 ? "" : "s"}.
            </p>
            {user.recoveryCodes.length <= 2 && (
              <p className="form-feedback is-error">Running low on recovery codes — make new ones below.</p>
            )}
            <details className="security-more">
              <summary>New recovery codes</summary>
              <RegenerateCodesForm />
            </details>
            <details className="security-more">
              <summary>Moving to a new phone? Turn 2-step login off, then set it up again</summary>
              <DisableTwoFactorForm />
            </details>
          </>
        ) : (
          setup && (
            <>
              <p>
                With 2-step login, someone who steals or guesses your password still can&apos;t get
                in without your phone. <strong>Required for every staff account.</strong>
              </p>
              <ol className="security-steps">
                <li>
                  Install an authenticator app: <strong>Google Authenticator</strong>, Microsoft
                  Authenticator or Authy (free).
                </li>
                <li>
                  In the app, tap <strong>+</strong> → <strong>Scan a QR code</strong>, and scan this:
                  <div className="security-qr">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={setup.qr} alt="QR code for your authenticator app" width={200} height={200} />
                    <div>
                      <p className="muted" style={{ margin: 0 }}>Can&apos;t scan? Enter this key instead:</p>
                      <code className="security-key">{setup.manual}</code>
                    </div>
                  </div>
                </li>
                <li>Type the 6-digit code the app shows:</li>
              </ol>
              <EnableTwoFactorForm sealed={setup.sealed} />
            </>
          )
        )}
      </div>

      <div className="panel">
        <h2>Password</h2>
        <ChangePasswordForm />
      </div>

      <div className="panel">
        <h2>Signed-in devices</h2>
        <p>
          Lost a laptop or signed in on someone else&apos;s computer? This signs out every other
          device. You stay signed in here.
        </p>
        <form action={signOutOtherDevices}>
          <ConfirmButton className="btn btn--sm btn--ghost" message="Sign out all other devices?">
            Sign out other devices
          </ConfirmButton>
        </form>
        {logins.length > 0 && (
          <>
            <h3 style={{ marginTop: 20, fontSize: "1rem" }}>Recent account activity</h3>
            <table className="admin-table">
              <tbody>
                {logins.map((l) => (
                  <tr key={l.id}>
                    <td>{fmt(l.createdAt)}</td>
                    <td>{l.action.replace(/-/g, " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </>
  );
}
