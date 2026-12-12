import { redirect } from "next/navigation";
import { getPendingLogin, getSession } from "@/lib/auth";
import { VerifyCodeForm } from "@/components/forms/LoginForm";

export const metadata = { title: "Admin sign in — code" };
export const dynamic = "force-dynamic";

export default async function VerifyPage() {
  if (await getSession()) redirect("/admin");
  if (!(await getPendingLogin())) redirect("/admin/login");
  return (
    <div className="login-wrap">
      <VerifyCodeForm />
    </div>
  );
}
