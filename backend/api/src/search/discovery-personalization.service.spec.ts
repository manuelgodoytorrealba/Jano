import { DiscoveryPersonalizationService } from './discovery-personalization.service';
import { PrismaService } from '../prisma/prisma.service';
import { SearchQueryRepository } from './search-query.repository';

describe('home personalization', () => {
  const items = Array.from({ length: 40 }, (_, i) => ({
    id: `item-${i}`,
    type: i % 2 ? 'ARTWORK' : 'FASHION_PIECE',
  }));
  function database() {
    return {
      userDiscoverySignal: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      savedEntity: { findMany: jest.fn(async () => [{ entityId: 'item-30' }]) },
      entity: {
        findMany: jest.fn(async () => [{ id: 'item-30', tags: [] }]),
        findFirst: jest.fn().mockResolvedValue({ id: 'item-30' }),
      },
      relation: { findMany: jest.fn().mockResolvedValue([{ fromId: 'item-30', toId: 'item-31' }]) },
      entityTag: { findMany: jest.fn().mockResolvedValue([]) },
    };
  }
  let prisma: ReturnType<typeof database>;
  let queries: { search: jest.Mock };
  let service: DiscoveryPersonalizationService;
  beforeEach(() => {
    prisma = database();
    queries = { search: jest.fn().mockResolvedValue([]) };
    service = new DiscoveryPersonalizationService(
      prisma as unknown as PrismaService,
      queries as unknown as SearchQueryRepository,
    );
  });

  it('uses favorites to discover connections without dropping saved items or the rest', async () => {
    const ordered = await service.order(items, 'first', 'user-a');
    const profile = await service['profile']('user-a', 'first', 'es');
    expect(profile.scores.has('item-30')).toBe(false);
    expect(profile.scores.get('item-31')).toBeGreaterThan(0);
    expect(ordered).toContain('item-30');
    expect(new Set(ordered).size).toBe(40);
    expect(prisma.savedEntity.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-a', entity: { status: 'PUBLISHED' } } }),
    );
    expect(prisma.relation.findMany.mock.calls[0][0].where).toMatchObject({
      status: 'PUBLISHED',
      from: { status: 'PUBLISHED' },
      to: { status: 'PUBLISHED' },
    });
  });

  it('freezes interests for paging, renews on shuffle and isolates users', async () => {
    const first = await service.order(items, 'visit', 'user-a');
    prisma.savedEntity.findMany.mockResolvedValue([{ entityId: 'item-10' }]);
    prisma.entity.findMany.mockResolvedValue([{ id: 'item-10', tags: [] }]);
    expect(await service.order(items, 'visit', 'user-a')).toEqual(first);
    expect(await service.order(items, 'new-visit', 'user-a')).not.toEqual(first);
    await service.order(items, 'visit', 'user-b');
    expect(prisma.savedEntity.findMany).toHaveBeenCalledTimes(3);
  });

  it('uses recent searches and weaker visits with the existing public search engine', async () => {
    prisma.savedEntity.findMany.mockResolvedValue([]);
    prisma.userDiscoverySignal.findMany.mockImplementation(
      async ({ where }: { where: { kind: string } }) =>
        where.kind === 'SEARCH_SUBMITTED' ? [{ query: 'architecture' }] : [{ entityId: 'item-20' }],
    );
    queries.search.mockResolvedValue([{ id: 'item-10' }]);
    prisma.entity.findMany.mockResolvedValue([
      { id: 'item-10', tags: [] },
      { id: 'item-20', tags: [] },
    ]);
    const ordered = await service.order(items, 'signals', 'user-a');
    const profile = await service['profile']('user-a', 'signals', 'es');
    expect(profile.scores.get('item-10')).toBeGreaterThan(profile.scores.get('item-20')!);
    expect(ordered).toHaveLength(items.length);
    expect(queries.search).toHaveBeenCalledWith(
      'architecture',
      expect.objectContaining({ includeDrafts: false }),
    );
  });

  it('does not read account history anonymously and never includes IDs outside the selected candidates', async () => {
    await service.order(items, 'anon');
    expect(prisma.savedEntity.findMany).not.toHaveBeenCalled();
    const subset = items.filter((x) => x.type === 'FASHION_PIECE');
    const result = await service.order(subset, 'selected', 'user-a');
    expect(result).toHaveLength(subset.length);
    expect(result.every((id) => subset.some((x) => x.id === id))).toBe(true);
  });

  it('deduplicates visits and ignores nonpublic or nonexistent entities', async () => {
    await service.recordView('user-a', 'item-30');
    expect(prisma.userDiscoverySignal.create).toHaveBeenCalledWith({
      data: { userId: 'user-a', entityId: 'item-30', kind: 'ENTITY_VIEWED' },
    });
    prisma.userDiscoverySignal.create.mockClear();
    prisma.userDiscoverySignal.findFirst.mockResolvedValue({ id: 'already-viewed' });
    await service.recordView('user-a', 'item-30');
    expect(prisma.userDiscoverySignal.create).not.toHaveBeenCalled();
    prisma.entity.findFirst.mockResolvedValue(null);
    await service.recordView('user-a', 'private');
    expect(prisma.userDiscoverySignal.create).not.toHaveBeenCalled();
  });
});
