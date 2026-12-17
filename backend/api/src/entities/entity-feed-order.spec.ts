import 'reflect-metadata';
import { discoveryOrder, feedOrder } from './entity-feed-order';
import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ListEntitiesQuery } from './dto/list-entities.query';

describe('discovery feed ordering', () => {
  const ids = Array.from({ length: 80 }, (_, i) => `entity-${i}`);

  it('keeps the order stable across pages and database input order', () => {
    const ordered = feedOrder(ids, 'visit-one');
    expect(feedOrder([...ids].reverse(), 'visit-one')).toEqual(ordered);
    expect(new Set([...ordered.slice(0, 24), ...ordered.slice(24, 48)]).size).toBe(48);
    expect([...ordered].sort()).toEqual([...ids].sort());
  });

  it('renews the first selection with a new seed', () => {
    expect(feedOrder(ids, 'visit-two').slice(0, 24)).not.toEqual(
      feedOrder(ids, 'visit-one').slice(0, 24),
    );
    expect(feedOrder([], 'empty')).toEqual([]);
  });

  it('mixes affinity with discovery and still covers the entire selected catalogue once', () => {
    const items = ids.map((id, i) => ({ id, type: i % 2 ? 'CONCEPT' : 'FASHION_PIECE' }));
    const scores = new Map(ids.slice(0, 12).map((id, i) => [id, 12 - i]));
    const ordered = discoveryOrder(items, 'visit', scores);
    const starts = Array.from(
      { length: 30 },
      (_, i) => discoveryOrder(items, `shuffle-${i}`, scores)[0],
    );
    expect(new Set(starts).size).toBeGreaterThan(5);
    expect(starts.filter((id) => scores.has(id)).length).toBeGreaterThan(15);
    expect(ordered).toHaveLength(ids.length);
    expect(new Set(ordered).size).toBe(ids.length);
    expect([...ordered].sort()).toEqual([...ids].sort());
    expect(discoveryOrder([...items].reverse(), 'visit', scores)).toEqual(ordered);
  });

  it('balances types for a newcomer and validates custom type selections including none', () => {
    const items = ids.map((id, i) => ({ id, type: i < 78 ? 'ARTWORK' : 'CUSTOM_TYPE' }));
    const result = discoveryOrder(items, 'new', new Map());
    expect(
      result
        .slice(0, 2)
        .map((id) => items.find((x) => x.id === id)!.type)
        .sort(),
    ).toEqual(['ARTWORK', 'CUSTOM_TYPE']);
    for (const types of ['ARTWORK,FASHION_PIECE', '', ['CONCEPT']])
      expect(validateSync(plainToInstance(ListEntitiesQuery, { types }))).toEqual([]);
    expect(
      validateSync(plainToInstance(ListEntitiesQuery, { types: 'invalid/route' })).length,
    ).toBeGreaterThan(0);
  });

  it('rejects malformed or oversized seeds at the API boundary', () => {
    for (const seed of ['../unsafe', 'a'.repeat(65)]) {
      expect(
        validateSync(plainToInstance(ListEntitiesQuery, { seed })).some(
          (error) => error.property === 'seed',
        ),
      ).toBe(true);
    }
    expect(validateSync(plainToInstance(ListEntitiesQuery, { seed: 'valid-seed-1' }))).toEqual([]);
  });
});
