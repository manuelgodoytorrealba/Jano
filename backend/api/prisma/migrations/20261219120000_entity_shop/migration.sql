-- CreateEnum
CREATE TYPE "EntityShopStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'DISABLED');

-- CreateTable
CREATE TABLE "CommerceProvider" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommerceProvider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommercialOffer" (
    "id" TEXT NOT NULL,
    "titleEs" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "descriptionEs" TEXT,
    "descriptionEn" TEXT,
    "category" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "destinationUrl" TEXT NOT NULL,
    "affiliateUrl" TEXT,
    "externalId" TEXT,
    "imageUrl" TEXT,
    "price" DECIMAL(12,2),
    "currency" TEXT,
    "priceVerifiedAt" TIMESTAMP(3),
    "lastVerifiedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "status" "EntityShopStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommercialOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntityCommercialOffer" (
    "entityId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "association" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "EntityShopStatus" NOT NULL DEFAULT 'DRAFT',
    "relevanceNote" TEXT,

    CONSTRAINT "EntityCommercialOffer_pkey" PRIMARY KEY ("entityId","offerId")
);

-- CreateIndex
CREATE UNIQUE INDEX "CommerceProvider_domain_key" ON "CommerceProvider"("domain");

-- CreateIndex
CREATE INDEX "CommercialOffer_providerId_status_idx" ON "CommercialOffer"("providerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialOffer_providerId_externalId_key" ON "CommercialOffer"("providerId", "externalId");

-- CreateIndex
CREATE INDEX "EntityCommercialOffer_entityId_status_sortOrder_idx" ON "EntityCommercialOffer"("entityId", "status", "sortOrder");

-- CreateIndex
CREATE INDEX "EntityCommercialOffer_offerId_idx" ON "EntityCommercialOffer"("offerId");

-- AddForeignKey
ALTER TABLE "CommercialOffer" ADD CONSTRAINT "CommercialOffer_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "CommerceProvider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntityCommercialOffer" ADD CONSTRAINT "EntityCommercialOffer_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntityCommercialOffer" ADD CONSTRAINT "EntityCommercialOffer_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "CommercialOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
