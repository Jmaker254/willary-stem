-- AlterTable
ALTER TABLE "public"."Campaign" ADD COLUMN     "needs" TEXT[] DEFAULT ARRAY[]::TEXT[];

