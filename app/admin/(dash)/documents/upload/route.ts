import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSession, hasRole } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { DOC_MAX_BYTES, DOC_TYPES, docBytesMatch, docExt } from "@/lib/documents";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Public event documents (WRC downloads).
 *  - GET → { direct } — with Blob storage the browser uploads straight to it
 *    (no 4.5 MB request limit); locally the file is posted here.
 *  - POST multipart (local only) → saved to public/uploads/docs.
 *  - POST Blob client body → short-lived upload token for docs/<name>.
 *  - POST { register: { url, fileName } } → checks the uploaded file's first
 *    bytes match its type (deletes it if not) and returns its size.
 */
export async function GET() {
  const user = await getSession();
  if (!hasRole(user, "EDITOR")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  return NextResponse.json({ direct: !!process.env.BLOB_READ_WRITE_TOKEN });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!hasRole(user, "EDITOR")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const token = process.env.BLOB_READ_WRITE_TOKEN;

  if (!token) {
    if (process.env.NODE_ENV === "production" && process.env.VERCEL)
      return NextResponse.json({ error: "File storage is not configured." }, { status: 400 });
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return NextResponse.json({ error: "Couldn't read the upload." }, { status: 400 });
    }
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "No file" }, { status: 400 });
    const ext = docExt(file.name);
    if (!ext) return NextResponse.json({ error: "Upload a PDF, Word, PowerPoint or Excel file." }, { status: 400 });
    if (file.size > DOC_MAX_BYTES) return NextResponse.json({ error: "That file is over 25 MB." }, { status: 400 });
    const buf = Buffer.from(await file.arrayBuffer());
    if (!docBytesMatch(ext, buf)) return NextResponse.json({ error: `That doesn't look like a real ${ext.toUpperCase()} file.` }, { status: 400 });
    const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads", "docs");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), buf);
    await audit(user!.id, "upload", "EventDocument", name);
    return NextResponse.json({ url: `/uploads/docs/${name}`, fileName: file.name, fileSize: file.size });
  }

  let body: HandleUploadBody | { register?: { url?: string; fileName?: string } };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if ("register" in body && body.register) {
    const url = String(body.register.url ?? "");
    const fileName = String(body.register.fileName ?? "").slice(0, 200);
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return NextResponse.json({ error: "Bad file address." }, { status: 400 });
    }
    if (u.protocol !== "https:" || !u.hostname.endsWith(".public.blob.vercel-storage.com") || !u.pathname.startsWith("/docs/"))
      return NextResponse.json({ error: "That file isn't in our storage." }, { status: 400 });
    const { head, del } = await import("@vercel/blob");
    let size = 0;
    try {
      size = (await head(url, { token })).size;
    } catch {
      return NextResponse.json({ error: "Couldn't find the uploaded file." }, { status: 400 });
    }
    const ext = docExt(u.pathname) ?? "";
    const first = new Uint8Array(
      await fetch(url, { headers: { Range: "bytes=0-15" } }).then((r) => r.arrayBuffer()).catch(() => new ArrayBuffer(0)),
    );
    if (!ext || !docBytesMatch(ext, first)) {
      await del(url, { token }).catch(() => {});
      return NextResponse.json({ error: "That file doesn't match its type, so it was removed." }, { status: 400 });
    }
    await audit(user!.id, "upload", "EventDocument", u.pathname);
    return NextResponse.json({ url, fileName: fileName || u.pathname.split("/").pop(), fileSize: size });
  }

  try {
    const json = await handleUpload({
      body: body as HandleUploadBody,
      request: req,
      token,
      onBeforeGenerateToken: async (pathname) => {
        if (!/^docs\/[\w.-]+$/.test(pathname) || !docExt(pathname)) throw new Error("Upload a PDF, Word, PowerPoint or Excel file.");
        return { allowedContentTypes: DOC_TYPES, maximumSizeInBytes: DOC_MAX_BYTES, addRandomSuffix: true };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
