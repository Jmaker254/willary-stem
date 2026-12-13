-- AlterTable
ALTER TABLE "public"."Device" ADD COLUMN     "appliedVersion" INTEGER,
ADD COLUMN     "config" JSONB,
ADD COLUMN     "configVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "firmware" TEXT,
ADD COLUMN     "relayActual" TEXT,
ADD COLUMN     "relayWanted" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "watchedAt" TIMESTAMP(3);

