import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { commerceSettings, prices } from './catalog';

export async function rights(db: Prisma.TransactionClient, userId?: string) {
  const { realm } = commerceSettings();
  const orders = userId
    ? await db.commerceOrder.findMany({
        where: { customer: { userId, realm }, state: 'paid' },
        select: { kind: true, versionId: true, paidUntil: true },
      })
    : [];
  return {
    activeUntil:
      orders.find((o) => o.kind === 'membership' && o.paidUntil && o.paidUntil > new Date())
        ?.paidUntil ?? null,
    owns: (id: number) => orders.some((o) => o.kind === 'edition' && o.versionId === id),
  };
}

export function offer(
  versionId: number | null,
  access: Awaited<ReturnType<typeof rights>>,
  authenticated: boolean,
) {
  const owned = versionId !== null && access.owns(versionId);
  const { sales, production, terms, legal } = commerceSettings();
  return {
    ...prices,
    terms,
    legal,
    versionId,
    authenticated,
    enabled: sales,
    sandbox: !production,
    owned,
    locked: !owned && !access.activeUntil,
    activeUntil: access.activeUntil,
  };
}

export async function addWithinLimit<T>(
  db: PrismaService,
  userId: string,
  key: 'collections' | 'saves',
  add: (tx: Prisma.TransactionClient) => Promise<T>,
  researchId?: string,
) {
  const limit = commerceSettings()[key];
  if (limit === null) return add(db);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    if (!(await rights(tx, userId)).activeUntil) {
      if (
        researchId &&
        (await tx.savedResearchPublication.findUnique({
          where: { userId_researchId: { userId, researchId } },
        }))
      )
        return add(tx);
      const where = { userId };
      const count =
        key === 'collections'
          ? await tx.collection.count({ where })
          : (await tx.savedEntity.count({ where })) +
            (await tx.savedResearchPublication.count({ where }));
      if (count >= limit) throw new ForbiddenException('FREE_LIMIT');
    }
    return add(tx);
  });
}
