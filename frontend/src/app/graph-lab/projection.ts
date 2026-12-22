import { edgeControlPoint, edgeCurveOffset, edgeMidpoint } from '../features/graph/graph-layout';
import type {
  GraphPoint,
  GraphRenderedEdge,
  GraphRenderedNode,
} from '../features/graph/graph.models';
export type ScreenNode = GraphPoint & { r: number; depth: number; item: GraphRenderedNode };
type Stroke = {
  a: ScreenNode;
  b: ScreenNode;
  path: Path2D;
  item: GraphRenderedEdge;
  mid: GraphPoint;
};
export function curveFor(item: GraphRenderedEdge) {
  const e = item.edge;
  // Opposite directions reverse the screen normal. Canonicalize it before separating lanes.
  return edgeCurveOffset(e) * (e.source > e.target ? -1 : 1) * 1.6;
}
export class Projection {
  nodes = new Map<string, ScreenNode>();
  strokes: Stroke[] = [];
  constructor(private ctx: CanvasRenderingContext2D) {}
  connect(edges: GraphRenderedEdge[], hover: string | null) {
    const c = this.ctx;
    this.strokes = [];
    c.lineCap = 'round';
    for (const item of edges) {
      const { edge, relationVisual: v } = item;
      const a = this.nodes.get(edge.source),
        b = this.nodes.get(edge.target);
      if (!a || !b) continue;
      const offset = curveFor(item),
        control = edgeControlPoint(a, b, offset);
      const path = new Path2D();
      path.moveTo(a.x, a.y);
      path.quadraticCurveTo(control.x, control.y, b.x, b.y);
      const mid = edgeMidpoint(a, b, offset);
      this.strokes.push({ a, b, path, item, mid });
      const active = edge.id === hover;
      c.strokeStyle = c.fillStyle = v.color;
      c.globalAlpha = active ? 1 : item.muted ? 0.19 : item.depthTier === 'far' ? 0.43 : 0.76;
      c.lineWidth = active ? v.width + 1.6 : v.width;
      c.setLineDash(
        edge.relationType === 'Personal'
          ? [8, 4]
          : edge.state === 'candidate'
            ? [3, 5]
            : item.dasharray
              ? item.dasharray.split(' ').map(Number)
              : [],
      );
      c.stroke(path);
      if (edge.directed && Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 10) {
        const angle = Math.atan2(b.y - control.y, b.x - control.x);
        const x = b.x - Math.cos(angle) * (b.r + 2),
          y = b.y - Math.sin(angle) * (b.r + 2);
        c.beginPath();
        c.moveTo(x, y);
        for (const sign of [-1, 1])
          c.lineTo(x - 8 * Math.cos(angle + sign * 0.42), y - 8 * Math.sin(angle + sign * 0.42));
        c.fill();
      }
    }
    c.setLineDash([]);
    c.globalAlpha = 1;
  }
  pick(x: number, y: number, touch: boolean, cycle: string | null) {
    let best: ScreenNode | undefined;
    for (const n of this.nodes.values())
      if (
        Math.hypot(n.x - x, n.y - y) <= Math.max(touch ? 17 : 6, n.r + 2) &&
        (!best || n.depth < best.depth)
      )
        best = n;
    if (best) return { node: best.item };
    const tolerance = touch ? 13 : 9;
    const c = this.ctx;
    c.save();
    c.resetTransform();
    c.lineWidth = tolerance * 2;
    const hits = this.strokes.filter(({ a, b, mid, path }) => {
      const pad = tolerance + Math.abs(mid.x - (a.x + b.x) / 2) + Math.abs(mid.y - (a.y + b.y) / 2);
      return (
        x >= Math.min(a.x, b.x) - pad &&
        x <= Math.max(a.x, b.x) + pad &&
        y >= Math.min(a.y, b.y) - pad &&
        y <= Math.max(a.y, b.y) + pad &&
        c.isPointInStroke(path, x, y)
      );
    });
    c.lineWidth = 6;
    hits.sort(
      (a, b) =>
        Number(c.isPointInStroke(b.path, x, y)) - Number(c.isPointInStroke(a.path, x, y)) ||
        a.item.edge.id.localeCompare(b.item.edge.id),
    );
    c.restore();
    const index = hits.findIndex((h) => h.item.edge.id === cycle);
    return { edge: hits[(index + 1) % hits.length]?.item.edge };
  }
  labels(
    nodes: Record<string, boolean>,
    edges: Record<string, boolean>,
    hover: string | null,
    ink: string,
    surface: string,
    showAll: boolean,
  ) {
    const c = this.ctx;
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.lineWidth = 4;
    c.strokeStyle = surface;
    const boxes: number[][] = [];
    if (this.nodes.size < 100)
      for (const { x, y, r } of this.nodes.values()) boxes.push([x, y, r, r]);
    const reserve = (x: number, y: number, w: number, h: number) => {
      if (showAll) return true;
      if (boxes.some(([a, b, r, t]) => Math.abs(a - x) < w + r && Math.abs(b - y) < h + t))
        return false;
      boxes.push([x, y, w, h]);
      return true;
    };
    function text(value: string, x: number, y: number, color: string) {
      c.fillStyle = color;
      c.strokeText(value, x, y);
      c.fillText(value, x, y);
    }
    const ordered = [...this.nodes.values()]
      .filter((p) => nodes[p.item.node.id])
      .sort(
        (a, b) =>
          Number(b.item.selected) - Number(a.item.selected) ||
          b.item.node.degree - a.item.node.degree,
      );
    for (const p of ordered) {
      const { item, x, y, r } = p;
      c.font = '600 13px system-ui';
      const width = c.measureText(item.titleLabel).width / 2 + 5;
      if (!reserve(x, y + r + 20, width, 17) && !item.selected && item.node.id !== hover) continue;
      text(item.titleLabel, x, y + r + 16, ink);
      c.font = '11px system-ui';
      text(item.typeLabel, x, y + r + 30, ink);
    }
    c.font = '600 11px system-ui';
    for (const { item, mid } of this.strokes) {
      if (!edges[item.edge.id]) continue;
      if (
        reserve(mid.x, mid.y, c.measureText(item.displayLabel).width / 2 + 5, 9) ||
        item.edge.id === hover
      )
        text(item.displayLabel, mid.x, mid.y + 3, ink);
    }
  }
}
