import { models, qualities, type Background } from '../core/background';
import { budgets, lorenz, vertex, fragment } from './particles';

export interface Sample {
  fps: number;
  ms: number;
  points: number;
  quality: string;
  frames: number;
  width: number;
  height: number;
}

function program(gl: WebGL2RenderingContext) {
  const result = gl.createProgram();
  if (!result) throw Error('WebGL program');
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw Error('WebGL shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(result, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(result);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(result) || 'WebGL link');
  gl.useProgram(result);
  return result;
}

export function start(
  canvas: HTMLCanvasElement,
  initial: Background,
  report?: (s: Sample | null) => void,
) {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  });
  if (!context) throw Error('WebGL2');
  const gl = context;
  const loss = gl.getExtension('WEBGL_lose_context');
  try {
    const shader = program(gl);
    const locations = new Map<string, WebGLUniformLocation | null>();
    const location = (key: string) => {
      if (!locations.has(key)) locations.set(key, gl.getUniformLocation(shader, key));
      return locations.get(key)!;
    };
    const uniforms = {
      time: location('time'),
      cursor: location('cursor'),
      transition: location('transition'),
    };
    const buffer = gl.createBuffer();
    if (!buffer) throw Error('WebGL buffer');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, lorenz(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const events = new AbortController();
    const options = { signal: events.signal, passive: true };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let config = initial,
      previous = config.model;
    let visible = false,
      lost = false,
      dragging = false,
      busyUntil = 0;
    let frame = 0,
      last = 0,
      due = 0,
      elapsed = 0,
      morph = 1,
      frames = 0;
    let x = 0,
      y = 0,
      targetX = 0,
      targetY = 0;
    let auto = 1,
      level = 1,
      points = 0,
      windowStart = 0,
      samples = 0,
      rafCount = 0,
      slow = 0;
    const animate = () => config.animation && !reduced.matches;
    function draw(now: number) {
      frame = 0;
      if (!visible || document.hidden || lost) return;
      const moving = animate();
      if (moving) frame = requestAnimationFrame(draw);
      if (last && (dragging || now < busyUntil)) {
        windowStart = samples = rafCount = 0;
        return;
      }
      if (windowStart) rafCount++;
      if (last && now < due - 1) return;
      const dt = last ? Math.min(100, now - last) : 0;
      const period = 1000 / budgets[level].fps;
      due = (due && now - due < period * 0.5 ? due : now) + period;
      last = now;
      if (moving) {
        elapsed += (dt * config.speed) / 100000;
        morph = Math.min(1, morph + dt / 850);
        const ease = 1 - Math.exp(-dt / 240);
        x += (targetX - x) * ease;
        y += (targetY - y) * ease;
      }
      gl.uniform1f(uniforms.time, elapsed);
      gl.uniform2f(uniforms.cursor, x, y);
      gl.uniform1f(uniforms.transition, morph * morph * (3 - 2 * morph));
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, points);
      frames++;
      if (!windowStart) windowStart = now;
      else samples++;
      if (!moving || now - windowStart >= 1000) {
        const ms = samples ? (now - windowStart) / samples : 0;
        report?.({
          fps: ms ? 1000 / ms : 0,
          ms,
          points,
          quality: qualities[level + 1],
          frames,
          width: canvas.width,
          height: canvas.height,
        });
        // Explorer can miss frames even when the slower ambient loop meets its target.
        const pageMs = rafCount ? (now - windowStart) / rafCount : 0;
        samples = rafCount = 0;
        windowStart = now;
        if (moving && config.quality === 'Auto' && auto > 0) {
          slow = pageMs > 19 || ms > period * 1.35 ? slow + 1 : 0;
          if (slow >= 3) {
            auto--;
            slow = 0;
            refresh();
          }
        }
      }
    }

    function refresh() {
      cancelAnimationFrame(frame);
      frame = last = due = windowStart = samples = rafCount = 0;
      if (lost || !visible || document.hidden || !canvas.clientWidth || !canvas.clientHeight) {
        report?.(null);
        return;
      }
      level = config.quality === 'Auto' ? auto : qualities.indexOf(config.quality) - 1;
      const budget = budgets[level];
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      const ratio = Math.min(devicePixelRatio, budget.dpr, Math.sqrt(3000000 / (width * height)));
      const w = Math.max(1, Math.round(width * ratio)),
        h = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      points = Math.round(
        ((budget.points * config.density) / 100) *
          Math.min(1, Math.sqrt((width * height) / 700000)),
      );
      gl.uniform2f(location('viewport'), w, h);
      gl.uniform1i(location('model'), models.indexOf(config.model));
      gl.uniform1i(location('previous'), models.indexOf(previous));
      gl.uniform1f(location('size'), config.size * 0.01 * ratio);
      gl.uniform1f(location('scale'), config.scale * 0.01);
      const style = getComputedStyle(canvas);
      for (const [key, token] of [
        ['ink', '--color-text'],
        ['accent', '--color-reference-accent'],
      ]) {
        const hex = parseInt(style.getPropertyValue(token).trim().slice(1), 16);
        gl.uniform3f(location(key), (hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
      }
      if (!animate()) morph = 1;
      if (!config.interactive) x = y = targetX = targetY = 0;
      frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(refresh);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    resize.observe(canvas);
    intersection.observe(canvas);
    document.addEventListener('visibilitychange', refresh, options);
    reduced.addEventListener('change', refresh, options);
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!animate() || !config.interactive || !visible || e.buttons || e.pointerType !== 'mouse')
          return;
        if (
          (e.target as Element)?.closest?.(
            'button,a,input,select,textarea,dialog,app-graph,app-admin-global-graph,app-app-chrome,[role=dialog]',
          )
        )
          return;
        const rect = canvas.getBoundingClientRect();
        targetX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) * 2) / rect.width - 1));
        targetY = Math.max(-1, Math.min(1, 1 - ((e.clientY - rect.top) * 2) / rect.height));
      },
      options,
    );
    window.addEventListener(
      'pointerdown',
      (event) => {
        dragging =
          event.target instanceof Element &&
          !!event.target.closest('app-graph, app-admin-global-graph');
      },
      { ...options, capture: true },
    );
    for (const name of ['pointerup', 'pointercancel', 'blur'])
      window.addEventListener(name, () => (dragging = false), { ...options, capture: true });
    // Only Orbit needs priority over rendering during zoom.
    window.addEventListener(
      'wheel',
      (event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('app-graph, app-admin-global-graph')
        ) {
          busyUntil = performance.now() + 160;
        }
      },
      { ...options, capture: true },
    );
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        lost = true;
        refresh();
        canvas.style.visibility = 'hidden';
      },
      options,
    );
    return {
      update(next: Background) {
        if (next.model !== config.model) {
          previous = config.model;
          morph = 0;
        }
        config = next;
        refresh();
      },
      destroy() {
        events.abort();
        resize.disconnect();
        intersection.disconnect();
        cancelAnimationFrame(frame);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(shader);
        loss?.loseContext();
      },
    };
  } catch (error) {
    loss?.loseContext();
    throw error;
  }
}
