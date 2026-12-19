import type { Monarch } from '../core/api/app-settings.api';

// Sample the vector regions once. Each mirrored pair shares its wing pigment and hinge distance.
export function monarchPoints(art: Monarch, count: number) {
  const mask = document.createElement('canvas');
  mask.width = 310;
  mask.height = 400;
  const ctx = mask.getContext('2d')!;
  const outline = new Path2D(art.outline);
  ctx.fillStyle = '#200000';
  ctx.fill(outline);
  ctx.fillStyle = '#400000';
  ctx.fill(new Path2D(art.cells));
  ctx.fillStyle = '#800000';
  ctx.fill(new Path2D(art.body));
  for (const [x, y, radius] of art.spots) {
    ctx.fillStyle = x < 15 ? '#a00000' : '#600000';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data;
  const points = new Float32Array(count * 3);
  let offset = 0;
  let seed = 63;
  const jitter = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * 2.4;
  };
  for (let i = 1; offset < points.length && i <= count * 4; i++) {
    const x = ((i * 0.754877666) % 1) * mask.width;
    const y = ((i * 0.569840296) % 1) * mask.height;
    const j = (Math.floor(y) * mask.width + Math.floor(x)) * 4;
    if (pixels[j + 3] < 128) continue;
    const pigment = Math.round(pixels[j] / 32);
    const dx = jitter(),
      dy = jitter();
    for (let side = -1; side <= 1; side += 2) {
      points[offset++] = (side * (x + dx)) / 250;
      points[offset++] = (205 - y + dy) / 250;
      points[offset++] = pigment;
    }
  }
  return points;
}
