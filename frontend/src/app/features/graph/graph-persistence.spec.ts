import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadGraphEnvironmentPreference,
  loadGraphImagesPreference,
  saveGraphEnvironmentPreference,
  saveGraphImagesPreference,
} from './graph-persistence';
import { DEFAULT_GRAPH_ENVIRONMENT } from './graph-environment-preference';

describe('graph environment preference', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.removeItem('jano:graph-environment');
  });

  it('defaults to Classic, restores both sets of settings and normalizes old or invalid values', () => {
    expect(loadGraphEnvironmentPreference()).toEqual(DEFAULT_GRAPH_ENVIRONMENT);
    const saved = {
      mode: 'grid' as const,
      dust: { density: 62, size: 30, intensity: 22 },
      grid: { spacing: 72, fade: 33, intensity: 25 },
    };
    saveGraphEnvironmentPreference(saved);
    expect(loadGraphEnvironmentPreference()).toEqual(saved);
    window.localStorage.setItem(
      'jano:graph-environment',
      JSON.stringify({ mode: 'mixed', dust: { density: 200 }, grid: { spacing: 'invalid' } }),
    );
    expect(loadGraphEnvironmentPreference()).toEqual({
      ...DEFAULT_GRAPH_ENVIRONMENT,
      dust: { ...DEFAULT_GRAPH_ENVIRONMENT.dust, density: 100 },
    });
    window.localStorage.setItem('jano:graph-environment', '{malformed');
    expect(loadGraphEnvironmentPreference()).toEqual(DEFAULT_GRAPH_ENVIRONMENT);
  });
});

describe('graph image preference', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.removeItem('jano:graph-images');
  });
  it('starts enabled and remembers either state across graph visits', () => {
    expect(loadGraphImagesPreference()).toBe(true);
    saveGraphImagesPreference(false);
    expect(loadGraphImagesPreference()).toBe(false);
    saveGraphImagesPreference(true);
    expect(loadGraphImagesPreference()).toBe(true);
  });
  it('continues working when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadGraphImagesPreference()).toBe(true);
    expect(() => saveGraphImagesPreference(false)).not.toThrow();
  });
});
