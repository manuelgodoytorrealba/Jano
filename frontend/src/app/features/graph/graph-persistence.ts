import { GraphPoint, GraphViewport } from './graph.models';
import {
  clampImageViewport,
  createImageViewport,
  ImageAssetSize,
  ImageViewport,
  ImageViewportOptions,
} from './image-viewport';
import { focusGraphPoint } from './graph-viewport';
import {
  DEFAULT_GRAPH_ENVIRONMENT,
  GraphEnvironmentPreference,
  normalizeGraphEnvironment,
} from './graph-environment-preference';

const STORAGE_PREFIX = 'jano:entity-explorer';
const GRAPH_IMAGES_KEY = 'jano:graph-images';
const GRAPH_ENVIRONMENT_KEY = 'jano:graph-environment';

export function loadGraphEnvironmentPreference(defaultGrid = false): GraphEnvironmentPreference {
  if (typeof window === 'undefined') return DEFAULT_GRAPH_ENVIRONMENT;
  try {
    const saved = window.localStorage.getItem(GRAPH_ENVIRONMENT_KEY);
    if (!saved && defaultGrid) return { ...DEFAULT_GRAPH_ENVIRONMENT, mode: 'grid' };
    return normalizeGraphEnvironment(JSON.parse(saved ?? 'null'));
  } catch {
    return DEFAULT_GRAPH_ENVIRONMENT;
  }
}

export function saveGraphEnvironmentPreference(preference: GraphEnvironmentPreference): void {
  try {
    window.localStorage.setItem(GRAPH_ENVIRONMENT_KEY, JSON.stringify(preference));
  } catch {
    // Keep the visual preference usable when storage is unavailable.
  }
}

export function loadGraphImagesPreference(): boolean {
  try {
    return (
      typeof window === 'undefined' || window.localStorage.getItem(GRAPH_IMAGES_KEY) !== 'false'
    );
  } catch {
    return true;
  }
}

export function saveGraphImagesPreference(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined')
      window.localStorage.setItem(GRAPH_IMAGES_KEY, String(enabled));
  } catch {
    // Storage may be unavailable; the display toggle must still work.
  }
}

export interface ExplorerPersistedState {
  graph?: {
    focus: GraphPoint;
    scale: number;
    positions?: Record<string, GraphPoint>;
    selectedNodeId?: string | null;
    labelsMode?: 'auto' | 'always' | 'hidden';
    entityTypeFilters?: Record<string, boolean>;
    relationTypeFilters?: Record<string, boolean>;
  };
  image?: {
    center: GraphPoint;
    scaleRatio: number;
  };
  updatedAt: number;
}

export function loadExplorerState(slug: string): ExplorerPersistedState | null {
  if (!canUseStorage() || !slug) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    return raw ? (JSON.parse(raw) as ExplorerPersistedState) : null;
  } catch {
    return null;
  }
}

export function saveExplorerState(slug: string, state: ExplorerPersistedState): void {
  if (!canUseStorage() || !slug) {
    return;
  }

  try {
    window.localStorage.setItem(storageKey(slug), JSON.stringify(state));
  } catch {
    // Ignore storage failures; the explorer must still work without persistence.
  }
}

export function serializeGraphViewport(
  viewport: GraphViewport,
  size: { width: number; height: number },
) {
  return {
    focus: {
      x: (size.width / 2 - viewport.x) / viewport.scale,
      y: (size.height / 2 - viewport.y) / viewport.scale,
    },
    scale: viewport.scale,
  };
}

export function restoreGraphViewport(
  payload: { focus: GraphPoint; scale: number } | undefined,
  size: { width: number; height: number },
): GraphViewport | null {
  if (!payload || !size.width || !size.height) {
    return null;
  }

  return focusGraphPoint(payload.focus, size, payload.scale);
}

export function serializeImageViewport(
  viewport: ImageViewport,
  container: { width: number; height: number },
): { center: GraphPoint; scaleRatio: number } {
  return {
    center: {
      x: (container.width / 2 - viewport.x) / viewport.scale,
      y: (container.height / 2 - viewport.y) / viewport.scale,
    },
    scaleRatio: viewport.fitScale ? viewport.scale / viewport.fitScale : 1,
  };
}

export function restoreImageViewport(
  payload: { center: GraphPoint; scaleRatio: number } | undefined,
  container: { width: number; height: number },
  asset: ImageAssetSize,
  options?: ImageViewportOptions,
): ImageViewport {
  const fit = createImageViewport(container, asset, options);

  if (!payload) {
    return fit;
  }

  const nextScale = Math.min(
    fit.fitScale * 6,
    Math.max(fit.fitScale, fit.fitScale * payload.scaleRatio),
  );

  return clampImageViewport(
    {
      ...fit,
      scale: nextScale,
      x: container.width / 2 - payload.center.x * nextScale,
      y: container.height / 2 - payload.center.y * nextScale,
    },
    container,
    asset,
  );
}

function storageKey(slug: string): string {
  return `${STORAGE_PREFIX}:${slug}`;
}

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage;
}
