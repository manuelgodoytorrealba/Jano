import '@angular/compiler';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GraphSceneComponent } from './graph-scene.component';
import { DEFAULT_GRAPH_ENVIRONMENT } from './graph-environment-preference';

it('updates the environment without syncing or remounting the graph scene', () => {
  const view = new GraphSceneComponent();
  const mounted = { sync: vi.fn(), syncEnvironment: vi.fn(), destroy: vi.fn() };
  view.spatial = mounted as unknown as NonNullable<typeof view.spatial>;
  view.environment = { ...DEFAULT_GRAPH_ENVIRONMENT, mode: 'grid' };
  view.ngOnChanges({
    environment: {
      previousValue: DEFAULT_GRAPH_ENVIRONMENT,
      currentValue: view.environment,
      firstChange: false,
      isFirstChange: () => false,
    },
  });
  expect(view.spatial).toBe(mounted);
  expect(mounted.syncEnvironment).toHaveBeenCalledOnce();
  expect(mounted.sync).not.toHaveBeenCalled();
  expect(mounted.destroy).not.toHaveBeenCalled();
});

describe('graph hover intent', () => {
  afterEach(() => vi.useRealTimers());
  it('ignores passing pointers and cancels pending labels on leave', () => {
    vi.useFakeTimers();
    const scene = new GraphSceneComponent();
    const emit = vi.spyOn(scene.nodeHover, 'emit');
    const event = { pointerType: 'mouse', buttons: 0 } as PointerEvent;
    scene.hoverNode(event, 'a');
    vi.advanceTimersByTime(100);
    expect(emit).not.toHaveBeenCalled();
    scene.leaveNode();
    vi.advanceTimersByTime(100);
    expect(emit).not.toHaveBeenCalled();
    scene.hoverNode(event, 'b');
    vi.advanceTimersByTime(140);
    expect(emit).toHaveBeenCalledWith({ event, nodeId: 'b' });
    scene.ngOnDestroy();
  });
  it('does not start hover work during dragging or on touch', () => {
    vi.useFakeTimers();
    const scene = new GraphSceneComponent();
    const emit = vi.spyOn(scene.nodeHover, 'emit');
    scene.hoverNode({ pointerType: 'touch', buttons: 0 } as PointerEvent, 'a');
    scene.hoverNode({ pointerType: 'mouse', buttons: 1 } as PointerEvent, 'a');
    vi.runAllTimers();
    expect(emit).not.toHaveBeenCalled();
  });
});
