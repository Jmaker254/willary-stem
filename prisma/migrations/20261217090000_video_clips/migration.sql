-- AlterTable
ALTER TABLE "public"."Cohort" ADD COLUMN     "introFullUrl" TEXT,
ADD COLUMN     "introPosterUrl" TEXT,
ADD COLUMN     "introVideoUrl" TEXT;

-- CreateTable
CREATE TABLE "public"."VideoClip" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "videoUrl" TEXT NOT NULL,
    "posterUrl" TEXT,
    "fullUrl" TEXT,
    "pages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "published" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VideoClip_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VideoClip_published_order_idx" ON "public"."VideoClip"("published", "order");

