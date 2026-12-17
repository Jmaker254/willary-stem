import { NextRequest, NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Download a certificate / CV sent with an application (admins only). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  const user = await getSession();
  if (!hasRole(user, "EDITOR")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const { fileId } = await params;
  const f = await prisma.applicationFile.findUnique({ where: { id: fileId } });
  if (!f) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const name = f.fileName.replace(/[^\w.() -]+/g, "_");
  return new NextResponse(new Uint8Array(f.data), {
    headers: {
      "content-type": f.mimeType,
      "content-length": String(f.size),
      // PDFs and photos open in the browser; Word files download. The type was
      // checked from the file bytes on upload, so it can never be served as a page.
      "content-disposition": `${/^(application\/pdf|image\/)/.test(f.mimeType) ? "inline" : "attachment"}; filename="${name}"`,
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}
