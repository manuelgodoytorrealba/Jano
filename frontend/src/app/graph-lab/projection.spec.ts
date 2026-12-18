import { describe, it, expect } from 'vitest';
import { curveFor } from './projection';
import { edgeMidpoint } from '../features/graph/graph-layout';
import type { GraphRenderedEdge } from '../features/graph/graph.models';

describe('spatial relationship lanes', () => {
  it('keeps reversed parallel edges outside each other’s mouse tolerance', () => {
    const a = { x: 0, y: 0 },
      b = { x: 200, y: 0 };
    const offset = (source: string, target: string, parallelIndex: number) =>
      curveFor({ edge: { source, target, parallelIndex, parallelTotal: 2 } } as GraphRenderedEdge);
    const first = edgeMidpoint(a, b, offset('a', 'b', 0));
    const second = edgeMidpoint(b, a, offset('b', 'a', 1));
    expect(Math.abs(first.y - second.y)).toBeGreaterThan(18);
  });
});
