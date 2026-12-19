export const models = [
  'Classic',
  'Flow',
  'Sphere',
  'Attractor',
  'Terrain',
  'Vortex',
  'Torus',
  'Monarch',
] as const;
export const qualities = ['Auto', 'Low', 'Medium', 'High'] as const;
export const ranges = {
  density: [15, 100],
  opacity: [3, 100],
  speed: [5, 150],
  size: [60, 180],
  scale: [60, 160],
} as const;
export interface Background {
  version: 1;
  model: (typeof models)[number];
  quality: (typeof qualities)[number];
  palette: 'theme' | 'custom' | 'rainbow';
  color: string;
  density: number;
  opacity: number;
  speed: number;
  size: number;
  scale: number;
  animation: boolean;
  interactive: boolean;
}
export const classic: Background = {
  version: 1,
  model: 'Classic',
  quality: 'Auto',
  palette: 'theme',
  color: '#8975df',
  density: 75,
  opacity: 75,
  speed: 55,
  size: 100,
  scale: 100,
  animation: true,
  interactive: false,
};

export function parseBackground(value: unknown, allowMonarch = false): Background {
  if (!value || typeof value !== 'object') return classic;
  const v = value as Partial<Background>;
  if (v.version !== 1 || !v.model || !models.includes(v.model)) return classic;
  if (v.model === 'Monarch' && !allowMonarch) return classic;
  const result = { ...classic, model: v.model };
  if (typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color)) result.color = v.color;
  if (v.palette === 'rainbow' || v.palette === 'custom') result.palette = v.palette;
  if (v.quality && qualities.includes(v.quality)) result.quality = v.quality;
  for (const key of ['animation', 'interactive'] as const) {
    if (typeof v[key] === 'boolean') result[key] = v[key];
  }
  for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const n = v[key],
      [min, max] = ranges[key];
    if (typeof n === 'number' && Number.isFinite(n)) result[key] = Math.max(min, Math.min(max, n));
  }
  return result;
}

export function supportsBackground(url: string): boolean {
  const path = url.split(/[?#]/)[0];
  return /^\/(home|entities(?:\/[^/]+)?|entity\/[^/]+|research(?:\/[^/]+)?|search|my-space|membership|profile|settings|admin|jano)\/?$/.test(
    path,
  );
}
