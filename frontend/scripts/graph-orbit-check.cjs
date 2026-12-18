/* global MutationObserver, PointerEvent, document, g, lastRenderer, ng, originalSvg, requestAnimationFrame, window */
const { launch, verifyRenderer } = require('./graph-browser.cjs');
const assert = require('node:assert/strict');

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1360, height: 840 } });
    const cdp = await page.context().newCDPSession(page);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('jano.locale', 'es'));
    await page.goto('http://localhost:4321/entity/las-meninas');
    await page.waitForSelector('.spatial-host canvas');
    await page.evaluate(() =>
      ng.getComponent(document.querySelector('app-graph')).changeEngine('SVG'),
    );
    await page.waitForSelector('.graph-node');
    await page.waitForTimeout(1000);
    await page.evaluate(() => {
      window.g = ng.getComponent(document.querySelector('app-graph'));
      g.showMoreRelationships();
    });
    await page.evaluate(
      () => (window.originalSvg = new WeakRef(document.querySelector('.graph-svg'))),
    );
    const cycles = Number(process.env.GRAPH_CYCLES ?? 16);
    assert.ok(Number.isSafeInteger(cycles) && cycles > 0);
    const memory = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize } = await cdp.send('Runtime.getHeapUsage');
      const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
      return { heapMiB: +(usedSize / 1048576).toFixed(2), nodes, jsEventListeners };
    };
    for (let i = 0; i < cycles; i++) {
      await page.evaluate(() => g.changeEngine('Spatial Orbit'));
      await page.waitForFunction(() => g.scene?.spatial?.projection.strokes.length === 14);
      await page.waitForTimeout(250);
      const renderer = await verifyRenderer(page);
      if (process.argv.includes('--cards')) {
        console.log(JSON.stringify({ renderer, browser: browser.version() }));
        for (let batch = 0; batch <= 8; batch++) {
          if (batch)
            await page.evaluate(async () => {
              const s = g.scene.spatial;
              const { left, top } = s.renderer.domElement.getBoundingClientRect();
              const frame = () => new Promise(requestAnimationFrame);
              for (let j = 0; j < 25; j++) {
                const stroke = s.projection.strokes[j % s.projection.strokes.length];
                const event = new PointerEvent('pointermove', {
                  pointerType: 'mouse',
                  clientX: left + stroke.mid.x,
                  clientY: top + stroke.mid.y,
                });
                g.onEdgeHover(event, stroke.item.edge);
                await frame();
                await frame();
                if (document.querySelector('.graph-tooltip')?.style.visibility !== 'visible')
                  throw Error('Missing edge card');
                g.dismissTooltip();
                await frame();
              }
            });
          console.log(JSON.stringify({ cards: batch * 25, ...(await memory()) }));
        }
        assert.deepEqual(errors, []);
        return;
      }
      if (!i) {
        const point = await page.evaluate(() => {
          const s = g.scene.spatial;
          const canvas = s.renderer.domElement;
          const box = canvas.getBoundingClientRect();
          const stroke = s.projection.strokes.find(
            (x) => g.graphDerived().nodeMap.get(x.item.edge.target)?.slug === 'diego-velazquez',
          );
          canvas.addEventListener(
            'pointermove',
            () => {
              const start = performance.now();
              window.cardTime = null;
              const observer = new MutationObserver(() => {
                const card = document.querySelector('.graph-tooltip');
                if (card?.style.visibility !== 'visible') return;
                observer.disconnect();
                window.cardTime = +(performance.now() - start).toFixed(2);
              });
              observer.observe(canvas.closest('.graph-stage'), {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['style'],
              });
            },
            true,
          );
          return { x: box.left + stroke.mid.x, y: box.top + stroke.mid.y, id: stroke.item.edge.id };
        });
        const samples = [];
        for (let j = 0; j < 13; j++) {
          await page.mouse.move(10, 300);
          await page.waitForTimeout(300);
          const start = performance.now();
          await page.mouse.move(point.x, point.y);
          await page.locator('.graph-tooltip').waitFor({ state: 'visible', timeout: 2000 });
          const driverMs = +(performance.now() - start).toFixed(2);
          const cardMs = await page.evaluate((id) => {
            if (g.scene.tooltipAnchorId !== id) throw Error('Wrong edge');
            return window.cardTime;
          }, point.id);
          assert.ok(Number.isFinite(cardMs));
          if (j) samples.push({ cardMs, driverMs });
        }
        await page.mouse.move(10, 300);
        await page.waitForTimeout(300);
        console.log(JSON.stringify({ samples, renderer, browser: browser.version() }));
        if (process.argv.includes('--hover')) break;
      }
      await page.evaluate(() => (window.lastRenderer = g.scene.spatial.renderer));
      await page.evaluate(() => g.changeEngine('SVG'));
      await page.waitForSelector('.spatial-host canvas');
      await page.evaluate(() =>
        ng.getComponent(document.querySelector('app-graph')).changeEngine('SVG'),
      );
      await page.waitForSelector('.graph-node');
      await page.evaluate(() => {
        if (
          lastRenderer.info.memory.geometries ||
          lastRenderer.info.memory.textures ||
          !lastRenderer.getContext().isContextLost() ||
          document.querySelector('.spatial-host canvas')
        )
          throw Error('Renderer retained');
        if (document.querySelector('.graph-svg') !== originalSvg.deref())
          throw Error('SVG recreated');
        delete window.lastRenderer;
      });
      console.log(JSON.stringify({ cycle: i + 1, ...(await memory()) }));
    }
    if (!process.argv.includes('--hover')) {
      await page.evaluate(() => g.changeEngine('Spatial Orbit'));
      await page.waitForFunction(() => g.scene?.spatial?.projection.strokes.length === 14);
      await page.waitForTimeout(500);
      for (const reducedMotion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion });
        await page.evaluate(() => g.showFewerRelationships());
        await page.waitForFunction(() => g.scene.spatial.projection.nodes.size < 15);
        await page.waitForTimeout(400);
        const frames = await page.evaluate(async () => {
          const s = g.scene.spatial;
          const frame = () => s.renderer.info.render.frame;
          const before = frame();
          g.showMoreRelationships();
          await new Promise((resolve) => setTimeout(resolve, 750));
          const end = frame();
          await new Promise((resolve) => setTimeout(resolve, 300));
          return {
            added: g.arrivalNodeIds().size,
            total: s.projection.nodes.size,
            draws: end - before,
            idle: frame() - end,
          };
        });
        console.log(JSON.stringify({ reducedMotion, ...frames }));
        assert.ok(frames.added > 0);
        assert.equal(frames.total, 15);
        assert.equal(frames.idle, 0);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
