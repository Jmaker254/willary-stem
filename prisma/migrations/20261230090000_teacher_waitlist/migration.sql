-- CreateEnum
CREATE TYPE "public"."WaitlistStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'SPAM');

-- CreateTable
CREATE TABLE "public"."TeacherWaitlist" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL DEFAULT 'wrc-2027',
    "status" "public"."WaitlistStatus" NOT NULL DEFAULT 'PENDING',
    "name" TEXT NOT NULL,
    "school" TEXT NOT NULL,
    "location" TEXT,
    "role" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "learners" INTEGER,
    "message" TEXT NOT NULL DEFAULT '',
    "schoolChecked" BOOLEAN NOT NULL DEFAULT false,
    "phoneChecked" BOOLEAN NOT NULL DEFAULT false,
    "callNotes" TEXT NOT NULL DEFAULT '',
    "spamReason" TEXT,
    "decidedAt" TIMESTAMP(3),
    "notifiedAt" TIMESTAMP(3),
    "invitedAt" TIMESTAMP(3),
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherWaitlist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeacherWaitlist_event_status_idx" ON "public"."TeacherWaitlist"("event", "status");

-- CreateIndex
CREATE INDEX "TeacherWaitlist_email_idx" ON "public"."TeacherWaitlist"("email");

-- CreateIndex
CREATE INDEX "TeacherWaitlist_createdAt_idx" ON "public"."TeacherWaitlist"("createdAt");

