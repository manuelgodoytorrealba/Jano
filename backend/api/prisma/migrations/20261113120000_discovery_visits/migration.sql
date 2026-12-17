ALTER TYPE "UserDiscoverySignalKind" ADD VALUE 'ENTITY_VIEWED';
ALTER TABLE "UserDiscoverySignal" ALTER COLUMN "query" SET DEFAULT '';
ALTER TABLE "UserDiscoverySignal" ADD COLUMN "entityId" TEXT;
CREATE INDEX "UserDiscoverySignal_entityId_idx" ON "UserDiscoverySignal"("entityId");
ALTER TABLE "UserDiscoverySignal" ADD CONSTRAINT "UserDiscoverySignal_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "Entity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
