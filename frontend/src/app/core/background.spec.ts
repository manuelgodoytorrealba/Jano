import { describe, expect, it } from 'vitest';
import { classic, parseBackground, supportsBackground } from './background';
import { budgets, lorenz, renderBudget } from '../background/particles';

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
  it('restores legacy, custom and rainbow palettes without accepting arbitrary CSS', () => {
    expect(parseBackground({ version: 1, model: 'Flow' }).palette).toBe('theme');
    for (const palette of ['custom', 'rainbow']) {
      const value = { ...classic, palette, color: '#ab12CD' };
      expect(parseBackground(value)).toEqual(value);
    }
    expect(parseBackground({ ...classic, palette: 'unknown', color: 'url(bad)' })).toEqual(classic);
  });
  it('requires explicit access for Monarch even with a valid stored preference', () => {
    const saved = { ...classic, model: 'Monarch' };
    expect(parseBackground(saved)).toBe(classic);
    expect(parseBackground(saved, true)).toEqual(saved);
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
  it('bounds touch Auto work at an even cadence without changing manual budgets', () => {
    for (const level of [0, 1]) {
      const touch = renderBudget(level, true);
      expect(60 % touch.fps).toBe(0);
      expect(touch.dpr).toBeLessThanOrEqual(1);
      expect(touch.points * touch.fps).toBeLessThanOrEqual(
        budgets[level].points * budgets[level].fps,
      );
      expect(renderBudget(level, false)).toBe(budgets[level]);
    }
  });
  it('covers the largest draw with finite, bounded Lorenz coordinates', () => {
    const a = lorenz();
    expect(a.length).toBe(3 * budgets[2].points);
    expect(a.every((x) => Math.abs(x) < 2)).toBe(true);
  });
});
