-- CreateEnum
CREATE TYPE "public"."OpeningKind" AS ENUM ('VOLUNTEER', 'PAID', 'TASK');

-- CreateEnum
CREATE TYPE "public"."CertRequirement" AS ENUM ('NONE', 'OPTIONAL', 'REQUIRED');

-- CreateEnum
CREATE TYPE "public"."ApplicationStatus" AS ENUM ('NEW', 'SHORTLISTED', 'ACCEPTED', 'REJECTED', 'SPAM');

-- CreateTable
CREATE TABLE "public"."Opening" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "public"."OpeningKind" NOT NULL DEFAULT 'VOLUNTEER',
    "summary" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "location" TEXT,
    "commitment" TEXT,
    "pay" TEXT,
    "certification" "public"."CertRequirement" NOT NULL DEFAULT 'NONE',
    "certNote" TEXT,
    "closesText" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "published" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Opening_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Application" (
    "id" TEXT NOT NULL,
    "openingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "institution" TEXT,
    "field" TEXT,
    "skills" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "availability" TEXT,
    "link" TEXT,
    "status" "public"."ApplicationStatus" NOT NULL DEFAULT 'NEW',
    "spamReason" TEXT,
    "decidedAt" TIMESTAMP(3),
    "notifiedAt" TIMESTAMP(3),
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ApplicationFile" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Opening_slug_key" ON "public"."Opening"("slug");

-- CreateIndex
CREATE INDEX "Opening_published_status_order_idx" ON "public"."Opening"("published", "status", "order");

-- CreateIndex
CREATE INDEX "Application_openingId_status_idx" ON "public"."Application"("openingId", "status");

-- CreateIndex
CREATE INDEX "Application_status_createdAt_idx" ON "public"."Application"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ApplicationFile_applicationId_idx" ON "public"."ApplicationFile"("applicationId");

-- AddForeignKey
ALTER TABLE "public"."Application" ADD CONSTRAINT "Application_openingId_fkey" FOREIGN KEY ("openingId") REFERENCES "public"."Opening"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ApplicationFile" ADD CONSTRAINT "ApplicationFile_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "public"."Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

