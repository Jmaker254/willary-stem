import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uploadStore } from "@/lib/resource-files";
import ResourceForm from "@/components/admin/ResourceForm";

export const metadata = { title: "Add class material" };
export const dynamic = "force-dynamic";

export default async function NewResourcePage({ searchParams }: { searchParams: Promise<{ cohort?: string }> }) {
  await requireUser("EDITOR");
  const sp = await searchParams;
  const cohorts = await prisma.cohort.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, status: true },
  });
  return (
    <>
      <p><Link href="/admin/resources">← Class materials</Link></p>
      <h1>Add class material</h1>
      <div className="panel">
        <ResourceForm
          store={uploadStore()}
          cohorts={cohorts}
          initial={{
            id: null,
            title: "",
            description: "",
            kind: "FILE",
            url: "",
            githubRepo: "",
            order: 0,
            published: true,
            watermark: true,
            fileName: null,
            fileSize: null,
            cohortIds: sp.cohort ? [sp.cohort] : [],
          }}
        />
      </div>
    </>
  );
}
