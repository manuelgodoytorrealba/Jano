import { describe, expect, it } from 'vitest';
import { depthFactors } from './spatial-depth';

describe('spatial distribution', () => {
  const ring = Array.from({ length: 10 }, (_, i) => ({ id: String(i) }));
  const center = { id: 'center' };

  it('keeps the center fixed and gives an equatorial ring depth comparable to its width', () => {
    const factors = depthFactors([center, ...ring], center.id);
    expect(factors.has(center.id)).toBe(false);
    const z = [...factors.values()].map((f) => f.depth);
    expect(Math.max(...z)).toBeGreaterThan(0.7);
    expect(Math.min(...z)).toBeLessThan(-0.7);
    for (const { plane, depth } of factors.values()) {
      expect(plane).toBeGreaterThanOrEqual(0.6);
      expect(Math.hypot(plane, depth)).toBeLessThan(1.17);
    }
  });

  it('keeps existing slots when more connections are revealed', () => {
    const initial = depthFactors(ring.slice(0, 5), center.id);
    const expanded = depthFactors([center, ...ring], center.id);
    for (const [id, factor] of initial) expect(expanded.get(id)).toEqual(factor);
  });
});
