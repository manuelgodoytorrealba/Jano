/* global WheelEvent, document, ng, requestAnimationFrame, window */
// Run against the local development build only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 840 } });
    p.on('pageerror', (e) => console.error(e.message));
    await p.addInitScript(() => localStorage.setItem('jano.locale', 'es'));
    await p.goto('http://localhost:4321/lab/graph/las-meninas');
    await p.waitForFunction(
      () =>
        window.ng?.getComponent(document.querySelector('app-graph-lab'))?.create &&
        document.querySelector('.graph-node'),
    );
    const cdp = await p.context().newCDPSession(p);
    console.log(
      JSON.stringify({
        version: browser.version(),
        gpu: await p.evaluate(() => {
          const gl = document.createElement('canvas').getContext('webgl2');
          const name = gl.getParameter(
            gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL,
          );
          gl.getExtension('WEBGL_lose_context').loseContext();
          return name;
        }),
      }),
    );
    for (const size of [0, 50, 200, 500, 1000, 2000, 5000, 10000]) {
      for (const engine of size > 1000 ? 'BC' : 'ABC') {
        await cdp.send('HeapProfiler.collectGarbage');
        const result = await p.evaluate(
          async ({ size, engine }) => {
            const app = ng.getComponent(document.querySelector('app-graph-lab'));
            const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
            const two = async () => {
              await next();
              await next();
            };
            const now = () => performance.now();
            const heap = () => Math.round(performance.memory.usedJSHeapSize / 1048576);
            const before = heap();
            const real = app.data();
            let graph = real;
            if (size) {
              const nodes = Array.from({ length: size }, (_, i) => ({
                id: 's' + i,
                label: 'N' + i,
                type: 'ARTWORK',
                slug: '',
                degree: 0,
              }));
              const edges = [];
              function connect(i, j) {
                nodes[i].degree++;
                nodes[j].degree++;
                edges.push({
                  id: 'e' + edges.length,
                  source: nodes[i].id,
                  target: nodes[j].id,
                  relationType: 'TEST',
                  label: 'TEST',
                  directed: true,
                  weight: 1,
                  parallelIndex: 0,
                  parallelTotal: 1,
                });
              }
              for (let i = 1; i < size; i++) {
                connect(i, 0);
                if ([200, 1000, 5000].includes(size))
                  for (let k = 1; k <= 3 && k < i; k++) connect(i, i - k);
              }
              graph = {
                centerId: 's0',
                nodes,
                edges,
                entityTypes: ['ARTWORK'],
                relationTypes: ['TEST'],
              };
            }
            const time = now();
            app.data.set(graph);
            app.selected.set(graph.centerId);
            app.switchEngine(engine);
            await two();
            await two();
            const ready = now() - time;
            while (app.planar()?.graphLayoutActive && now() - time < 8000) await next();
            const stable = app.planar()?.graphLayoutActive ? null : now() - time;
            const target = document.querySelector(
              engine === 'A' ? '.graph-stage' : '.stage canvas',
            );
            if (!target || app.engine() !== engine) throw Error('Missing renderer ' + engine);
            const box = target.getBoundingClientRect();
            async function run() {
              const times = [];
              let last = now();
              const initial = app.scene?.snapshot().position.join();
              for (let i = 0; i < 36; i++) {
                target.dispatchEvent(
                  new WheelEvent('wheel', {
                    clientX: box.left + box.width * 0.52,
                    clientY: box.top + box.height * 0.52,
                    deltaY: i % 12 < 6 ? -48 : 48,
                    bubbles: true,
                    cancelable: true,
                  }),
                );
                await next();
                const t = now();
                times.push(t - last);
                if (i === 5 && initial && initial === app.scene.snapshot().position.join())
                  throw Error('Stationary camera ' + engine);
                last = t;
              }
              times.sort((a, b) => a - b);
              return {
                fps: 36000 / times.reduce((a, b) => a + b),
                p50: times[17],
                p95: times[34],
                max: times[35],
              };
            }
            const visible =
              engine === 'A' ? document.querySelectorAll('.graph-node').length : graph.nodes.length;
            const motion = await run();
            const used = heap();
            const measure = async (f) => {
              const t = now();
              f();
              await two();
              return now() - t;
            };
            const selection = await measure(() => app.choose(graph.nodes[1].id));
            const extra = {};
            if (!size) {
              await new Promise((r) => setTimeout(r, 600));
              if (engine !== 'A') {
                app.names.set(false);
                app.render();
                await two();
                extra.noNames = await run();
                app.names.set(true);
                app.images.set(false);
                app.render();
                await two();
                extra.noImage = await run();
                app.images.set(true);
              }
              extra.filter = await measure(() => app.changeFilter(real.edges[0].relationType));
              app.changeFilter('');
              await two();
              const t = now();
              app.load(real.nodes[1].slug);
              while (app.busy() && now() - t < 10000) await next();
              await two();
              extra.expand = now() - t;
              extra.expanded = app.data().nodes.length;
              if (!app.previous.length) throw Error('Expansion failed');
              app.collapse();
              await two();
            }
            app.data.set(real);
            app.selected.set(real.centerId);
            app.switchEngine('A');
            await two();
            return {
              engine,
              size: graph.nodes.length,
              edges: graph.edges.length,
              visible,
              ready,
              stable,
              ...motion,
              before,
              used,
              selection,
              ...extra,
              remainingCanvas: document.querySelectorAll('.stage canvas').length,
            };
          },
          { size, engine },
        );
        await cdp.send('HeapProfiler.collectGarbage');
        result.after = await p.evaluate(() =>
          Math.round(performance.memory.usedJSHeapSize / 1048576),
        );
        console.log(
          JSON.stringify(result, (_, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)),
        );
        assert.equal(result.remainingCanvas, 0);
        assert.equal(result.visible, result.size);
      }
    }
  } finally {
    await browser.close();
  }
})();
