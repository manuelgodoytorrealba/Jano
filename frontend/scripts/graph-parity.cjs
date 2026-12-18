/* global PointerEvent, WheelEvent, document, ng, requestAnimationFrame, window */
// Dev-only. Feed fixed positions through the same component to isolate rendering and input.
const { launch, verifyRenderer } = require('./graph-browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1360, height: 840 } });
    const cdp = await page.context().newCDPSession(page);
    const failures = [];
    page.on('pageerror', (e) => {
      failures.push(e.message);
      console.error(e.message);
    });
    await page.addInitScript(() => localStorage.setItem('jano.locale', 'es'));
    await page.goto('http://localhost:4321/entity/las-meninas');
    await page.waitForSelector('.spatial-host canvas');
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const g = (window.component = ng.getComponent(document.querySelector('app-graph')));
      window.sample = g.graph();
      window.positions = structuredClone(g.positions);
      g.showMoreRelationships();
    });
    await page.waitForTimeout(500);
    for (const count of [15, 50, 200, 500, 1000, 5000, 10000]) {
      for (const mode of count > 1000 ? ['Spatial Orbit'] : ['SVG', 'Spatial Orbit']) {
        await page.evaluate(
          async ({ count, mode }) => {
            const g = window.component,
              base = window.sample;
            sessionStorage.removeItem('jano:spatial:' + mode + ':n0');
            g.changeEngine(mode);
            const raf = () => new Promise(requestAnimationFrame);
            await raf();
            await raf();
            if (mode !== 'SVG') {
              for (let i = 0; i < 240 && !g.scene?.spatial; i++) await raf();
              if (!g.scene?.spatial) throw Error('Missing spatial renderer');
            }
            g.stabilizeGraphLayout();
            const data = structuredClone(base);
            if (count !== base.nodes.length) {
              data.nodes = Array.from({ length: count }, (_, i) => ({
                ...base.nodes[i % base.nodes.length],
                id: 'n' + i,
                degree: i ? 2 : count - 1,
              }));
              data.edges = Array.from({ length: count - 1 }, (_, i) => ({
                ...base.edges[i % base.edges.length],
                id: 'e' + i,
                source: 'n0',
                target: 'n' + (i + 1),
              }));
              data.centerId = 'n0';
              g.positions = Object.fromEntries(
                data.nodes.map(({ id }, i) => {
                  const radius = Math.sqrt(i) * 88;
                  return [id, { x: radius * Math.cos(i * 2.4), y: radius * Math.sin(i * 2.4) }];
                }),
              );
            } else g.positions = structuredClone(window.positions);
            g.graph.set(data);
            g.selectedNodeId.set(data.centerId);
            g.revealedNodeIds.set(new Set(data.nodes.map((n) => n.id)));
            g.imagesEnabled.set(true);
            g.labelsMode.set('auto');
            g.renderTick.update((v) => v + 1);
            await raf();
            await raf();
            g.resetGraphView(false);
            g.scene?.spatial?.reset();
          },
          { count, mode },
        );
        await page.waitForTimeout(450);
        await cdp.send('HeapProfiler.collectGarbage');
        const result = await page.evaluate(
          async ({ count, mode }) => {
            const g = window.component,
              s = g.scene.spatial,
              renderer = s?.renderer;
            const canvas = document.querySelector(
              s ? '.spatial-host canvas:last-child' : '.graph-stage',
            );
            const box = canvas.getBoundingClientRect();
            const frame = () => new Promise(requestAnimationFrame);
            const now = () => performance.now();
            const heap = () => Math.round(performance.memory.usedJSHeapSize / 1048576);
            const data = {
              count,
              mode,
              visible: g.renderedNodes().length,
              edges: g.renderedEdges().length,
              heap: heap(),
              textures: renderer?.info.memory.textures,
              calls: renderer?.info.render.calls,
            };
            const idle = renderer?.info.render.frame;
            for (let i = 0; i < 8; i++) await frame();
            if (renderer) {
              data.idleFrames = renderer.info.render.frame - idle;
              data.submitted = s.projection.nodes.size;
              const strokes = s.projection.strokes;
              if (strokes.length) {
                const runs = count > 1000 ? 20 : 100;
                const start = now();
                for (let i = 0; i < runs; i++) {
                  const { x, y } = strokes[(i * 17) % strokes.length].mid;
                  s.projection.pick(x, y, false, null);
                }
                data.pickMeanUs = ((now() - start) * 1000) / runs;
              }
            }
            const measure = async (f) => {
              const t = now();
              f();
              await frame();
              await frame();
              return now() - t;
            };
            async function gesture(rotate) {
              const deltas = [];
              const n = count >= 5000 ? 8 : 16;
              const point = {
                clientX: box.left + box.width * 0.065,
                clientY: box.top + box.height * 0.84,
                bubbles: true,
                cancelable: true,
              };
              if (rotate) {
                canvas.setPointerCapture = () => {};
                canvas.releasePointerCapture = () => {};
                canvas.dispatchEvent(
                  new PointerEvent('pointerdown', {
                    ...point,
                    pointerId: 1,
                    isPrimary: true,
                    pointerType: 'mouse',
                    buttons: 1,
                  }),
                );
              }
              await frame();
              let last = now();
              const before = renderer?.info.render.frame;
              for (let i = 0; i < n; i++) {
                const sign = i % 8 < 4 ? 1 : -1;
                if (rotate) {
                  point.clientX += sign * 5;
                  canvas.dispatchEvent(
                    new PointerEvent('pointermove', {
                      ...point,
                      pointerId: 1,
                      isPrimary: true,
                      pointerType: 'mouse',
                      buttons: 1,
                    }),
                  );
                } else
                  canvas.dispatchEvent(new WheelEvent('wheel', { ...point, deltaY: sign * 40 }));
                await frame();
                const t = now();
                deltas.push(t - last);
                last = t;
              }
              if (rotate)
                canvas.dispatchEvent(
                  new PointerEvent('pointerup', {
                    ...point,
                    pointerId: 1,
                    isPrimary: true,
                    pointerType: 'mouse',
                  }),
                );
              delete canvas.setPointerCapture;
              delete canvas.releasePointerCapture;
              if (renderer && renderer.info.render.frame === before)
                throw Error('Stationary ' + mode);
              deltas.sort((a, b) => a - b);
              return {
                fps: (n * 1000) / deltas.reduce((a, b) => a + b),
                p50: deltas[Math.floor(n / 2)],
                p95: deltas[Math.ceil(n * 0.95) - 1],
              };
            }
            data.zoom = await gesture(false);
            if (count <= 1000) {
              const d = g.graph();
              data.selection = await measure(() => g.selectedNodeId.set(d.nodes[1].id));
              data.filter = await measure(() => g.toggleRelationType(d.edges[0].relationType));
              await measure(() => g.toggleRelationType(d.edges[0].relationType));
              g.selectedNodeId.set(d.centerId);
              const ids = new Set(d.nodes.slice(0, -4).map((n) => n.id));
              await measure(() => g.revealedNodeIds.set(ids));
              data.addFour = await measure(() =>
                g.revealedNodeIds.set(new Set(d.nodes.map((n) => n.id))),
              );
              for (const [images, labels, key] of [
                [false, 'auto', 'noImages'],
                [true, 'hidden', 'noLabels'],
                [true, 'always', 'always'],
              ]) {
                g.imagesEnabled.set(images);
                g.labelsMode.set(labels);
                await frame();
                await frame();
                await frame();
                data[key] = await gesture(false);
              }
              g.labelsMode.set('auto');
              await frame();
              await frame();
            }
            if (s) data.rotate = await gesture(true);
            data.endHeap = heap();
            return data;
          },
          { count, mode },
        );
        if (mode !== 'SVG') result.renderer = await verifyRenderer(page);
        result.browser = browser.version();
        assert.equal(result.visible, count);
        assert.deepEqual(failures, []);
        if (count === 15) {
          await page.waitForTimeout(1500);
          const points = await page.evaluate(() => {
            const g = window.component,
              s = g.scene.spatial;
            if (!s)
              return ['.graph-node__shape', '.graph-edge-hit'].map((sel) => {
                const el = document.querySelector(sel);
                const b = el.getBoundingClientRect();
                return [b.left + b.width / 2, b.top + b.height / 2];
              });
            const r = document.querySelector('.spatial-host').getBoundingClientRect();
            return [[...s.projection.nodes.values()][0], s.projection.strokes[0].mid].map((n) => [
              n.x + r.left,
              n.y + r.top,
            ]);
          });
          for (const [i, [x, y]] of points.entries()) {
            await page.mouse.move(10, 300);
            await page.waitForTimeout(280);
            const start = performance.now();
            await page.mouse.move(x, y);
            await page.locator('.graph-tooltip').waitFor({ state: 'visible', timeout: 2000 });
            result[i ? 'edgeHover' : 'nodeHover'] = performance.now() - start;
            await page.mouse.move(10, 300);
          }
        }
        result.disposal = await page.evaluate(async () => {
          const g = window.component;
          const renderer = g.scene.spatial?.renderer;
          if (!renderer) return null;
          const gl = renderer.getContext();
          g.graph.set(window.sample);
          g.positions = structuredClone(window.positions);
          g.selectedNodeId.set(window.sample.centerId);
          g.revealedNodeIds.set(new Set(window.sample.nodes.map((n) => n.id)));
          g.changeEngine('SVG');
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          return {
            canvas: document.querySelectorAll('.spatial-host canvas').length,
            textures: renderer.info.memory.textures,
            lost: gl.isContextLost(),
          };
        });
        if (result.disposal) {
          assert.equal(result.disposal.canvas, 0);
          assert.equal(result.disposal.textures, 0);
        }
        await cdp.send('HeapProfiler.collectGarbage');
        result.after = await page.evaluate(() =>
          Math.round(performance.memory.usedJSHeapSize / 1048576),
        );
        console.log(
          JSON.stringify(result, (_, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)),
        );
      }
    }
  } finally {
    await browser.close();
  }
})();
