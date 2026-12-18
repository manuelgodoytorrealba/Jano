import { describe, expect, it } from 'vitest';
import { classic, parseBackground, supportsBackground } from './background';
import { budgets, lorenz } from '../background/particles';

describe('ambient backgrounds', () => {
  it('enables public details and account pages while excluding private editing', () => {
    for (const url of [
      '/home',
      '/entities',
      '/entities?type=all',
      '/entities/artwork',
      '/research',
      '/entity/las-meninas',
      '/entity/las-meninas?view=graph#relations',
      '/research/1',
      '/research/atlas?chapter=one',
      '/my-space',
      '/membership',
      '/profile',
      '/settings',
      '/admin',
      '/jano',
      '/search?q=arte',
    ])
      expect(supportsBackground(url)).toBe(true);
    for (const url of ['/admin/research/1', '/admin/research', '/lab/background', '/login'])
      expect(supportsBackground(url)).toBe(false);
  });
  it('ignores obsolete data and unknown models', () => {
    for (const data of [
      null,
      {},
      'Flow',
      { ...classic, version: 2 },
      { ...classic, model: 'Script' },
    ])
      expect(parseBackground(data)).toEqual(classic);
  });
  it('bounds local preferences and preserves a stopped scene', () => {
    expect(
      parseBackground({
        ...classic,
        model: 'Flow',
        animation: false,
        density: 500,
        opacity: -1,
        size: NaN,
        quality: 'Extreme',
        interactive: 'no',
      }),
    ).toEqual({ ...classic, model: 'Flow', animation: false, density: 100, opacity: 3 });
  });
  it('covers the largest draw with finite, bounded Lorenz coordinates', () => {
    const a = lorenz();
    expect(a.length).toBe(3 * budgets[2].points);
    expect(a.every((x) => Math.abs(x) < 2)).toBe(true);
  });
});
