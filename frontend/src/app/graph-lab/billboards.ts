import { CanvasTexture, SRGBColorSpace } from 'three';
import type { GraphRenderedNode } from '../features/graph/graph.models';

// One material map per thumbnail or symbol, shared between identical representations.
export class Billboards {
  private maps = new Map<string, CanvasTexture>();
  private used = new Set<string>();
  constructor(private invalidate: () => void) {}
  get(n: GraphRenderedNode, surface: string, photo: boolean) {
    const url = photo ? n.imageUrl : null;
    const key = [surface, n.nodeVisual.accent, n.shapePath, n.symbolPath, url].join('|');
    this.used.add(key);
    const cached = this.maps.get(key);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    this.maps.set(key, texture);
    const r = n.size;
    ctx.translate(64, 64);
    ctx.scale(58 / r, 58 / r);
    const outline = new Path2D(n.shapePath);
    ctx.fillStyle = surface;
    ctx.fill(outline);
    ctx.strokeStyle = n.nodeVisual.accent;
    ctx.lineWidth = r * 0.095;
    ctx.save();
    ctx.scale(r / 18, r / 18);
    ctx.translate(-12, -12);
    ctx.lineWidth = 1.7;
    ctx.stroke(new Path2D(n.symbolPath));
    ctx.restore();
    ctx.stroke(outline);
    if (url) {
      const image = new Image();
      image.decoding = 'async';
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        if (this.maps.get(key) !== texture) return;
        const side = Math.min(image.naturalWidth, image.naturalHeight);
        ctx.save();
        ctx.clip(outline);
        ctx.drawImage(
          image,
          (image.naturalWidth - side) / 2,
          (image.naturalHeight - side) / 2,
          side,
          side,
          -r,
          -r,
          r * 2,
          r * 2,
        );
        ctx.restore();
        ctx.stroke(outline);
        texture.needsUpdate = true;
        this.invalidate();
      };
      image.src = url;
    }
    return texture;
  }
  sweep() {
    for (const [key, map] of this.maps)
      if (!this.used.has(key)) {
        map.dispose();
        this.maps.delete(key);
      }
    this.used.clear();
  }
}
