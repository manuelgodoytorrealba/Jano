import { GraphResponseDto } from '../../core/api/graph.models';
import { GraphData, GraphPoint } from './graph.models';
import { toGraphData } from './graph-setup';

export function mergeExplorationGraph(graph: GraphData, response: GraphResponseDto): GraphData {
  return toGraphData({
    centerId: graph.centerId,
    nodes: [
      ...new Map([...graph.nodes, ...response.nodes].map((node) => [node.id, node])).values(),
    ],
    edges: [
      ...new Map([...graph.edges, ...response.edges].map((edge) => [edge.id, edge])).values(),
    ],
  });
}

export function seedMobileExploration(
  ids: string[],
  width: number,
  height: number,
): Record<string, GraphPoint> {
  const offsets = [
    [-0.3, -0.23],
    [0.3, -0.23],
    [-0.3, 0.24],
    [0.3, 0.24],
    [0, 0.45],
  ];
  return Object.fromEntries(
    ids.map((id, index) => [
      id,
      {
        x: (offsets[index]?.[0] ?? 0) * width,
        y: (offsets[index]?.[1] ?? 0.45) * height,
      },
    ]),
  );
}

export function placeExplorationNodes(
  ids: string[],
  parent: GraphPoint,
  positions: Record<string, GraphPoint>,
  visibleIds: ReadonlySet<string>,
): Record<string, GraphPoint> {
  const result = { ...positions };
  const occupied = [...visibleIds].map((id) => positions[id]).filter(Boolean);
  for (const id of ids) {
    let point = parent;
    for (let slot = 0; slot < 160; slot++) {
      const radius = 170 + Math.floor(slot / 12) * 130;
      const angle = ((slot % 12) * Math.PI) / 6;
      point = { x: parent.x + Math.cos(angle) * radius, y: parent.y + Math.sin(angle) * radius };
      if (!occupied.some((p) => Math.abs(p.x - point.x) < 150 && Math.abs(p.y - point.y) < 125))
        break;
    }
    result[id] = point;
    occupied.push(point);
  }
  return result;
}

export function mobileExplorationCenter(points: GraphPoint[]): GraphPoint {
  if (!points.length) return { x: 0, y: 0 };
  return {
    x:
      (Math.min(...points.map((point) => point.x)) + Math.max(...points.map((point) => point.x))) /
      2,
    // Captions sit below each node; include their height in the visual center.
    y:
      (Math.min(...points.map((point) => point.y)) + Math.max(...points.map((point) => point.y))) /
        2 +
      24,
  };
}

export interface ConnectionStep {
  id: string;
  label: string;
  typeLabel?: string;
  // Unknown until this entity's graph has been retrieved.
  count: number | null;
  image?: string | null;
  primary?: boolean;
}

export function availableNeighbors(
  edges: GraphData['edges'],
  revealed: ReadonlySet<string>,
  visible: ReadonlySet<string>,
) {
  const byOrigin = new Map<string, Set<string>>();
  for (const { source, target } of edges) {
    const [parent, child] = visible.has(source) ? [source, target] : [target, source];
    if (!visible.has(parent) || revealed.has(child)) continue;
    let ids = byOrigin.get(parent);
    if (!ids) {
      ids = new Set();
      byOrigin.set(parent, ids);
    }
    ids.add(child);
  }
  return byOrigin;
}

export interface ExplorationBatch {
  ids: string[];
  origin: string;
  // Only IDs newly merged by this request. A relationship may join two existing nodes.
  fetched?: { nodes: Set<string>; edges: Set<string> };
}

export function expansionDelta(original: GraphData, response: GraphResponseDto) {
  const knownNodes = new Set(original.nodes.map((n) => n.id));
  const knownEdges = new Set(original.edges.map((e) => e.id));
  return {
    nodes: new Set(response.nodes.map((n) => n.id).filter((id) => !knownNodes.has(id))),
    edges: new Set(response.edges.map((e) => e.id).filter((id) => !knownEdges.has(id))),
  };
}

export function undoExpansion(graph: GraphData, delta: NonNullable<ExplorationBatch['fetched']>) {
  return toGraphData({
    centerId: graph.centerId,
    nodes: graph.nodes.filter((n) => !delta.nodes.has(n.id)),
    edges: graph.edges.filter((e) => !delta.edges.has(e.id)),
  });
}
