import { createHash } from 'node:crypto';

export function feedOrder(ids: string[], seed: string): string[] {
  return ids
    .map((id) => ({ id, rank: createHash('sha256').update(`${seed}:${id}`).digest('hex') }))
    .sort((a, b) => a.rank.localeCompare(b.rank) || a.id.localeCompare(b.id))
    .map(({ id }) => id);
}

export function discoveryOrder(
  items: { id: string; type: string }[],
  seed: string,
  scores: Map<string, number>,
): string[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const shuffled = feedOrder([...byId.keys()], seed);
  const buckets = new Map<string, string[]>();
  for (const id of shuffled) {
    const type = byId.get(id)!.type;
    if (!buckets.has(type)) buckets.set(type, []);
    buckets.get(type)!.push(id);
  }
  const explore: string[] = [];
  for (let index = 0; explore.length < shuffled.length; index++)
    for (const bucket of buckets.values()) if (bucket[index]) explore.push(bucket[index]);
  // Weighted sampling varies each shuffle without losing the affinity signal.
  const relevant = (scores.size ? shuffled : [])
    .map((id) => {
      const hash = createHash('sha256').update(`${seed}:affinity:${id}`).digest('hex');
      const uniform = (parseInt(hash.slice(0, 12), 16) + 1) / (0xffffffffffff + 2);
      return { id, rank: -Math.log(uniform) / (1 + (scores.get(id) ?? 0)) };
    })
    .sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id))
    .map(({ id }) => id);
  const seen = new Set<string>(),
    result: string[] = [];
  let r = 0,
    e = 0;
  while (result.length < shuffled.length) {
    while (r < relevant.length && seen.has(relevant[r])) r++;
    while (e < explore.length && seen.has(explore[e])) e++;
    const id = result.length % 5 !== 4 && r < relevant.length ? relevant[r++] : explore[e++];
    if (!id) break;
    seen.add(id);
    result.push(id);
  }
  return result;
}
