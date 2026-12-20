import { BufferGeometry, Mesh, Points, Scene, ShaderMaterial } from 'three';
import { expect, it, vi } from 'vitest';
import { DEFAULT_GRAPH_ENVIRONMENT } from '../features/graph/graph-environment-preference';
import { ProductEnvironment } from './product-environment';

it('keeps one renderable environment and releases its resources on switch and destroy', () => {
  const scene = new Scene();
  const env = new ProductEnvironment(scene, 1000);
  const classic = DEFAULT_GRAPH_ENVIRONMENT;
  const dust = { ...classic, mode: 'dust' as const };
  const grid = { ...classic, mode: 'grid' as const };
  env.update(classic, '#eeeeee', false, 1);
  expect(scene.children).toHaveLength(0);

  env.update(dust, '#eeeeee', false, 1);
  const particles = scene.children[0] as Points<BufferGeometry, ShaderMaterial>;
  expect(particles).toBeInstanceOf(Points);
  const positions = particles.geometry.getAttribute('position').array.slice();
  const disposeDust = vi.spyOn(particles.geometry, 'dispose');
  const disposeDustMaterial = vi.spyOn(particles.material, 'dispose');
  const count = particles.geometry.drawRange.count;
  env.update({ ...dust, dust: { ...dust.dust, density: 100 } }, '#222222', true, 2);
  expect(scene.children).toEqual([particles]);
  expect(particles.geometry.drawRange.count).toBeGreaterThan(count);
  expect(particles.geometry.getAttribute('position').array).toEqual(positions);

  env.update(grid, '#222222', true, 1);
  expect(scene.children).toHaveLength(1);
  expect(scene.children[0]).toBeInstanceOf(Mesh);
  expect(disposeDust).toHaveBeenCalledOnce();
  expect(disposeDustMaterial).toHaveBeenCalledOnce();
  const plane = scene.children[0] as Mesh<BufferGeometry, ShaderMaterial>;
  const disposeGrid = vi.spyOn(plane.geometry, 'dispose');
  const disposeGridMaterial = vi.spyOn(plane.material, 'dispose');
  env.update(classic, '#222222', true, 1);
  expect(scene.children).toHaveLength(0);
  expect(disposeGrid).toHaveBeenCalledOnce();
  expect(disposeGridMaterial).toHaveBeenCalledOnce();

  env.update(dust, '#eeeeee', false, 1);
  expect((scene.children[0] as Points).geometry.getAttribute('position').array).toEqual(positions);
  env.dispose();
  expect(scene.children).toHaveLength(0);
});
