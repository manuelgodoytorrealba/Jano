/* global window, WebGL2RenderingContext, document, innerHeight, requestAnimationFrame, WheelEvent */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function run(browser) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 840 }, locale: 'en-US' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
    );
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.draws = { background: 0, graph: 0, points: 0 };
    for (const name of [
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ]) {
      const prototype = WebGL2RenderingContext.prototype,
        original = prototype[name];
      prototype[name] = function (...args) {
        if (this.canvas.closest('app-ambient')) {
          window.draws.background++;
          window.draws.points = args[2];
        }
        if (this.canvas.closest('app-graph')) window.draws.graph++;
        return original.apply(this, args);
      };
    }
  });
  const base = process.env.BASE || 'http://localhost:4321';
  await page.goto(base + '/lab/background');
  const editor = page.locator('app-background-editor');
  const choose = (name) => editor.getByText(name, { exact: true }).click();
  const graph = page.locator('app-graph canvas[aria-label]');
  const canvas = page.locator('app-ambient canvas');
  const quality = editor.locator('select');
  const toggle = () =>
    page.locator('header button').getByText('Las Meninas', { exact: true }).first().click();
  await editor.waitFor();
  const measure = async (name, gesture = false) => {
    if (gesture) await graph.evaluate((c) => c.scrollIntoView({ block: 'end' }));
    await page.waitForTimeout(700);
    await cdp.send('HeapProfiler.collectGarbage');
    const before = await metrics();
    const result = await page.evaluate(
      async ({ gesture }) => {
        const g = document.querySelector('app-graph canvas[aria-label]');
        const c = document.querySelector('app-ambient canvas');
        const bounds = c?.getBoundingClientRect();
        const visible = !!bounds && bounds.bottom > 0 && bounds.top < innerHeight;
        const frames = [],
          start = performance.now();
        let last = start;
        window.draws = { background: 0, graph: 0, points: 0 };
        while (last - start < 2300) {
          await new Promise(requestAnimationFrame);
          const now = performance.now();
          frames.push(now - last);
          last = now;
          if (gesture && frames.length <= 36) {
            const rect = g.getBoundingClientRect();
            g.dispatchEvent(
              new WheelEvent('wheel', {
                clientX: rect.left + 150,
                clientY: rect.top + 120,
                deltaY: Math.floor((frames.length - 1) / 6) % 2 ? 48 : -48,
                bubbles: true,
                cancelable: true,
              }),
            );
          }
        }
        const ms = last - start;
        return {
          visible,
          ms,
          fps: (frames.length * 1000) / ms,
          p95: frames.sort((a, b) => a - b)[Math.floor(frames.length * 0.95)],
          ...window.draws,
        };
      },
      { gesture },
    );
    const after = await metrics();
    console.log(
      JSON.stringify({
        name,
        ...result,
        heapMiB: before.JSHeapUsedSize / 1048576,
        taskMs: (after.TaskDuration - before.TaskDuration) * 1000,
      }),
    );
    if (gesture) assert(result.graph > 0);
    if (/static|offscreen|Classic|reduced|lost/.test(name)) assert.equal(result.background, 0);
    else assert(result.visible && result.background > 0);
  };
  assert.equal(await canvas.count(), 0);
  await measure('Classic');
  await choose('Flow');
  await canvas.waitFor();
  console.log(
    JSON.stringify(
      await canvas.evaluate((c) => {
        const gl = c.getContext('webgl2');
        return {
          renderer: gl.getParameter(
            gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL,
          ),
          width: c.width,
          height: c.height,
          load: performance.getEntriesByType('navigation')[0].loadEventEnd,
        };
      }),
    ),
  );
  // A continuous wheel stream outside Orbit must not starve the ambient loop.
  const drawsDuringScroll = await canvas.evaluate(async (element) => {
    const before = window.draws.background;
    for (let i = 0; i < 20; i++) {
      element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 4 }));
      document.dispatchEvent(new Event('scroll'));
      await new Promise(requestAnimationFrame);
    }
    return window.draws.background - before;
  });
  assert(drawsDuringScroll > 1);
  const levels = ['Low', 'Medium', 'High'];
  for (const q of levels) {
    await quality.selectOption(q);
    await measure(q);
  }
  await choose('Image');
  await toggle();
  await graph.waitFor();
  await page.waitForTimeout(2000);
  await measure('Classic + Orbit', true);
  await choose('Flow');
  for (const q of levels) {
    await quality.selectOption(q);
    await measure('Orbit + ' + q, true);
  }
  await toggle();
  const animation = editor.locator('input[type=checkbox]').first();
  await animation.uncheck();
  await measure('static');
  await animation.check();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await measure('reduced');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1360, height: 400 });
  await toggle();
  await graph.evaluate((c) => c.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(2000);
  await measure('offscreen');
  await page.setViewportSize({ width: 1360, height: 840 });
  await page.getByText('Perder contexto', { exact: true }).click();
  await page.locator('app-ambient:not(.ready)').waitFor();
  await measure('lost');
  await page.getByText('Liberar', { exact: true }).click();
  await canvas.waitFor({ state: 'detached' });
  assert.equal(await canvas.count(), 0);
  assert.deepEqual(errors, []);
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})();
