-- AlterTable
ALTER TABLE "public"."Product" ADD COLUMN     "brand" TEXT,
ADD COLUMN     "noSale" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "specs" TEXT;

