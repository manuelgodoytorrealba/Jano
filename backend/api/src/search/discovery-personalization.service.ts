import { Injectable } from '@nestjs/common';
import { EntityStatus, UserDiscoverySignalKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { discoveryOrder } from '../entities/entity-feed-order';
import { SearchQueryRepository } from './search-query.repository';

type Profile = { expires: number; scores: Map<string, number> };

@Injectable()
export class DiscoveryPersonalizationService {
  // shortcut: snapshots live in one process for 30 minutes; use shared storage above 128 concurrent selections.
  private readonly profiles = new Map<string, Promise<Profile>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly queries: SearchQueryRepository,
  ) {}

  async order(items: { id: string; type: string }[], seed: string, userId?: string, locale = 'es') {
    const profile = userId ? await this.profile(userId, seed, locale) : null;
    return discoveryOrder(items, seed, profile?.scores ?? new Map());
  }

  private async profile(userId: string, seed: string, locale: string): Promise<Profile> {
    const key = JSON.stringify([userId, seed, locale]);
    const cached = this.profiles.get(key);
    if (cached && (await cached).expires > Date.now()) return cached;
    // Freeze interests during a visit so paging and going back preserve the same sequence.
    if (this.profiles.size >= 128) this.profiles.delete(this.profiles.keys().next().value!);
    const pending = this.buildProfile(userId, locale);
    this.profiles.set(key, pending);
    try {
      return await pending;
    } catch (error) {
      this.profiles.delete(key);
      throw error;
    }
  }

  private async buildProfile(userId: string, locale: string): Promise<Profile> {
    const since = new Date(Date.now() - 90 * 86400000);
    const [searches, visits, favorites] = await Promise.all([
      this.prisma.userDiscoverySignal.findMany({
        where: { userId, kind: 'SEARCH_SUBMITTED', createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      this.prisma.userDiscoverySignal.findMany({
        where: { userId, kind: 'ENTITY_VIEWED', createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: 24,
      }),
      this.prisma.savedEntity.findMany({
        where: { userId, entity: { status: EntityStatus.PUBLISHED } },
        orderBy: { createdAt: 'desc' },
        take: 24,
        select: { entityId: true },
      }),
    ]);
    const scores = new Map<string, number>();
    const add = (id: string, score: number) => scores.set(id, Math.max(scores.get(id) ?? 0, score));
    favorites.forEach((x) => add(x.entityId, 12));
    visits.forEach((x, i) => {
      if (x.entityId) add(x.entityId, 1.5 / (1 + i / 6));
    });
    for (const [i, signal] of searches.entries()) {
      const rows = await this.queries.search(signal.query, {
        limit: 6,
        types: [],
        kinds: [],
        locale,
        includeDrafts: false,
      });
      rows.forEach((row, rank) => add(row.id, (6 - rank * 0.5) / (1 + i / 3)));
    }
    if (scores.size) {
      const seeds = await this.prisma.entity.findMany({
        where: { id: { in: [...scores.keys()] }, status: EntityStatus.PUBLISHED },
        select: { id: true, tags: { where: { tag: { isActive: true } }, select: { tagId: true } } },
      });
      const seedIds = seeds.map((x) => x.id),
        publicIds = new Set(seedIds);
      for (const id of scores.keys()) if (!publicIds.has(id)) scores.delete(id);
      const relations = await this.prisma.relation.findMany({
        where: {
          status: 'PUBLISHED',
          from: { status: EntityStatus.PUBLISHED },
          to: { status: EntityStatus.PUBLISHED },
          OR: [{ fromId: { in: seedIds } }, { toId: { in: seedIds } }],
        },
        select: { fromId: true, toId: true },
      });
      const direct = new Map(scores);
      for (const r of relations) {
        if (direct.has(r.fromId)) add(r.toId, direct.get(r.fromId)! * 0.45);
        if (direct.has(r.toId)) add(r.fromId, direct.get(r.toId)! * 0.45);
      }
      const tagIds = [...new Set(seeds.flatMap((x) => x.tags.map((t) => t.tagId)))];
      if (tagIds.length) {
        const tagged = await this.prisma.entityTag.findMany({
          where: { tagId: { in: tagIds }, entity: { status: EntityStatus.PUBLISHED } },
          select: { entityId: true },
        });
        for (const tag of tagged) add(tag.entityId, 0.75);
      }
    }
    // Saved items teach affinity; discovery should lead beyond the saved drawer.
    favorites.forEach((favorite) => scores.delete(favorite.entityId));
    return { scores, expires: Date.now() + 30 * 60000 };
  }

  async recordView(userId: string, entityId: string) {
    const entity = await this.prisma.entity.findFirst({
      where: { id: entityId, status: EntityStatus.PUBLISHED },
      select: { id: true },
    });
    if (!entity) return;
    const recent = await this.prisma.userDiscoverySignal.findFirst({
      where: {
        userId,
        entityId,
        kind: UserDiscoverySignalKind.ENTITY_VIEWED,
        createdAt: { gte: new Date(Date.now() - 86400000) },
      },
    });
    if (!recent)
      await this.prisma.userDiscoverySignal.create({
        data: { userId, entityId, kind: UserDiscoverySignalKind.ENTITY_VIEWED },
      });
    await this.prisma.userDiscoverySignal.deleteMany({
      where: { userId, createdAt: { lt: new Date(Date.now() - 90 * 86400000) } },
    });
  }
}
