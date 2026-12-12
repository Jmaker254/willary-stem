-- CreateEnum
CREATE TYPE "public"."CallMode" AS ENUM ('ZOOM', 'PHONE', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "public"."CallStatus" AS ENUM ('NEW', 'SCHEDULED', 'DONE', 'CANCELLED');

-- CreateTable
CREATE TABLE "public"."CallRequest" (
    "id" TEXT NOT NULL,
    "publicRef" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "learnerName" TEXT,
    "learnerAge" TEXT,
    "interest" TEXT NOT NULL,
    "mode" "public"."CallMode" NOT NULL DEFAULT 'ZOOM',
    "preferredDate" TIMESTAMP(3),
    "preferredTime" TEXT,
    "notes" TEXT,
    "status" "public"."CallStatus" NOT NULL DEFAULT 'NEW',
    "scheduledAt" TIMESTAMP(3),
    "meetingLink" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CallRequest_publicRef_key" ON "public"."CallRequest"("publicRef");

-- CreateIndex
CREATE INDEX "CallRequest_status_createdAt_idx" ON "public"."CallRequest"("status", "createdAt");

