import { redirect } from "next/navigation";
import { getSession, safeAdminNext } from "@/lib/auth";
import LoginForm from "@/components/forms/LoginForm";

export const metadata = { title: "Admin sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const user = await getSession();
  if (user) redirect(safeAdminNext(next));

  return (
    <div className="login-wrap">
      <LoginForm next={next} />
    </div>
  );
}
