-- AlterEnum
ALTER TYPE "public"."SubmissionType" ADD VALUE 'WRC_SCHOOL';

-- CreateTable
CREATE TABLE "public"."EventDocument" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL DEFAULT 'wrc-2027',
    "section" TEXT NOT NULL DEFAULT 'schools',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "fileUrl" TEXT,
    "fileName" TEXT,
    "fileSize" INTEGER,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventDocument_event_published_order_idx" ON "public"."EventDocument"("event", "published", "order");

