-- CreateEnum
CREATE TYPE "public"."ResourceKind" AS ENUM ('FILE', 'LINK', 'VIDEO', 'GITHUB');

-- CreateEnum
CREATE TYPE "public"."GithubInviteStatus" AS ENUM ('PENDING', 'INVITED', 'FAILED', 'REMOVED');

-- AlterTable
ALTER TABLE "public"."CohortBooking" ADD COLUMN     "memberId" TEXT;

-- AlterTable
ALTER TABLE "public"."Member" ADD COLUMN     "githubUsername" TEXT;

-- CreateTable
CREATE TABLE "public"."Resource" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "kind" "public"."ResourceKind" NOT NULL DEFAULT 'FILE',
    "fileKey" TEXT,
    "fileStore" TEXT,
    "fileName" TEXT,
    "fileType" TEXT,
    "fileSize" INTEGER,
    "watermark" BOOLEAN NOT NULL DEFAULT true,
    "url" TEXT,
    "githubRepo" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ResourceView" (
    "id" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."GithubInvite" (
    "id" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "status" "public"."GithubInviteStatus" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "invitedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GithubInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."_CohortToResource" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_CohortToResource_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "Resource_published_order_idx" ON "public"."Resource"("published", "order");

-- CreateIndex
CREATE INDEX "ResourceView_resourceId_createdAt_idx" ON "public"."ResourceView"("resourceId", "createdAt");

-- CreateIndex
CREATE INDEX "ResourceView_memberId_idx" ON "public"."ResourceView"("memberId");

-- CreateIndex
CREATE INDEX "GithubInvite_status_idx" ON "public"."GithubInvite"("status");

-- CreateIndex
CREATE UNIQUE INDEX "GithubInvite_resourceId_memberId_key" ON "public"."GithubInvite"("resourceId", "memberId");

-- CreateIndex
CREATE INDEX "_CohortToResource_B_index" ON "public"."_CohortToResource"("B");

-- CreateIndex
CREATE INDEX "CohortBooking_memberId_status_idx" ON "public"."CohortBooking"("memberId", "status");

-- AddForeignKey
ALTER TABLE "public"."CohortBooking" ADD CONSTRAINT "CohortBooking_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "public"."Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ResourceView" ADD CONSTRAINT "ResourceView_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "public"."Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ResourceView" ADD CONSTRAINT "ResourceView_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "public"."Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GithubInvite" ADD CONSTRAINT "GithubInvite_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "public"."Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."GithubInvite" ADD CONSTRAINT "GithubInvite_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "public"."Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."_CohortToResource" ADD CONSTRAINT "_CohortToResource_A_fkey" FOREIGN KEY ("A") REFERENCES "public"."Cohort"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."_CohortToResource" ADD CONSTRAINT "_CohortToResource_B_fkey" FOREIGN KEY ("B") REFERENCES "public"."Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

