import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
} from 'three';
import type { GraphEnvironmentPreference } from '../features/graph/graph-environment-preference';

const MAX_PARTICLES = 5600;

const dustVertex = /* glsl */ `
  uniform float referenceDistance, pixelRatio, size;
  attribute float variation;
  varying float opacity;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    float depth = -view.z / referenceDistance;
    opacity = smoothstep(0.06, 0.24, depth) * (1.0 - smoothstep(0.85, 2.8, depth));
    opacity *= mix(0.35, 1.0, variation);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(pixelRatio * size * mix(0.68, 1.18, variation) /
      max(0.75, depth), 1.0, 3.5 * pixelRatio);
  }
`;

const dustFragment = /* glsl */ `
  uniform vec3 ink;
  uniform float intensity;
  varying float opacity;
  void main() {
    float radius = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(ink, intensity * opacity * (1.0 - smoothstep(0.18, 0.5, radius)));
    #include <colorspace_fragment>
  }
`;

const gridVertex = /* glsl */ `
  uniform float referenceDistance;
  varying vec3 world;
  void main() {
    world = vec3(
      cameraPosition.x + position.x * referenceDistance * 4.0,
      -referenceDistance * 0.17,
      cameraPosition.z + position.y * referenceDistance * 4.0
    );
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const gridFragment = /* glsl */ `
  uniform vec3 ink;
  uniform float intensity, spacing, reach;
  varying vec3 world;
  void main() {
    vec2 cell = world.xz / spacing;
    vec2 footprint = max(fwidth(cell), vec2(0.0001));
    vec2 distanceInPixels = abs(fract(cell + 0.5) - 0.5) / footprint;
    vec2 lines = (1.0 - smoothstep(vec2(0.1), vec2(0.85), distanceInPixels)) *
      (1.0 - smoothstep(vec2(0.15), vec2(0.45), footprint));
    float fade = 1.0 - smoothstep(reach * 0.22, reach, distance(world, cameraPosition));
    gl_FragColor = vec4(ink, max(lines.x, lines.y) * fade * intensity);
    #include <colorspace_fragment>
  }
`;

function dustGeometry(referenceDistance: number): BufferGeometry {
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const variations = new Float32Array(MAX_PARTICLES);
  let seed = 41;
  const sample = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < MAX_PARTICLES; i++) {
    for (let axis = 0; axis < 3; axis++)
      positions[i * 3 + axis] = (sample() - 0.5) * 3.8 * referenceDistance;
    variations[i] = sample();
  }
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(positions, 3))
    .setAttribute('variation', new BufferAttribute(variations, 1));
}

export class ProductEnvironment {
  private object?: Points<BufferGeometry, ShaderMaterial> | Mesh<PlaneGeometry, ShaderMaterial>;
  private mode: GraphEnvironmentPreference['mode'] = 'classic';

  constructor(
    private readonly scene: Scene,
    private readonly referenceDistance: number,
  ) {}

  update(preference: GraphEnvironmentPreference, ink: string, light: boolean, pixelRatio: number) {
    const { mode, dust, grid } = preference;
    if (mode !== this.mode) {
      this.dispose();
      this.mode = mode;
      if (mode !== 'classic') {
        const material = new ShaderMaterial({
          uniforms: {
            ink: { value: new Color() },
            intensity: { value: 0 },
            referenceDistance: { value: this.referenceDistance },
            pixelRatio: { value: 1 },
            size: { value: 1 },
            spacing: { value: 1 },
            reach: { value: 1 },
          },
          vertexShader: mode === 'dust' ? dustVertex : gridVertex,
          fragmentShader: mode === 'dust' ? dustFragment : gridFragment,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          forceSinglePass: true,
        });
        this.object =
          mode === 'dust'
            ? new Points(dustGeometry(this.referenceDistance), material)
            : new Mesh(new PlaneGeometry(2, 2), material);
        this.object.name = 'spatial-environment-' + mode;
        this.object.renderOrder = -1;
        this.object.frustumCulled = false;
        this.object.raycast = () => {};
        this.scene.add(this.object);
      }
    }

    if (!this.object) return;
    const uniforms = this.object.material.uniforms;
    uniforms['ink'].value.setStyle(ink);
    if (mode === 'dust') {
      uniforms['intensity'].value = (dust.intensity / 100) * (light ? 0.22 : 0.31);
      uniforms['size'].value = 1.05 + dust.size * 0.014;
      uniforms['pixelRatio'].value = pixelRatio;
      this.object.geometry.setDrawRange(0, Math.round(500 + dust.density * 51));
    } else {
      uniforms['intensity'].value = (grid.intensity / 100) * (light ? 0.24 : 0.32);
      uniforms['spacing'].value = 38 + grid.spacing * 1.5;
      uniforms['reach'].value = this.referenceDistance * (3.15 - grid.fade * 0.021);
    }
  }

  dispose() {
    if (this.object) {
      this.object.removeFromParent();
      this.object.geometry.dispose();
      this.object.material.dispose();
      this.object = undefined;
    }
    this.mode = 'classic';
  }
}
