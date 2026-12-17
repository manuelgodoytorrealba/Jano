import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { prices as testPrices } from '../commerce/catalog';
export { testPrices };
const samples = new Map([
  ['dt26-research-dante-madrid', 'pilot.dante'],
  ['mw26-research-moda-masculina', 'pilot.atlas'],
]);

export function testCheckoutEnabled(projectId: string) {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.JANO_STRIPE !== 'true' &&
    (!process.env.JANO_REALM || process.env.JANO_REALM === 'development') &&
    process.env.JANO_TEST_CHECKOUT === 'true' &&
    samples.has(projectId)
  );
}

export function monthEnd(start: Date) {
  const next = new Date(start);
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + 2, 0);
  next.setUTCDate(Math.min(start.getUTCDate(), next.getUTCDate()));
  return next;
}

export type CheckoutAction = 'purchase' | 'subscribe' | 'cancel';

export async function testAccess(db: Prisma.TransactionClient, projectId: string, userId?: string) {
  if (!testCheckoutEnabled(projectId)) return null;
  const account = userId
    ? await db.user.findUnique({
        where: { id: userId },
        select: {
          testPurchases: {
            where: { version: { projectId } },
            orderBy: { versionId: 'desc' },
            take: 1,
            select: { versionId: true },
          },
          testSubscription: { select: { endsAt: true } },
        },
      })
    : null;
  const subscription = account?.testSubscription;
  const activeUntil = subscription && subscription.endsAt > new Date() ? subscription.endsAt : null;
  return {
    ...testPrices,
    descriptionKey: samples.get(projectId),
    authenticated: !!account,
    ownedVersion: account?.testPurchases[0]?.versionId ?? null,
    activeUntil,
  };
}

export async function applyTestCheckout(
  db: Prisma.TransactionClient,
  userId: string,
  projectId: string,
  action: CheckoutAction,
  versionId: number,
) {
  if (!testCheckoutEnabled(projectId)) throw new NotFoundException();
  const version = await db.publicationVersion.findFirst({
    where: { projectId, project: { status: 'PUBLISHED' } },
    orderBy: { id: 'desc' },
    select: { id: true },
  });
  if (!version) throw new NotFoundException();
  const now = new Date();
  if (action === 'cancel') {
    await db.testSubscription.updateMany({
      where: { userId, endsAt: { gt: now } },
      data: { endsAt: now },
    });
    return;
  }
  if (action === 'purchase') {
    if (version.id !== versionId) throw new ConflictException('Edition changed');
    await db.testPurchase.upsert({
      where: { userId_versionId: { userId, versionId } },
      create: { userId, versionId, amountCents: testPrices.purchaseCents },
      update: {},
    });
    return;
  }
  if (action !== 'subscribe') throw new NotFoundException();
  // Retrying the same action never extends an active simulated period.
  const period = { amountCents: testPrices.monthlyCents, startedAt: now, endsAt: monthEnd(now) };
  await db.testSubscription.createMany({ data: [{ userId, ...period }], skipDuplicates: true });
  await db.testSubscription.updateMany({ where: { userId, endsAt: { lte: now } }, data: period });
}
