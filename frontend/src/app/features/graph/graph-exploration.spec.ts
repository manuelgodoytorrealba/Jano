import { describe, expect, it } from 'vitest';
import {
  mergeExplorationGraph,
  availableNeighbors,
  expansionDelta,
  undoExpansion,
  placeExplorationNodes,
  mobileExplorationCenter,
} from './graph-exploration';
import { toGraphData } from './graph-setup';
import { buildGraphDerivedState } from './graph-derived';

const node = (id: string) => ({ id, slug: id, label: id, type: 'CONCEPT' });
const edge = (id: string, source: string, target: string) => ({
  id,
  source,
  target,
  relationType: 'ABOUT_CONCEPT',
});
const graph = toGraphData({
  centerId: 'root',
  nodes: ['root', 'a', 'b', 'hidden'].map(node),
  edges: [edge('a', 'root', 'a'), edge('b', 'root', 'b'), edge('hidden', 'root', 'hidden')],
});

describe('cumulative graph exploration', () => {
  it('merges a second ring without recentering, replacing the first ring or duplicating data', () => {
    const response = {
      centerId: 'a',
      nodes: ['root', 'a', 'child'].map(node),
      edges: [edge('a', 'root', 'a'), edge('child', 'a', 'child')],
    };
    const merged = mergeExplorationGraph(mergeExplorationGraph(graph, response), response);
    expect(merged.centerId).toBe('root');
    expect(merged.nodes.map((n) => n.id)).toEqual(['root', 'a', 'b', 'hidden', 'child']);
    expect(merged.edges).toHaveLength(4);
    const derived = buildGraphDerivedState({
      graph: merged,
      entityTypeFilters: {},
      relationTypeFilters: {},
      selectedNodeId: 'a',
      hoveredNodeId: null,
      hoveredEdgeId: null,
      labelsMode: 'auto',
      labelScaleBucket: 1,
      viewportScale: 1,
      overviewMode: false,
      showAllOverviewRelations: false,
      relationshipLimit: 1,
      revealedNodeIds: new Set(['root', 'a', 'child']),
    });
    expect(derived.filteredNodes.map((n) => n.id)).toEqual(['root', 'a', 'child']);
    expect(derived.filteredEdges.map((e) => e.id)).toEqual(['a', 'child']);
  });

  it('keeps previous positions and places new labels clear of the occupied nodes', () => {
    const positions = { root: { x: 0, y: 0 }, a: { x: 170, y: 0 } };
    const next = placeExplorationNodes(
      ['child', 'another'],
      positions.a,
      positions,
      new Set(['root', 'a']),
    );
    expect(positions).toEqual({ root: { x: 0, y: 0 }, a: { x: 170, y: 0 } });
    expect(next['root']).toEqual(positions.root);
    expect(next['a']).toEqual(positions.a);
    for (const id of ['child', 'another']) {
      for (const old of ['root', 'a'])
        expect(
          Math.abs(next[id].x - next[old].x) >= 150 || Math.abs(next[id].y - next[old].y) >= 125,
        ).toBe(true);
    }
    expect(next['child']).not.toEqual(next['another']);
  });
});

describe('mobile graph framing', () => {
  it('centers a sparse asymmetric group including its captions, rather than anchoring the root near the top', () => {
    expect(
      mobileExplorationCenter([
        { x: 0, y: 0 },
        { x: -120, y: -180 },
        { x: 120, y: -180 },
      ]),
    ).toEqual({ x: 0, y: -66 });
    expect(mobileExplorationCenter([])).toEqual({ x: 0, y: 0 });
  });
});

describe('connection picker', () => {
  it('counts unique eligible destinations, excluding hidden origins and revealed nodes', () => {
    const revealed = new Set(['root', 'a', 'b']);
    const visible = new Set(['root', 'a']);
    const edges = [
      ...graph.edges,
      { ...graph.edges[2], id: 'parallel' },
      { ...graph.edges[2], id: 'reverse', source: 'hidden', target: 'a' },
      { ...graph.edges[2], id: 'filtered', source: 'b' },
    ];
    expect(availableNeighbors(edges, revealed, visible)).toEqual(
      new Map([
        ['root', new Set(['hidden'])],
        ['a', new Set(['hidden'])],
      ]),
    );
    expect(availableNeighbors(edges.slice(0, 2), revealed, visible).size).toBe(0);
  });

  it('undoes a new relationship between visible entities without removing an existing relationship', () => {
    const response = {
      centerId: 'a',
      nodes: ['a', 'b', 'root'].map(node),
      edges: [edge('a', 'root', 'a'), edge('ab', 'a', 'b')],
    };
    const merged = mergeExplorationGraph(graph, response);
    expect(merged.edges).toHaveLength(graph.edges.length + 1);
    expect(undoExpansion(merged, expansionDelta(graph, response))).toEqual(graph);
  });

  it('only removes the last remote expansion', () => {
    const first = mergeExplorationGraph(graph, {
      centerId: 'a',
      nodes: ['a', 'c'].map(node),
      edges: [edge('ac', 'a', 'c')],
    });
    const next = { centerId: 'c', nodes: ['c', 'd'].map(node), edges: [edge('cd', 'c', 'd')] };
    expect(undoExpansion(mergeExplorationGraph(first, next), expansionDelta(first, next))).toEqual(
      first,
    );
  });
});
