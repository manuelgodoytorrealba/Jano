/* global document, ng, scrollTo, scrollY */
const { launch, verifyRenderer } = require('./graph-browser.cjs');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const out = process.env.GRAPH_OUTPUT || 'reports/spatial/parity';
mkdirSync(out, { recursive: true });
(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 840 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => localStorage.setItem('jano.locale', 'es'));
    const wait = async (n = 450) => p.waitForTimeout(n);
    const shot = async (n) => p.screenshot({ path: out + '/' + n + '.png' });
    async function open(slug) {
      await p.goto('http://localhost:4321/entity/' + slug);
      await p.locator('.spatial-host canvas').first().waitFor();
      assert.equal(await p.locator('select.engine').count(), 0);
      await p.waitForFunction(() => {
        const g = ng.getComponent(document.querySelector('app-graph'));
        return g?.engine() === 'Spatial Orbit' && g.scene?.spatial?.projection.nodes.size > 0;
      });
      await wait(900);
    }
    const snapshot = () =>
      p.evaluate(() => {
        const g = ng.getComponent(document.querySelector('app-graph'));
        const { projection, renderer } = g.scene.spatial;
        const r = renderer.domElement.getBoundingClientRect();
        const point = (n) => [n.x + r.left, n.y + r.top];
        return {
          engine: g.engine(),
          scale: g.spatialPercent(),
          node: g.selectedNodeId(),
          nodes: [...projection.nodes.values()].map((n) => ({
            slug: n.item.node.slug,
            id: n.item.node.id,
            point: point(n),
          })),
          edges: projection.strokes.map((e) => ({
            id: e.item.edge.id,
            body: e.item.edge.justification,
            source: e.item.edge.source,
            target: e.item.edge.target,
            point: point(e.mid),
          })),
          textures: renderer.info.memory.textures,
        };
      });
    async function hover(item, name) {
      await p.mouse.move(10, 300);
      await wait(280);
      await p.mouse.move(...item.point);
      await p.waitForFunction(
        (id) => ng.getComponent(document.querySelector('app-graph')).scene.tooltipAnchorId === id,
        item.id,
      );
      const card = p.locator('.graph-tooltip');
      await card.waitFor({ state: 'visible' });
      if (item.body)
        assert.equal(
          (await card.locator('.graph-tooltip__body').textContent()).trim(),
          item.body.trim(),
        );
      await wait(150);
      await shot(name);
    }
    await open('las-meninas');
    console.log('Orbit', await verifyRenderer(p));
    await shot('orbit');
    const start = await snapshot();
    assert.ok(start.textures > 1);
    await hover(
      start.nodes.find((n) => n.slug === 'barroco'),
      'nodo',
    );
    await p.waitForFunction(() => document.querySelector('.graph-tooltip img')?.naturalWidth > 0);
    await hover(
      start.edges.find(
        (e) => e.target === start.nodes.find((n) => n.slug === 'diego-velazquez').id,
      ),
      'relacion',
    );
    await p.mouse.move(10, 300);
    await wait();
    const sceneCanvas = p.locator('.spatial-host canvas:last-child').first();
    await sceneCanvas.focus();
    await p.keyboard.press(']');
    await p.locator('.graph-tooltip').waitFor({ state: 'visible', timeout: 2000 });
    await p.keyboard.press('Escape');
    await p.locator('.graph-tooltip').waitFor({ state: 'hidden', timeout: 2000 });
    console.log('Keyboard inspection and dismissal verified');
    const toggle = p.locator('.graph-utility-btn--images').first();
    await toggle.click();
    await p.locator('.graph-utility-btn--mode').first().click();
    await p.locator('[value="always"]').first().click();
    await p.waitForFunction(
      () => ng.getComponent(document.querySelector('app-graph')).labelsMode() === 'always',
    );
    await wait();
    await shot('simbolos');
    await toggle.click();
    await p.locator('.graph-progressive-disclosure__button--primary').first().click();
    await wait();
    assert.ok((await snapshot()).nodes.length > start.nodes.length);
    const picker = p.locator('app-graph-connection-picker').first();
    await picker.locator('.undo').click();
    await wait();
    assert.equal((await snapshot()).nodes.length, start.nodes.length);
    await picker.locator('.origins').click();
    await picker.getByRole('button', { name: /Diego Velázquez/ }).click();
    await picker.locator('.undo').waitFor();
    await wait();
    const connected = await snapshot();
    assert.equal(connected.nodes.length, start.nodes.length);
    assert.ok(connected.edges.length > start.edges.length);
    await picker.locator('.undo').click();
    await wait();
    assert.deepEqual(
      (await snapshot()).edges.map((e) => e.id),
      start.edges.map((e) => e.id),
    );
    await picker.locator('.graph-progressive-disclosure__button--primary').click();
    await wait();
    await p.locator('.graph-utility-btn--layers').first().click();
    await wait();
    await shot('capas');
    await p.locator('.graph-utility-btn--layers').first().click();
    await wait();
    {
      const before = await snapshot();
      await p.mouse.move(651, 584);
      await p.mouse.down();
      await p.mouse.move(765, 513, { steps: 10 });
      await p.mouse.up();
      await wait();
      const after = await snapshot();
      assert.notDeepEqual(before.nodes[1].point, after.nodes[1].point);
      assert.equal(before.node, after.node);
      console.log('Orbit rotation', before.nodes[1].point, after.nodes[1].point);
      await p.locator('.surface-controls button').last().click();
      await wait();
    }
    await p.evaluate(() => (document.documentElement.dataset.theme = 'light'));
    await wait();
    await shot('claro');
    await open('moda-masculina-cardigan');
    const data = await snapshot();
    const pair = data.edges.filter(
      (e) =>
        [e.source, e.target].sort().join() ===
        [data.edges[0].source, data.edges[0].target].sort().join(),
    );
    assert.equal(pair.length, 2);
    assert.notEqual(pair[0].body, pair[1].body);
    for (const [i, m] of pair.entries()) await hover(m, 'paralela-' + i);
    console.log(
      'Parallel edges verified',
      pair.map((e) => e.id),
    );
    await p.mouse.move(12, 300);
    await wait();
    await p.mouse.click(...data.nodes[1].point);
    await wait(850);
    assert.equal((await snapshot()).node, data.nodes[1].id);
    const panel = p.locator('.graph-context-panel');
    const explanations = await panel.locator('.graph-context-body section p').allTextContents();
    assert.deepEqual(
      explanations.map((text) => text.trim()).sort(),
      pair.map((e) => e.body.trim()).sort(),
    );
    await shot('seleccion');
    await p.keyboard.press('Escape');
    await panel.waitFor({ state: 'hidden', timeout: 2000 });
    await p.evaluate(() =>
      document
        .querySelector('.spatial-host canvas:last-child')
        .getContext('webgl2')
        .getExtension('WEBGL_lose_context')
        .loseContext(),
    );
    await p.locator('.graph-svg').first().waitFor();
    assert.deepEqual(errors, []);
    console.log('Selection and fallback verified');

    await open('las-meninas');
    const artist = (await snapshot()).nodes.find((n) => n.slug === 'diego-velazquez');
    await p.mouse.click(...artist.point);
    await wait(1200);
    const selected = (await snapshot()).nodes.filter(
      (n) => n.id === artist.id || n.slug === 'las-meninas',
    );
    const bounds = await panel.boundingBox();
    assert.equal(selected.length, 2);
    for (const {
      point: [x, y],
    } of selected) {
      assert.ok(x < bounds.x || y < bounds.y);
      assert.ok(
        await p.evaluate(
          ([x, y]) => !!document.elementFromPoint(x, y)?.closest('.graph-stage'),
          [x, y],
        ),
      );
    }
    assert.ok((await panel.innerText()).includes('1599–1660'));
    await shot('velazquez');
    await p.mouse.move(719, 340);
    await p.mouse.wheel(0, -150);
    await wait(800);
    const saved = await snapshot();
    assert.equal(saved.node, artist.id);
    await p.locator('.graph-context-read').first().click();
    await p.waitForURL('**/entity/diego-velazquez');
    await wait(800);
    await p.goBack();
    await p.waitForSelector('.spatial-host canvas');
    await wait(1500);
    const restored = await snapshot();
    assert.equal(restored.node, artist.id);
    assert.equal(restored.scale, saved.scale);
    const xy = (s) => s.nodes.find((n) => n.id === artist.id).point;
    assert.ok(xy(saved).every((v, i) => Math.abs(v - xy(restored)[i]) < 2));
    console.log(
      'Diego Velázquez, before and after Back',
      saved.scale,
      xy(saved),
      restored.scale,
      xy(restored),
    );
    await p.locator('.explorer-graph-pane .stage-focus-toggle').first().click();
    await p.waitForFunction(() => !!document.fullscreenElement);
    await p.keyboard.press('Escape');
    console.log('Fullscreen verified');

    // With saved filters the spatial scene can mount without an initialized SVG camera.
    await p.evaluate(() => {
      const g = ng.getComponent(document.querySelector('app-graph'));
      g.toggleEntityType(g.graph().nodes.find((n) => n.slug === 'clase-social').type);
    });
    await p.reload();
    await p.waitForSelector('.spatial-host canvas');
    await p.waitForFunction(
      () => {
        const g = ng.getComponent(document.querySelector('app-graph'));
        const nodes = g.renderedNodes();
        return nodes.length === 4 && nodes.every((n) => n.imageUrl);
      },
      null,
      { timeout: 5000 },
    );
    await wait();
    await shot('orbit-filtro-restaurado');
    console.log('Four thumbnails restored after filtered reload');

    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    mobile.on('pageerror', (e) => errors.push(e.message));
    await mobile.addInitScript(() => localStorage.setItem('jano.locale', 'es'));
    await mobile.goto('http://localhost:4321/entity/las-meninas');
    await mobile.getByText('Relaciones', { exact: true }).filter({ visible: true }).first().click();
    await mobile.locator('app-connections-invite button:visible').first().click();
    assert.equal(await mobile.locator('select.engine').count(), 0);
    const canvas = mobile.locator('.spatial-host canvas:last-child').first();
    await canvas.waitFor();
    await wait(1000);
    const box = await canvas.boundingBox();
    assert.ok(box.height > 680);
    await mobile.screenshot({ path: out + '/movil.png' });
    console.log('Mobile renderer', await verifyRenderer(mobile));
    const edge = await mobile.evaluate(() => {
      const g = ng.getComponent(document.querySelector('app-graph'));
      const s = g.scene.spatial;
      const { left, top } = s.renderer.domElement.getBoundingClientRect();
      const { item, mid } = s.projection.strokes.find(
        ({ mid, item }) =>
          item.edge.justification &&
          s.projection.pick(mid.x, mid.y, true, null).edge?.id === item.edge.id,
      );
      return { x: left + mid.x, y: top + mid.y, body: item.edge.justification };
    });
    await mobile.touchscreen.tap(edge.x, edge.y);
    const card = mobile.locator('.graph-tooltip');
    await card.waitFor({ state: 'visible', timeout: 2000 });
    await wait(800);
    assert.ok(await card.isVisible(), 'Touch card disappeared after lifting finger');
    assert.equal(await card.locator('img:visible').count(), 0);
    assert.equal(
      (await card.locator('.graph-tooltip__body').textContent()).trim(),
      edge.body.trim(),
    );
    const rect = await card.boundingBox();
    assert.ok(rect.x >= box.x && rect.x + rect.width <= box.x + box.width);
    assert.ok(rect.y >= box.y && rect.y + rect.height <= box.y + box.height);
    await mobile.screenshot({ path: out + '/movil-relacion.png' });
    await mobile.touchscreen.tap(box.x + 20, box.y + 20);
    await card.waitFor({ state: 'hidden', timeout: 1500 });
    console.log('Touch justification and dismissal verified');
    const session = await mobile.context().newCDPSession(mobile);
    const scale = () =>
      mobile.evaluate(() => ng.getComponent(document.querySelector('app-graph')).spatialPercent());
    const before = await scale();
    const touch = (type, offset) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd'
            ? []
            : [-1, 1].map((sign, i) => ({
                x: box.x + box.width * 0.5 + sign * offset,
                y: box.y + box.height * 0.52,
                id: i + 1,
              })),
      });
    await touch('touchStart', 40);
    for (let i = 1; i < 8; i++) await touch('touchMove', 40 + i * 6);
    await touch('touchEnd', 0);
    await wait();
    assert.ok((await scale()) > before);
    console.log('Mobile pinch', before, await scale());
    await verifyTablet(browser, 1280, 800);
    await verifyTablet(browser, 800, 1280);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();

