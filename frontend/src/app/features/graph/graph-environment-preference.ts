export const GRAPH_ENVIRONMENTS = ['classic', 'dust', 'grid'] as const;
export type GraphEnvironmentMode = (typeof GRAPH_ENVIRONMENTS)[number];

export const DEFAULT_GRAPH_ENVIRONMENT = {
  mode: 'classic' as GraphEnvironmentMode,
  dust: { intensity: 45, density: 45, size: 40 },
  grid: { intensity: 40, spacing: 45, fade: 50 },
};

export type GraphEnvironmentPreference = typeof DEFAULT_GRAPH_ENVIRONMENT;

export function normalizeGraphEnvironment(value: unknown): GraphEnvironmentPreference {
  const { mode, dust, grid } = (value ?? {}) as {
    mode?: GraphEnvironmentMode;
    dust?: Partial<GraphEnvironmentPreference['dust']>;
    grid?: Partial<GraphEnvironmentPreference['grid']>;
  };
  const defaults = DEFAULT_GRAPH_ENVIRONMENT;
  const slider = (input: unknown, fallback: number) =>
    typeof input === 'number' && Number.isFinite(input)
      ? Math.min(100, Math.max(0, Math.round(input)))
      : fallback;
  return {
    mode: mode && GRAPH_ENVIRONMENTS.includes(mode) ? mode : defaults.mode,
    dust: {
      intensity: slider(dust?.intensity, defaults.dust.intensity),
      density: slider(dust?.density, defaults.dust.density),
      size: slider(dust?.size, defaults.dust.size),
    },
    grid: {
      intensity: slider(grid?.intensity, defaults.grid.intensity),
      spacing: slider(grid?.spacing, defaults.grid.spacing),
      fade: slider(grid?.fade, defaults.grid.fade),
    },
  };
}
