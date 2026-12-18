import { BufferAttribute, BufferGeometry, Color, Points, PointsMaterial, Vector3 } from 'three';

// At this scale an individual thumbnail has less than a dozen pixels across.
export class DistantNodes extends Points<BufferGeometry, PointsMaterial> {
  private used = 0;
  private color = new Color();
  constructor() {
    super(
      new BufferGeometry(),
      new PointsMaterial({
        size: 6,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.frustumCulled = false;
  }
  begin(capacity: number) {
    this.used = 0;
    if (capacity <= 80 || this.geometry.getAttribute('position')?.count >= capacity) return;
    this.geometry.dispose();
    this.geometry = new BufferGeometry();
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array(capacity * 3), 3));
    this.geometry.setAttribute('color', new BufferAttribute(new Float32Array(capacity * 4), 4));
  }
  addPoint(point: Vector3, accent: string, muted: boolean) {
    const { r, g, b } = this.color.set(accent);
    this.geometry.getAttribute('position').setXYZ(this.used, point.x, point.y, point.z);
    this.geometry.getAttribute('color').setXYZW(this.used, r, g, b, muted ? 0.36 : 0.9);
    this.used++;
  }
  finish() {
    this.visible = this.used > 0;
    if (!this.visible) return;
    this.geometry.setDrawRange(0, this.used);
    this.geometry.getAttribute('position').needsUpdate = true;
    this.geometry.getAttribute('color').needsUpdate = true;
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
