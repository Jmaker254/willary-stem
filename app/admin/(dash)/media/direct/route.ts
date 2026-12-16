import { NextRequest, NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSession, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { IMAGE_TYPES, VIDEO_TYPES, MAX_DIRECT_VIDEO_BYTES, contentMatches, classify } from "@/lib/upload";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Big media files (videos) skip our server: Vercel functions only accept
 * ~4.5 MB request bodies, so the browser uploads straight to Vercel Blob.
 *  - GET  → { direct: boolean } — is Blob storage configured here?
 *  - POST with a Blob client body → hands out a short-lived upload token.
 *  - POST { register: { url, filename } } → checks the uploaded file really is
 *    a video/image (first bytes), then adds it to the media library.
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
  if (!token) return NextResponse.json({ error: "File storage is not configured." }, { status: 400 });

  let body: HandleUploadBody | { register?: { url?: string; filename?: string } };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if ("register" in body && body.register) {
    return register(String(body.register.url ?? ""), String(body.register.filename ?? ""), user!.id, token);
  }

  try {
    const json = await handleUpload({
      body: body as HandleUploadBody,
      request: req,
      token,
      onBeforeGenerateToken: async (pathname) => {
        if (!/^uploads\/[\w.-]+$/.test(pathname)) throw new Error("Bad file name.");
        return {
          allowedContentTypes: [...VIDEO_TYPES, ...IMAGE_TYPES.filter((t) => t !== "image/svg+xml")],
          maximumSizeInBytes: MAX_DIRECT_VIDEO_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

async function register(url: string, filename: string, userId: string, token: string) {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return NextResponse.json({ error: "Bad file address." }, { status: 400 });
  }
  if (u.protocol !== "https:" || !u.hostname.endsWith(".public.blob.vercel-storage.com") || !u.pathname.startsWith("/uploads/"))
    return NextResponse.json({ error: "That file isn't in our storage." }, { status: 400 });

  const { head, del } = await import("@vercel/blob");
  let info: Awaited<ReturnType<typeof head>>;
  try {
    info = await head(url, { token });
  } catch {
    return NextResponse.json({ error: "Couldn't find the uploaded file." }, { status: 400 });
  }
  const kind = classify(info.contentType);
  const first = await fetch(url, { headers: { Range: "bytes=0-63" } })
    .then((r) => r.arrayBuffer())
    .catch(() => new ArrayBuffer(0));
  const sniff = kind ? contentMatches(info.contentType, Buffer.from(first)) : "Unsupported file type.";
  if (sniff !== true) {
    await del(url, { token }).catch(() => {});
    return NextResponse.json({ error: sniff }, { status: 400 });
  }

  const asset = await prisma.mediaAsset.create({
    data: {
      url,
      type: kind!,
      filename: filename.slice(0, 200) || u.pathname.split("/").pop()!,
      mimeType: info.contentType,
      size: info.size,
      storage: "blob",
      uploadedById: userId,
    },
  });
  await audit(userId, "upload", "MediaAsset", asset.id);
  return NextResponse.json({ id: asset.id, url: asset.url, type: asset.type, filename: asset.filename });
}
