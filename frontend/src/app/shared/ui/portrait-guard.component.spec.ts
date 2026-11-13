import { describe, expect, it } from 'vitest';
import { needsPortrait } from './portrait-guard.component';

describe('phone portrait requirement', () => {
  it('uses physical orientation rather than the keyboard viewport', () => {
    expect(
      needsPortrait({ width: 390, height: 844, orientation: { type: 'portrait-primary' } }, true),
    ).toBe(false);
    expect(
      needsPortrait({ width: 390, height: 844, orientation: { type: 'landscape-primary' } }, true),
    ).toBe(true);
    expect(needsPortrait({ width: 390, height: 844 }, true, 90)).toBe(true);
    expect(needsPortrait({ width: 390, height: 844 }, true, 0)).toBe(false);
  });
  it('leaves desktops and tablets usable in either orientation', () => {
    expect(needsPortrait({ width: 844, height: 390 }, false)).toBe(false);
    expect(needsPortrait({ width: 1024, height: 768 }, true)).toBe(false);
    expect(needsPortrait({ width: 844, height: 390 }, true)).toBe(true);
  });
});
