-- AlterTable
ALTER TABLE "CommerceOrder" ADD COLUMN     "nextSync" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "syncFailed" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "EditorialAlert" (
    "realm" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastEdition" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "nextCheck" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EditorialAlert_pkey" PRIMARY KEY ("realm","userId")
);

-- CreateIndex
CREATE INDEX "EditorialAlert_realm_enabled_nextCheck_idx" ON "EditorialAlert"("realm", "enabled", "nextCheck");

-- CreateIndex
CREATE INDEX "CommerceOrder_nextSync_idx" ON "CommerceOrder"("nextSync");

-- AddForeignKey
ALTER TABLE "EditorialAlert" ADD CONSTRAINT "EditorialAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

