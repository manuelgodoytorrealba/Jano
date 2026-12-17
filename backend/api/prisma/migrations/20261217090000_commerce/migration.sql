-- CreateTable
CREATE TABLE "CommerceCustomer" (
    "id" TEXT NOT NULL,
    "realm" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stripeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommerceCustomer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommerceOrder" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "versionId" INTEGER,
    "priceId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "locale" TEXT NOT NULL,
    "terms" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reservation" TEXT,
    "sessionId" TEXT,
    "subscriptionId" TEXT,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "paidUntil" TIMESTAMP(3),
    "cancelling" BOOLEAN NOT NULL DEFAULT false,
    "syncedAt" TIMESTAMP(3),

    CONSTRAINT "CommerceOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommercePayment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "receipt" TEXT,
    "invoice" TEXT,
    "gross" INTEGER NOT NULL,
    "tax" INTEGER,
    "fees" INTEGER,
    "refunded" INTEGER NOT NULL,
    "disputed" BOOLEAN NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3),

    CONSTRAINT "CommercePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommerceEvent" (
    "id" TEXT NOT NULL,
    "realm" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "stripeCustomer" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttempt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "error" TEXT,

    CONSTRAINT "CommerceEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommerceNotice" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "retryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommerceNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommerceAudit" (
    "id" TEXT NOT NULL,
    "realm" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommerceAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommerceMetric" (
    "id" TEXT NOT NULL,
    "realm" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommerceMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffiliateLink" (
    "slug" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "es" TEXT NOT NULL,
    "en" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AffiliateLink_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE UNIQUE INDEX "CommerceCustomer_stripeId_key" ON "CommerceCustomer"("stripeId");

-- CreateIndex
CREATE UNIQUE INDEX "CommerceCustomer_realm_userId_key" ON "CommerceCustomer"("realm", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "CommerceOrder_reservation_key" ON "CommerceOrder"("reservation");

-- CreateIndex
CREATE UNIQUE INDEX "CommerceOrder_sessionId_key" ON "CommerceOrder"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "CommerceOrder_subscriptionId_key" ON "CommerceOrder"("subscriptionId");

-- CreateIndex
CREATE INDEX "CommerceOrder_customerId_kind_state_idx" ON "CommerceOrder"("customerId", "kind", "state");

-- CreateIndex
CREATE INDEX "CommerceOrder_syncedAt_idx" ON "CommerceOrder"("syncedAt");

-- CreateIndex
CREATE INDEX "CommercePayment_orderId_idx" ON "CommercePayment"("orderId");

-- CreateIndex
CREATE INDEX "CommerceEvent_realm_processedAt_nextAttempt_idx" ON "CommerceEvent"("realm", "processedAt", "nextAttempt");

-- CreateIndex
CREATE INDEX "CommerceNotice_sentAt_retryAt_idx" ON "CommerceNotice"("sentAt", "retryAt");

-- CreateIndex
CREATE INDEX "CommerceMetric_realm_name_idx" ON "CommerceMetric"("realm", "name");

-- AddForeignKey
ALTER TABLE "CommerceCustomer" ADD CONSTRAINT "CommerceCustomer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommerceOrder" ADD CONSTRAINT "CommerceOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CommerceCustomer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommerceOrder" ADD CONSTRAINT "CommerceOrder_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "PublicationVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercePayment" ADD CONSTRAINT "CommercePayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "CommerceOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommerceNotice" ADD CONSTRAINT "CommerceNotice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "CommerceOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

