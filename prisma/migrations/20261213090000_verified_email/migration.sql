-- CreateTable
CREATE TABLE "public"."VerifiedEmail" (
    "email" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "via" TEXT,

    CONSTRAINT "VerifiedEmail_pkey" PRIMARY KEY ("email")
);

