-- CreateEnum
CREATE TYPE "public"."MetricState" AS ENUM ('OK', 'LOW', 'HIGH');

-- CreateTable
CREATE TABLE "public"."IotClient" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "phone" TEXT,
    "alertEmails" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IotClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."IotAccess" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "alerts" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IotAccess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Device" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "deviceKey" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "intervalSec" INTEGER NOT NULL DEFAULT 60,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastSeenAt" TIMESTAMP(3),
    "lastIp" TEXT,
    "offlineAlerted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."DeviceMetric" (
    "id" SERIAL NOT NULL,
    "deviceId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "decimals" INTEGER NOT NULL DEFAULT 1,
    "alertMin" DOUBLE PRECISION,
    "alertMax" DOUBLE PRECISION,
    "state" "public"."MetricState" NOT NULL DEFAULT 'OK',
    "lastAlertAt" TIMESTAMP(3),
    "lastValue" DOUBLE PRECISION,
    "lastAt" TIMESTAMP(3),
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DeviceMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Reading" (
    "id" BIGSERIAL NOT NULL,
    "metricId" INTEGER NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Reading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ReadingHourly" (
    "metricId" INTEGER NOT NULL,
    "hour" TIMESTAMP(3) NOT NULL,
    "sum" DOUBLE PRECISION NOT NULL,
    "count" INTEGER NOT NULL,
    "min" DOUBLE PRECISION NOT NULL,
    "max" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "ReadingHourly_pkey" PRIMARY KEY ("metricId","hour")
);

-- CreateIndex
CREATE INDEX "IotAccess_memberId_idx" ON "public"."IotAccess"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "IotAccess_clientId_memberId_key" ON "public"."IotAccess"("clientId", "memberId");

-- CreateIndex
CREATE UNIQUE INDEX "Device_deviceKey_key" ON "public"."Device"("deviceKey");

-- CreateIndex
CREATE INDEX "Device_clientId_idx" ON "public"."Device"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceMetric_deviceId_key_key" ON "public"."DeviceMetric"("deviceId", "key");

-- CreateIndex
CREATE INDEX "Reading_metricId_ts_idx" ON "public"."Reading"("metricId", "ts");

-- CreateIndex
CREATE INDEX "Reading_ts_idx" ON "public"."Reading"("ts");

-- AddForeignKey
ALTER TABLE "public"."IotAccess" ADD CONSTRAINT "IotAccess_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."IotClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."IotAccess" ADD CONSTRAINT "IotAccess_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "public"."Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Device" ADD CONSTRAINT "Device_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."IotClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DeviceMetric" ADD CONSTRAINT "DeviceMetric_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "public"."Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Reading" ADD CONSTRAINT "Reading_metricId_fkey" FOREIGN KEY ("metricId") REFERENCES "public"."DeviceMetric"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ReadingHourly" ADD CONSTRAINT "ReadingHourly_metricId_fkey" FOREIGN KEY ("metricId") REFERENCES "public"."DeviceMetric"("id") ON DELETE CASCADE ON UPDATE CASCADE;

