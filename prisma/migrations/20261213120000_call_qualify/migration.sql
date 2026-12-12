-- CreateEnum
CREATE TYPE "public"."LeadTier" AS ENUM ('HOT', 'WARM', 'COLD');

-- AlterTable
ALTER TABLE "public"."CallRequest" ADD COLUMN     "confirmTokenHash" TEXT,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "emailConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "feeAnswer" TEXT,
ADD COLUMN     "fillSeconds" INTEGER,
ADD COLUMN     "score" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "scoreReasons" JSONB,
ADD COLUMN     "slotAt" TIMESTAMP(3),
ADD COLUMN     "startWhen" TEXT,
ADD COLUMN     "tier" "public"."LeadTier" NOT NULL DEFAULT 'WARM',
ADD COLUMN     "timeZone" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "CallRequest_confirmTokenHash_key" ON "public"."CallRequest"("confirmTokenHash");

-- CreateIndex
CREATE INDEX "CallRequest_slotAt_idx" ON "public"."CallRequest"("slotAt");

