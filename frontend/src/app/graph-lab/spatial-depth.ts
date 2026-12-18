// A silver-ratio step spreads consecutive neighbours across near and far space.
// Use the unfiltered order so hiding nodes or appending a batch preserves existing slots.
export function depthFactors(nodes: readonly { id: string }[], centerId: string) {
  const factors = new Map<string, { plane: number; depth: number }>();
  const step = Math.SQRT2 - 1;
  for (const { id } of nodes) {
    if (id === centerId) continue;
    const slot = ((factors.size + 1) * step) % 1;
    const depth = slot * 2 - 1;
    // Round off the outer rings while leaving space around the centre in front view.
    factors.set(id, { plane: Math.sqrt(1 - 0.64 * depth * depth), depth });
  }
  return factors;
}
