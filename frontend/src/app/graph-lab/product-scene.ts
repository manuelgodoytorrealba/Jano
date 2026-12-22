import { PerspectiveCamera, Scene, Sprite, SpriteMaterial, Vector3, WebGLRenderer } from 'three';
import ThreeForceGraph from 'three-forcegraph';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { GraphSceneComponent } from '../features/graph/graph-scene.component';
import { Billboards } from './billboards';
import { DistantNodes } from './distant-nodes';
import { Projection } from './projection';
import { depthFactors } from './spatial-depth';
import { ProductEnvironment } from './product-environment';

type Anchor = { id: string; x: number; y: number; z: number; sprite: Sprite };
export function mount(host: HTMLElement, view: GraphSceneComponent) {
  const renderer = new WebGLRenderer({ alpha: true });
  const canvas = renderer.domElement;
  const paper = document.createElement('canvas');
  const ctx = paper.getContext('2d')!;
  const projection = new Projection(ctx);
  for (const el of [paper, canvas])
    el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  host.replaceChildren(paper, canvas);
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', view.engine);
  canvas.setAttribute('aria-keyshortcuts', '[ ] Enter Escape');
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  const camera = new PerspectiveCamera(45, 1, 0.1, 1000000);
  const scene = new Scene();
  const graph = new ThreeForceGraph<Anchor>()
    .cooldownTicks(0)
    .nodeThreeObject((n) => n.sprite)
    .onFinishUpdate(() => {
      if (!abort.signal.aborted) {
        graph.tickFrame();
        schedule();
      }
    });
  const distant = new DistantNodes();
  scene.add(graph, distant);
  const controls = new OrbitControls(camera, canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  controls.enableDamping = !reduced.matches;
  controls.dampingFactor = 0.14;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.8;
  controls.listenToKeyEvents(canvas);
  const textures = new Billboards(schedule);
  // Three's default sprite quad is module-global. Own a single quad per renderer
  // so its buffer listeners cannot retain past WebGL contexts or affect other scenes.
  let quad: Sprite['geometry'] | undefined;
  const anchors = new Map<string, Anchor>();
  let layoutNodes = view.layoutNodes;
  let factors = depthFactors(layoutNodes, view.centerId);
  const prominent = new Set<string>();
  const privateCamera = view.privateCamera;
  const key = 'jano:spatial:' + view.engine + ':' + view.centerId;
  let width = 0,
    height = 0,
    frame = 0,
    fit = 0,
    visible = true,
    dirty = true,
    hoverFrame = 0;
  let ink = '',
    surface = '';
  let environment: ProductEnvironment | undefined;
  let environmentDistance = 0;
  function syncEnvironment() {
    if (view.environment.mode === 'classic') {
      if (!environment) return;
      environment.dispose();
      environment = undefined;
    } else {
      if (!environmentDistance) return;
      environment ??= new ProductEnvironment(scene, environmentDistance);
      environment.update(
        view.environment,
        ink || (document.documentElement.dataset['theme'] === 'light' ? '#242424' : '#eeeeee'),
        document.documentElement.dataset['theme'] === 'light',
        renderer.getPixelRatio(),
      );
    }
    schedule();
  }
  let flight: { target: Vector3; position: Vector3 } | null = null;
  let arrivals = view.arrivalNodeIds;
  let arrivalStart = -Infinity;
  let hover: string | null = null;
  let lastPick = 0;
  let previousEdge: string | null = null;
  let pending: PointerEvent | undefined;
  let down: { x: number; y: number; id?: string; pointer: number; moved: boolean } | undefined;
  let lastScale = 0;
  function theme() {
    const style = getComputedStyle(host);
    ink =
      style.getPropertyValue('--workspace-ink').trim() ||
      style.getPropertyValue('--color-text').trim();
    surface = style.getPropertyValue('--color-surface-solid').trim() || '#181818';
    syncEnvironment();
    dirty = true;
    schedule();
  }
  const themeObserver = new MutationObserver(theme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  theme();
  function schedule() {
    if (!frame && visible && !document.hidden && !abort.signal.aborted)
      frame = requestAnimationFrame(draw);
  }
  let moved = false;
  let spread = 1;
  function place(anchor: Anchor, point: { x: number; y: number }) {
    const plane = factors.get(anchor.id)?.plane ?? 1;
    anchor.x = point.x * plane * spread;
    anchor.y = -point.y * plane;
    anchor.sprite.position.set(anchor.x, anchor.y, anchor.z);
  }
  function distance() {
    if (privateCamera && anchors.size) {
      let left = Infinity,
        right = -Infinity,
        top = -Infinity,
        bottom = Infinity;
      for (const a of anchors.values()) {
        left = Math.min(left, a.x);
        right = Math.max(right, a.x);
        top = Math.max(top, a.y);
        bottom = Math.min(bottom, a.y);
      }
      const x = (left + right) / 2,
        y = (bottom + top) / 2;
      controls.target.set(x, y, 0);
      const focal = (height * camera.projectionMatrix.elements[5]) / 2;
      const inset = Math.min(62, Math.min(width, height) * 0.15);
      let required = 0;
      for (const a of anchors.values()) {
        required = Math.max(
          required,
          a.z +
            focal *
              Math.max(
                (Math.abs(a.x - x) + 30) / (width / 2 - inset),
                (Math.abs(a.y - y) + 30) / (height / 2 - inset),
              ),
        );
      }
      return required;
    }
    let radius = 60;
    for (const a of anchors.values()) radius = Math.max(radius, Math.hypot(a.x, a.y, a.z));
    return (radius + 55) * camera.projectionMatrix.elements[5] * Math.max(1, height / width) * 1.13;
  }
  function reset() {
    if (!width || !height) return;
    flight = null;
    moved = false;
    controls.target.set(0, 0, 0);
    if (privateCamera) {
      // Frame the orbit against the available stage, including wide notebook desks.
      spread = anchors.size > 2 ? Math.min(2.6, Math.max(1, width / height)) : 1;
      for (const item of view.renderedNodes) place(anchors.get(item.node.id)!, item.point);
    }
    fit = distance();
    environmentDistance ||= fit;

    camera.up.set(0, 1, 0);
    camera.position.copy(controls.target).setZ(fit);
    controls.update();
    schedule();
  }
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    paper.width = width * dpr;
    paper.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (privateCamera && fit && !moved && anchors.size) reset();
    if (!fit && anchors.size) {
      reset();
      try {
        const saved = JSON.parse(
          (privateCamera ? privateCamera.state : sessionStorage.getItem(key)) ?? 'null',
        );
        if (
          saved &&
          [saved.eye, saved.up, saved.target].every(
            (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite),
          )
        ) {
          moved = true;
          camera.position.fromArray(saved.eye);
          camera.up.fromArray(saved.up);
          controls.target.fromArray(saved.target);
          controls.update();
        }
      } catch {
        /* Storage is optional. */
      }
    }
    syncEnvironment();
    schedule();
  }
  function sync() {
    const expanding = arrivals !== view.arrivalNodeIds;
    if (expanding) {
      arrivals = view.arrivalNodeIds;
      arrivalStart = reduced.matches ? -Infinity : performance.now();
    }
    if (!view.tooltipAnchorId) hover = null;
    else if (
      !view.renderedNodes.some((n) => n.node.id === view.tooltipAnchorId) &&
      !view.renderedEdges.some((e) => e.edge.id === view.tooltipAnchorId)
    )
      queueMicrotask(clear);
    if (layoutNodes !== view.layoutNodes) {
      layoutNodes = view.layoutNodes;
      factors = depthFactors(layoutNodes, view.centerId);
    }
    let changed = false;
    const ids = new Set(view.renderedNodes.map((n) => n.node.id));
    for (const [id, a] of anchors)
      if (!ids.has(id)) {
        a.sprite.material.dispose();
        anchors.delete(id);
        changed = true;
      }
    for (const n of view.renderedNodes) {
      const id = n.node.id;
      const factor = factors.get(id);
      let a = anchors.get(id);
      if (!a) {
        a = {
          id,
          x: 0,
          y: 0,
          z: Math.hypot(n.point.x, n.point.y) * (factor?.depth ?? 0),
          sprite: new Sprite(new SpriteMaterial({ depthWrite: false })),
        };
        quad ??= a.sprite.geometry.clone();
        a.sprite.geometry = quad;
        anchors.set(id, a);
        changed = true;
      }
      place(a, n.point);
    }
    if (changed) graph.graphData({ nodes: [...anchors.values()], links: [] });
    if (!fit && anchors.size) resize();
    else if (privateCamera && changed && !moved) reset();
    if (expanding && width && height) {
      // Back up just enough for the new branch, keeping the current orbit and pivot.
      camera.updateMatrixWorld();
      const focal = (height * camera.projectionMatrix.elements[5]) / 2;
      const halfWidth = Math.max(width * 0.35, width / 2 - 40);
      const halfHeight = Math.max(height * 0.3, height / 2 - 90);
      let retreat = 0;
      for (const id of arrivals) {
        const node = anchors.get(id);
        if (!node) continue;
        const point = node.sprite.position.clone().applyMatrix4(camera.matrixWorldInverse);
        const extent = Math.max(Math.abs(point.x) / halfWidth, Math.abs(point.y) / halfHeight);
        retreat = Math.max(retreat, point.z + focal * extent);
      }
      if (retreat > 0) {
        flight = {
          target: controls.target.clone(),
          position: camera.position
            .clone()
            .addScaledVector(camera.getWorldDirection(new Vector3()), -retreat),
        };
      }
    }
    dirty = true;
    schedule();
  }
  const v = new Vector3();
  function draw() {
    frame = 0;
    if (!visible || document.hidden || !width || !height || !fit) return;
    if (flight) {
      const t = reduced.matches ? 1 : 0.18;
      camera.position.lerp(flight.position, t);
      controls.target.lerp(flight.target, t);
      if (
        camera.position.distanceTo(flight.position) + controls.target.distanceTo(flight.target) <
        0.1
      )
        flight = null;
      else schedule();
    }
    controls.update();
    camera.updateMatrixWorld();
    const targetDistance = Math.max(1, camera.position.distanceTo(controls.target));
    const zoom = fit / targetDistance;
    const scale = Math.round(zoom * 100);
    if (scale !== lastScale) {
      lastScale = scale;
      view.spatialScale.emit(scale);
    }
    const arrival = reduced.matches ? 1 : Math.min(1, (performance.now() - arrivalStart) / 320);
    if (arrival < 1 && arrivals.size) schedule();
    const dense = anchors.size > 80;
    distant.begin(anchors.size);
    const edge = view.renderedEdges.find((e) => e.edge.id === hover)?.edge;
    projection.nodes.clear();
    const focal = (height * camera.projectionMatrix.elements[5]) / 2;
    if (dense && (dirty || !frame)) {
      prominent.clear();
      const candidates = view.renderedNodes
        .filter((n) => n.imageUrl)
        .map((n) => {
          const point = anchors.get(n.node.id)!.sprite.position;
          v.copy(point).project(camera);
          return {
            id: n.node.id,
            degree: n.node.degree,
            visible: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1,
            depth: v.z,
          };
        })
        .filter((n) => n.visible);
      for (const n of candidates
        .sort((a, b) => b.degree - a.degree || a.depth - b.depth)
        .slice(0, 32))
        prominent.add(n.id);
    }
    for (const item of view.renderedNodes) {
      const a = anchors.get(item.node.id)!;
      const sprite = a.sprite;
      v.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse);
      const depth = -v.z;
      v.applyMatrix4(camera.projectionMatrix);
      sprite.visible = Math.abs(v.z) < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25;
      // Keep projected endpoints outside the frame so crossing edges survive zoom and pan.
      if (Math.abs(v.z) >= 1) continue;
      const primary =
        item.selected ||
        a.id === hover ||
        a.id === view.centerId ||
        a.id === edge?.source ||
        a.id === edge?.target;
      const size = item.size * (primary ? 1.18 : 1);
      const perspective = Math.max(0.78, Math.min(1.38, targetDistance / depth));
      const r = Math.min(
        80,
        Math.max(
          dense && !primary ? (prominent.has(a.id) ? 10 : 4) : primary ? 24 : 20 * perspective,
          privateCamera && anchors.size <= 20
            ? Math.min(width, height) * Math.min(0.075, 0.68 / anchors.size) * perspective
            : 0,
          (size * focal) / depth,
        ),
      );
      projection.nodes.set(a.id, {
        item,
        x: ((v.x + 1) * width) / 2,
        y: ((1 - v.y) * height) / 2,
        r,
        depth,
      });
      if (!sprite.visible) continue;
      if (dense && !primary && r < 6) {
        sprite.visible = false;
        distant.addPoint(sprite.position, item.nodeVisual.accent, item.muted);
      } else if (!sprite.material.map) dirty = true;
      sprite.scale.setScalar((2.2 * r * depth) / focal);
      const fade = arrival < 1 && arrivals.has(a.id) && !primary ? 1 - (1 - arrival) ** 3 : 1;
      sprite.material.opacity = (item.muted && !primary ? 0.44 : 1) * fade;
    }
    distant.finish();
    if (dirty || !frame) {
      dirty = false;
      let budget = 64;
      const ranked = [...projection.nodes.values()]
        .filter((p) => anchors.get(p.item.node.id)!.sprite.visible)
        .sort(
          (a, b) =>
            Number(b.item.selected) - Number(a.item.selected) ||
            Number(b.item.node.id === hover) - Number(a.item.node.id === hover) ||
            Number(prominent.has(b.item.node.id)) - Number(prominent.has(a.item.node.id)) ||
            a.depth - b.depth ||
            b.item.node.degree - a.item.node.degree,
        );
      for (const p of ranked) {
        const material = anchors.get(p.item.node.id)!.sprite.material;
        const map = textures.get(p.item, surface, !!p.item.imageUrl && budget-- > 0);
        if (material.map !== map) {
          material.map = map;
          material.needsUpdate = true;
        }
      }
      textures.sweep();
    }
    ctx.clearRect(0, 0, width, height);
    projection.connect(view.renderedEdges, hover);
    for (const [id, p] of projection.nodes) {
      if (
        !p.item.selected &&
        id !== hover &&
        id !== edge?.source &&
        id !== edge?.target &&
        p.item.node.state !== 'candidate'
      )
        continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      const scale = p.r / p.item.size;
      ctx.scale(scale, scale);
      ctx.strokeStyle = p.item.nodeVisual.accent;
      ctx.lineJoin = 'round';
      ctx.lineWidth = (p.r * 0.095 + 3) / scale;
      if (p.item.node.state === 'candidate') ctx.setLineDash([3 / scale, 3 / scale]);
      ctx.stroke(new Path2D(p.item.shapePath));
      ctx.restore();
    }
    projection.labels(
      view.nodeLabelVisibility,
      view.edgeLabelVisibility,
      hover,
      ink,
      surface,
      view.showAllLabels,
    );
    renderer.render(scene, camera);
  }
  function clear() {
    cancelAnimationFrame(hoverFrame);
    hoverFrame = 0;
    if (hover) {
      hover = null;
      view.dismissTooltip.emit();
      dirty = true;
      schedule();
    }
  }
  function hit(e: PointerEvent, cycle: string | null = null) {
    const rect = canvas.getBoundingClientRect();
    return projection.pick(
      e.clientX - rect.left,
      e.clientY - rect.top,
      e.pointerType === 'touch',
      cycle,
    );
  }
  function inspect(event: PointerEvent, click = false) {
    const result = hit(event, click ? previousEdge : null);
    if (click) previousEdge = result.edge?.id ?? null;
    const id = result.node?.node.id ?? result.edge?.id ?? null;
    if (click && result.edge) view.edgeActivate.emit({ event, edge: result.edge });
    canvas.style.cursor = id ? 'pointer' : 'grab';
    if (!id) {
      if (hover) {
        hover = null;
        view.clearHover.emit();
        schedule();
      }
      return;
    }
    if (!click && id === hover && view.tooltipAnchorId === id) {
      view.retainTooltip.emit();
      return;
    }
    hover = id;
    if (result.node) view.nodeHover.emit({ event, nodeId: id });
    else if (result.edge) view.edgeHover.emit({ event, edge: result.edge });
    dirty = true;
    schedule();
  }
  function start() {
    moved = true;
    flight = null;
    clear();
    schedule();
  }
  controls.addEventListener('start', start);
  controls.addEventListener('change', schedule);
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      start();
      if (!e.isPrimary) {
        down = undefined;
        return;
      }
      const id = hit(e).node?.node.id;
      down = { x: e.clientX, y: e.clientY, id, pointer: e.pointerId, moved: false };
      if (id && e.pointerType === 'mouse' && e.button === 0) {
        e.stopImmediatePropagation();
        canvas.setPointerCapture(e.pointerId);
      }
    },
    { ...opts, capture: true },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (down) {
        schedule();
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) down.moved = true;
        if (
          down.moved &&
          down.id &&
          down.id !== view.centerId &&
          e.pointerType === 'mouse' &&
          e.buttons === 1
        ) {
          const a = anchors.get(down.id);
          if (!a) return;
          const box = canvas.getBoundingClientRect();
          const ray = v
            .set(
              ((e.clientX - box.left) * 2) / width - 1,
              1 - ((e.clientY - box.top) * 2) / height,
              0.5,
            )
            .unproject(camera)
            .sub(camera.position);
          if (Math.abs(ray.z) > 1e-4) {
            const t = (a.z - camera.position.z) / ray.z;
            const plane = factors.get(a.id)?.plane ?? 1;
            if (t > 0 && t < 10 * fit)
              view.spatialDrag.emit({
                id: a.id,
                x: (camera.position.x + t * ray.x) / (plane * spread),
                y: (-camera.position.y - t * ray.y) / plane,
              });
          }
        }
        return;
      }
      if (e.buttons || e.pointerType === 'touch' || flight) return;
      if (!hoverFrame && performance.now() - lastPick >= 16) {
        lastPick = performance.now();
        inspect(e);
        return;
      }
      pending = e;
      if (!hoverFrame)
        hoverFrame = requestAnimationFrame(() => {
          hoverFrame = 0;
          lastPick = performance.now();
          if (pending) inspect(pending);
        });
    },
    opts,
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      const press = down;
      down = undefined;
      if (!press || press.pointer !== e.pointerId || press.moved || e.button !== 0) return;
      const result = hit(e);
      if (result.node) {
        previousEdge = null;
        view.spatialActivate.emit(result.node.node.id);
      } else if (result.edge) inspect(e, true);
      else view.spatialActivate.emit(null);
    },
    opts,
  );
  canvas.addEventListener(
    'pointercancel',
    () => {
      down = undefined;
      clear();
    },
    opts,
  );
  canvas.addEventListener(
    'pointerleave',
    (e) => {
      // Touch emits leave immediately after up. Keep the card until the next interaction.
      if (e.pointerType === 'touch') return;
      cancelAnimationFrame(hoverFrame);
      hoverFrame = 0;
      view.clearHover.emit();
    },
    opts,
  );
  let keyboard = -1;
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        clear();
        return;
      }
      if (!['[', ']', 'Enter'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const nodes = [...projection.nodes.values()];
      const targets = [...nodes, ...projection.strokes.map((s) => s.mid)];
      if (!targets.length) return;
      if (e.key !== 'Enter')
        keyboard = (keyboard + (e.key === ']' ? 1 : -1) + targets.length) % targets.length;
      const point = targets[keyboard];
      if (!point) return;
      const rect = canvas.getBoundingClientRect();
      const event = new PointerEvent('pointermove', {
        clientX: rect.left + point.x,
        clientY: rect.top + point.y,
      });
      const node = nodes[keyboard]?.item.node;
      if (node && e.key === 'Enter') view.spatialActivate.emit(node.id);
      else if (node) {
        hover = node.id;
        view.nodeHover.emit({ event, nodeId: node.id });
      } else {
        const edge = projection.strokes[keyboard - nodes.length].item.edge;
        hover = edge.id;
        view.edgeHover.emit({ event, edge });
      }
      schedule();
    },
    opts,
  );
  host.addEventListener('wheel', (e) => e.stopPropagation(), opts);
  canvas.addEventListener('webglcontextlost', () => view.spatialFailed.emit(), opts);
  function visibility() {
    if (visible && !document.hidden) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      clear();
    }
  }
  document.addEventListener('visibilitychange', visibility, opts);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visibility();
  });
  intersection.observe(host);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  sync();
  return {
    sync,
    syncEnvironment,
    reset,
    projection,
    renderer,
    focus(id: string, offset = { x: 0, y: 0 }, originId?: string) {
      const a = anchors.get(id);
      if (!a) return;
      const target = a.sprite.position.clone();
      const eye = camera.position
        .clone()
        .sub(controls.target)
        .clampLength(40, fit * 0.82);
      if (height && (offset.x || offset.y)) {
        const focal = (height * camera.projectionMatrix.elements[5]) / 2;
        const origin = originId && anchors.get(originId);
        if (origin) {
          // Fit both endpoints around the free area's centre, accounting for perspective.
          target.lerp(origin.sprite.position, 0.5);
          const half = a.sprite.position
            .clone()
            .sub(target)
            .applyQuaternion(camera.quaternion.clone().invert());
          const roomX = Math.max(48, width / 2 + offset.x - 56);
          const roomY = Math.max(48, height / 2 + offset.y - 68);
          const extentX = Math.abs(focal * half.x + offset.x * half.z) / roomX;
          const extentY = Math.abs(focal * half.y - offset.y * half.z) / roomY;
          eye.setLength(Math.max(eye.length(), Math.abs(half.z) + Math.max(extentX, extentY)));
        }
        const unitsPerPixel = eye.length() / focal;
        target.add(
          new Vector3(-offset.x, offset.y, 0)
            .applyQuaternion(camera.quaternion)
            .multiplyScalar(unitsPerPixel),
        );
      }
      flight = { target, position: target.clone().add(eye) };
      schedule();
    },
    zoom(factor: number) {
      start();
      camera.position
        .sub(controls.target)
        .multiplyScalar(1 / factor)
        .add(controls.target);
      controls.update();
      schedule();
    },
    destroy() {
      try {
        if (fit) {
          const state = JSON.stringify({
            eye: camera.position.toArray(),
            up: camera.up.toArray(),
            target: controls.target.toArray(),
          });
          if (privateCamera) privateCamera.state = moved ? state : undefined;
          else sessionStorage.setItem(key, state);
        }
      } catch {
        /* Storage is optional. */
      }
      abort.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(hoverFrame);
      observer.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      controls.removeEventListener('change', schedule);
      controls.removeEventListener('start', start);
      controls.dispose();
      for (const a of anchors.values()) a.sprite.material.dispose();
      quad?.dispose();
      distant.dispose();
      environment?.dispose();
      textures.sweep();
      renderer.dispose();
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
      host.replaceChildren();
    },
  };
}