async function verifyTablet(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
  });
  const session = await page.context().newCDPSession(page);
  await page.goto('http://localhost:4321/entity/las-meninas');
  await page.locator('.entity-open-map').waitFor();
  assert.equal(await page.locator('app-graph').count(), 0);
  const position = () => scrollY + document.querySelector('.app-shell__content').scrollTop;
  const box = await page.locator('.entity-mobile-media__open').boundingBox();
  for (let i = 0; i <= 12; i++) {
    await session.send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : i === 12 ? 'touchEnd' : 'touchMove',
      touchPoints:
        i === 12 ? [] : [{ x: box.x + box.width / 2, y: box.y + box.height * 0.75 - i * 18 }],
    });
  }
  await page.waitForFunction(
    () => scrollY + document.querySelector('.app-shell__content').scrollTop > 100,
  );
  await page.waitForTimeout(600);
  await page.locator('#entity-tab-relations').tap();
  await page.locator('#entity-panel-relations:visible').waitFor();
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
    const pane = document.querySelector('.app-shell__content');
    pane.scrollTop = pane.scrollHeight;
  });
  const map = page.locator('.entity-mobile-map__open button');
  await map.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const before = await page.evaluate(position);
  await map.tap();
  await page.locator('.graph-stage:visible').waitFor();
  await page.locator('.stage-focus-toggle:visible').first().tap();
  await page.waitForTimeout(600);
  const after = await page.evaluate(position);
  console.log('Tablet scroll and map return', width, before, after);
  assert.ok(Math.abs(before - after) < 2);
  await page.close();
}
