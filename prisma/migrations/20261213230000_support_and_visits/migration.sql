-- AlterTable
ALTER TABLE "public"."Campaign" ADD COLUMN     "productName" TEXT,
ADD COLUMN     "productUrl" TEXT,
ADD COLUMN     "videoUrl" TEXT;

-- AlterTable
ALTER TABLE "public"."CommunityVisit" ADD COLUMN     "address" TEXT,
ADD COLUMN     "mapsUrl" TEXT,
ADD COLUMN     "websiteUrl" TEXT;

-- AlterTable
ALTER TABLE "public"."Donation" ADD COLUMN     "needItem" TEXT;

