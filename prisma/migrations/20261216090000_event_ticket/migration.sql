-- CreateTable
CREATE TABLE "public"."EventTicket" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL DEFAULT 'wrc-2027',
    "group" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "covers" TEXT NOT NULL DEFAULT '',
    "waMessage" TEXT NOT NULL DEFAULT '',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventTicket_event_published_order_idx" ON "public"."EventTicket"("event", "published", "order");

