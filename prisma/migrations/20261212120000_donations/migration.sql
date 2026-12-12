-- CreateEnum
CREATE TYPE "public"."CampaignStatus" AS ENUM ('ACTIVE', 'FUNDED', 'CLOSED');

-- CreateEnum
CREATE TYPE "public"."DonationMethod" AS ENUM ('MPESA', 'PAYPAL', 'BANK', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."DonationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateTable
CREATE TABLE "public"."Campaign" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "body" TEXT,
    "imageUrl" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "goalKes" INTEGER NOT NULL,
    "offlineRaisedKes" INTEGER NOT NULL DEFAULT 0,
    "status" "public"."CampaignStatus" NOT NULL DEFAULT 'ACTIVE',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Donation" (
    "id" TEXT NOT NULL,
    "publicRef" TEXT NOT NULL,
    "campaignId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT,
    "method" "public"."DonationMethod" NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'KES',
    "amountKes" INTEGER,
    "mpesaCode" TEXT,
    "mpesaMessage" TEXT,
    "reference" TEXT,
    "paidAt" TIMESTAMP(3),
    "status" "public"."DonationStatus" NOT NULL DEFAULT 'PENDING',
    "adminNote" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Donation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_slug_key" ON "public"."Campaign"("slug");

-- CreateIndex
CREATE INDEX "Campaign_published_order_idx" ON "public"."Campaign"("published", "order");

-- CreateIndex
CREATE UNIQUE INDEX "Donation_publicRef_key" ON "public"."Donation"("publicRef");

-- CreateIndex
CREATE INDEX "Donation_status_createdAt_idx" ON "public"."Donation"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Donation_campaignId_status_idx" ON "public"."Donation"("campaignId", "status");

-- CreateIndex
CREATE INDEX "Donation_mpesaCode_idx" ON "public"."Donation"("mpesaCode");

-- AddForeignKey
ALTER TABLE "public"."Donation" ADD CONSTRAINT "Donation_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "public"."Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

