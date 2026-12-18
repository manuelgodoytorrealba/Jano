import ForceGraph3D, { type ForceGraph3DInstance } from '3d-force-graph';
import ThreeForceGraph from 'three-forcegraph';
import {
  AmbientLight,
  Line,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { TrackballControls } from 'three/addons/controls/TrackballControls.js';
import type { GraphData } from '../features/graph/graph.models';
import { createInitialPositions } from '../features/graph/graph-layout';

type Point = { id: string; x: number; y: number; z: number };
type Link = { id: string; source: string | Point; target: string | Point };
export function spatial(
  host: HTMLElement,
  engine: string,
  select: (id: string) => void,
  lost: () => void,
) {
  const wrapped = engine === 'B';
  const api = wrapped
    ? (
        new ForceGraph3D(host, { controlType: 'trackball' }) as unknown as ForceGraph3DInstance<
          Point,
          Link
        >
      )
        .showNavInfo(false)
        .enableNodeDrag(false)
        .nodeLabel('')
        .linkLabel('')
        .onNodeClick((n) => select(n.id))
        .onLinkClick((e) => select(e.id))
    : null;
  const renderer = api?.renderer() ?? new WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  const camera = (api?.camera() ?? new PerspectiveCamera()) as PerspectiveCamera;
  const controls = api ? (api.controls() as TrackballControls) : new OrbitControls(camera, canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = api?.scene() ?? new Scene();
  const layer = api ?? new ThreeForceGraph<Point, Link>();
  if (layer instanceof ThreeForceGraph) {
    host.append(canvas);
    scene.add(layer, new AmbientLight(0xffffff, Math.PI));
  }
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  canvas.addEventListener('webglcontextlost', lost, opts);
  let visible = true,
    frame = 0,
    radius = 1,
    distance = 1;
  let destination: { target: Vector3; position: Vector3 } | null = null;
  const points = new Map<string, Point>();
  let previous: GraphData | undefined;
  let previousFull: GraphData | undefined;
  const labels = document.createElement('div');
  labels.className = 'names';
  host.append(labels);
  const project = new Vector3();
  function layout() {
    camera.updateMatrixWorld();
    const occupied: number[][] = [];
    for (const el of Array.from(labels.children) as HTMLElement[]) {
      const p = points.get(el.id)!;
      project.copy(p).project(camera);
      const x = ((project.x + 1) * host.clientWidth) / 2,
        y = ((1 - project.y) * host.clientHeight) / 2;
      const hidden =
        Math.abs(project.z) > 1 ||
        x < 0 ||
        x > host.clientWidth - 100 ||
        y < 8 ||
        y > host.clientHeight - 20 ||
        (occupied.length > 0 && controls.target.distanceTo(camera.position) > distance * 1.35) ||
        occupied.some(([a, b]) => Math.abs(a - x) < 162 && Math.abs(b - y) < 25);
      el.hidden = hidden;
      if (!hidden) {
        occupied.push([x, y]);
        el.style.transform = 'translate(' + (x + 12) + 'px,' + (y - 10) + 'px)';
      }
    }
  }
  function draw() {
    frame = 0;
    if (!visible || document.hidden || abort.signal.aborted) return;
    if (destination) {
      const t = reduced.matches ? 1 : 0.18;
      controls.target.lerp(destination.target, t);
      camera.position.lerp(destination.position, t);
      if (
        camera.position.distanceTo(destination.position) +
          controls.target.distanceTo(destination.target) <
        0.2
      )
        destination = null;
      else schedule();
    }
    controls.update();
    if (!api) renderer.render(scene, camera);
    layout();
  }
  function schedule() {
    if (!frame && visible && !document.hidden && !abort.signal.aborted)
      frame = requestAnimationFrame(draw);
  }
  const changed = () => {
    if (api) layout();
    else schedule();
  };
  controls.addEventListener('change', changed);
  controls.addEventListener('start', () => (destination = null));
  if (controls instanceof OrbitControls) {
    controls.enableDamping = !reduced.matches;
    controls.dampingFactor = 0.14;
    controls.rotateSpeed = 0.68;
    controls.zoomSpeed = 0.8;
    controls.listenToKeyEvents(host);
  } else controls.staticMoving = reduced.matches;
  if (layer instanceof ThreeForceGraph) {
    layer.onFinishUpdate(() => {
      layer.tickFrame();
      schedule();
    });
    const start = new Vector2();
    canvas.addEventListener('pointerdown', (e) => start.set(e.clientX, e.clientY), opts);
    canvas.addEventListener(
      'click',
      (e) => {
        if (start.distanceTo(new Vector2(e.clientX, e.clientY)) > 5) return;
        const box = canvas.getBoundingClientRect(),
          ray = new Raycaster();
        ray.params.Line.threshold = 3;
        ray.setFromCamera(
          new Vector2(
            ((e.clientX - box.left) * 2) / box.width - 1,
            1 - ((e.clientY - box.top) * 2) / box.height,
          ),
          camera,
        );
        for (const hit of ray.intersectObject(layer)) {
          const item = layer.getIntersectionData(hit);
          if (item) {
            select(item.id);
            break;
          }
        }
      },
      opts,
    );
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    if (api) api.width(w).height(h);
    else renderer.setSize(w, h);
    camera.fov = 50;
    camera.far = 100000;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    distance = ((radius * 1.24) / Math.sin((camera.fov * Math.PI) / 360)) * Math.max(1, h / w);
    schedule();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function visibility() {
    if (visible && !document.hidden) {
      api?.resumeAnimation();
      schedule();
    } else {
      api?.pauseAnimation();
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visibility();
  });
  intersection.observe(host);
  document.addEventListener('visibilitychange', visibility, opts);
  function reset() {
    destination = null;
    camera.up.set(0, 1, 0);
    controls.target.set(0, 0, 0);
    camera.position.set(0, 0, distance);
    controls.update();
    schedule();
  }
  return {
    update(
      full: GraphData,
      graph: GraphData,
      id: string,
      edge: string,
      light: boolean,
      showLabels: boolean,
    ) {
      const initial = !points.size;
      if (previousFull !== full) {
        previousFull = full;
        const xy = createInitialPositions(full);
        // Keep existing anchors on expansion. Depth is illustrative only.
        full.nodes.forEach(({ id }, i) => {
          if (points.has(id)) return;
          const { x, y } = xy[id];
          const p = { id, x, y: -y, z: id === full.centerId ? 0 : 85 * Math.sin(i * 2.4) };
          points.set(id, p);
          radius = Math.max(radius, Math.hypot(x, y, p.z));
        });
      }
      const ink = light ? '#242724' : '#f2f1ee',
        paper = light ? '#e7e2d8' : '#0d0d0d';
      if (api) api.backgroundColor(paper);
      else renderer.setClearColor(paper);
      const neighbors = new Set(
        graph.edges
          .filter((e) => e.source === id || e.target === id)
          .flatMap((e) => [e.source, e.target]),
      );
      const incident = new Set(
        graph.edges.filter((e) => e.source === id || e.target === id).map((e) => e.id),
      );
      const dense = graph.nodes.length > 500;
      layer
        // Three r183 getMatrixAt returns void, but three-forcegraph 1.44.1 chains setPosition.
        .optimizeLinkRendering(dense)
        .cooldownTicks(0)
        .nodeResolution(dense ? 4 : 8)
        .nodeOpacity(1)
        .nodeRelSize(dense ? 2 : 7)
        .nodeVal((n) => (n.id === id ? 6 : 1))
        .nodeColor((n) => (n.id === id || neighbors.has(n.id) ? ink : '#868681'))
        .linkColor((l) =>
          l.id === edge
            ? ink
            : incident.has(l.id)
              ? light
                ? '#655b49'
                : '#bcb6a9'
              : light
                ? '#aaa494'
                : '#535353',
        )
        .linkOpacity(dense ? 0.06 : 0.62);
      if (previous !== graph) {
        previous = graph;
        layer.graphData({
          nodes: graph.nodes.map((n) => ({ ...points.get(n.id)! })),
          links: graph.edges.map(({ id, source, target }) => ({ id, source, target })),
        });
      }
      labels.replaceChildren();
      if (showLabels)
        for (const n of [...graph.nodes]
          .sort((a, b) => Number(b.id === id) - Number(a.id === id) || b.degree - a.degree)
          .slice(0, 16)) {
          const el = document.createElement('span');
          el.id = n.id;
          el.textContent = n.label;
          labels.append(el);
        }
      resize();
      if (initial) reset();
      schedule();
    },
    reset,
    snapshot() {
      return {
        position: camera.position.toArray(),
        up: camera.up.toArray(),
        target: controls.target.toArray(),
      };
    },
    restore(state: { position: number[]; up: number[]; target: number[] }) {
      camera.position.fromArray(state.position);
      camera.up.fromArray(state.up);
      controls.target.fromArray(state.target);
      controls.update();
      schedule();
    },
    focus(id: string) {
      const p = points.get(id);
      if (!p) return;
      const target = new Vector3().copy(p);
      const offset = camera.position.clone().sub(controls.target);
      destination = {
        target,
        position: target.clone().add(offset.clampLength(40, distance * 0.68)),
      };
      schedule();
    },
    destroy() {
      abort.abort();
      observer.disconnect();
      intersection.disconnect();
      cancelAnimationFrame(frame);
      controls.removeEventListener('change', changed);
      if (api) api._destructor();
      else {
        controls.dispose();
        scene.traverse((o) => {
          if (o instanceof Mesh || o instanceof Line) {
            o.geometry.dispose();
            for (const m of [o.material].flat()) m.dispose();
          }
        });
        renderer.dispose();
      }
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
      host.replaceChildren();
    },
  };
}
