BEGIN;
CREATE TABLE "TestPurchase" (
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "versionId" INTEGER NOT NULL REFERENCES "PublicationVersion"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("userId","versionId")
);
CREATE INDEX "TestPurchase_versionId_idx" ON "TestPurchase"("versionId");

CREATE TABLE "TestSubscription" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
  "startedAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL CHECK ("endsAt">="startedAt")
);
COMMIT;
