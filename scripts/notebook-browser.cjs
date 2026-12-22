const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  try {
    const base = 'http://localhost:4200',
      dir = process.cwd() + '/output/notebooks/';
    require('node:fs').mkdirSync(dir, { recursive: true });
    const a = await browser.newContext({
        baseURL: base,
        locale: 'es-ES',
        viewport: { width: 1440, height: 900 },
      }),
      b = await browser.newContext({ baseURL: base });
    const user = async (c, tag) => {
      const r = await c.request.post('/api/auth/register', {
        data: {
          email: 'book-review-' + Date.now() + tag + '@example.invalid',
          password: require('crypto').randomUUID(),
          name: 'Revisión',
        },
      });
      assert.equal(r.status(), 201);
    };
    await user(a, 'a');
    await user(b, 'b');
    assert.deepEqual(
      (await (await b.request.get('/api/me/notebooks/graph/general')).json()).nodes,
      [],
    );
    const mobile = await b.newPage();
    await mobile.setViewportSize({ width: 390, height: 844 });
    await mobile.emulateMedia({ colorScheme: 'light' });
    await mobile.addInitScript(() => localStorage.setItem('jano.theme', 'light'));
    await mobile.goto('/my-space?lang=en');
    await mobile.getByRole('button', { name: 'New notebook' }).first().waitFor();
    await mobile.waitForTimeout(1400);
    await mobile.screenshot({ path: dir + 'movil.png' });
    await mobile.setViewportSize({ width: 1366, height: 768 });
    await mobile.waitForTimeout(1100);
    await mobile.screenshot({ path: dir + 'vacio.png' });
    await mobile.close();
    const rows = await Promise.all(
      ['fruto-vivas-arbol-para-vivir-lecheria', 'fruto-vivas-club-tachira', 'fruto-vivas'].map(
        async (slug) => (await a.request.get('/api/entities/' + slug)).json(),
      ),
    );
    assert(rows.every((r) => r.id));
    const ids = rows.map((e) => e.id);
    for (const id of ids) await a.request.post('/api/me/saved/' + id);
    const collection = await (
      await a.request.post('/api/me/collections', { data: { name: 'Arquitectura y paisaje' } })
    ).json();
    assert(collection.id);
    for (const id of ids.slice(0, 2))
      assert(
        (await a.request.post('/api/me/collections/' + collection.id + '/entities/' + id)).ok(),
      );
    const post = async (path, data) => {
      const r = await a.request.post('/api/me/notebooks' + path, { data });
      assert.equal(r.status(), 201, await r.text());
      return r.json();
    };
    const create = await a.newPage();
    create.setDefaultTimeout(7500);
    await create.goto('/my-space?lang=es');
    await create.getByRole('button', { name: 'Nuevo cuaderno' }).first().click();
    const creator = create.locator('form.app-glass');
    await creator.locator('input[name=name]').fill('Estructura y luz en Fruto Vivas');
    await creator.getByRole('button', { name: 'Guardar' }).click();
    const add = create.locator('.strip select');
    for (const id of ids) {
      const response = create.waitForResponse((r) =>
        new URL(r.url()).pathname.endsWith('/items/' + id),
      );
      await add.selectOption(id);
      assert((await response).ok());
      await create.waitForTimeout(350);
    }
    await create.locator('.inspector textarea').fill('Apuntes sobre el clima y la estructura');
    await create.locator('.inspector').getByRole('button', { name: 'Guardar' }).click();
    await create.locator('.note-open').first().waitFor();
    await create.close();
    const [book] = await (await a.request.get('/api/me/notebooks')).json();
    assert.equal(book.items.length, 3);
    assert.equal(book.notes[0].entityId, null);
    assert.equal(
      (
        await b.request.post('/api/me/notebooks/' + book.id + '/notes', {
          data: { body: 'Otra nota' },
        })
      ).status(),
      404,
    );
    await post('/' + book.id + '/notes', {
      entityId: ids[0],
      comparedId: ids[1],
      body: 'Observación de prueba: la luz y la composición determinan la lectura. '.repeat(30),
      x: 0.33,
      y: 0.61,
    });
    await post('/' + book.id + '/notes', {
      entityId: ids[1],
      body: 'Detalle de la cubierta',
      x: 0.51,
      y: 0.48,
    });
    const link = await post('/links', {
      fromId: ids[0],
      toId: ids[1],
      notebookId: book.id,
      reason: 'La luz reflejada en el agua',
    });
    assert.equal((await b.request.get('/api/me/notebooks/graph/' + book.id)).status(), 404);
    assert.equal(
      (
        await b.request.patch('/api/me/notebooks/links/' + link.id, { data: { reason: 'Otro' } })
      ).status(),
      404,
    );
    assert.equal(
      (
        await a.request.post('/api/me/notebooks/links', {
          data: { fromId: ids[1], toId: ids[0], notebookId: book.id, reason: 'Duplicada' },
        })
      ).status(),
      409,
    );
    const page = await a.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.goto('/my-space?lang=es');
    await page.getByText(book.title, { exact: true }).first().waitFor();
    await page.locator('app-notebook-workspace app-jano-media .is-ready').first().waitFor();
    const shot = async (name) => {
      await page.waitForTimeout(1400);
      await page.screenshot({ path: dir + name + '.png', animations: 'disabled' });
    };
    const coverPath = '/api/me/notebooks/' + book.id + '/cover';
    assert.equal((await b.request.patch(coverPath, { data: { entityId: ids[1] } })).status(), 404);
    assert.equal(
      (await a.request.patch(coverPath, { data: { entityId: 'outside-notebook' } })).status(),
      404,
    );
    const notebookGraph = await (await a.request.get('/api/me/notebooks/graph/' + book.id)).json();
    for (const id of ids.slice(0, 2)) {
      const node = notebookGraph.nodes.find((n) => n.id === id);
      assert.match(node.image, /graph-thumbnail\?v=/);
      assert((await a.request.get(node.image)).ok());
    }
    await page.locator('.continue summary').click();
    await page.getByRole('button', { name: 'Elegir portada' }).click();
    const coverDialog = page.locator('.cover-dialog[open]');
    await coverDialog.getByText(rows[1].title, { exact: true }).click();
    await coverDialog.getByRole('button', { name: 'Guardar' }).click();
    await coverDialog.waitFor({ state: 'hidden' });
    await page.reload();
    await page.locator('.continue .is-ready img:visible').first().waitFor();
    assert.equal(
      await page.locator('.continue img:visible').first().getAttribute('alt'),
      rows[1].title,
    );
    assert((await a.request.patch(coverPath, { data: { entityId: null } })).ok());
    await page.reload();
    await page.locator('.continue .is-ready img:visible').first().waitFor();
    await shot('resumen');
    const hero = await page.locator('.continue').boundingBox();
    const preview = await page.locator('.preview').boundingBox();
    assert(hero.width > 1.8 * preview.width && Math.abs(hero.height - preview.height) < 2);
    await page.screenshot({ path: dir + 'resumen-completo.png', fullPage: true });
    for (const [tab, file] of [
      ['Guardados', 'guardados'],
      ['Colecciones', 'colecciones'],
      ['Cuadernos', 'cuadernos'],
      ['Notas', 'indice'],
    ]) {
      await page.getByRole('tab', { name: tab, exact: true }).click();
      if (tab === 'Notas') {
        const search = page.getByRole('searchbox', { name: 'Buscar en las notas' });
        await search.fill('texto inexistente');
        assert.equal(await page.locator('.note-open').count(), 0);
        await search.fill('');
        await search.blur();
        await page.locator('.cards .extract').first().waitFor();
        assert(
          await page
            .locator('.cards .extract')
            .evaluateAll((nodes) => nodes.length > 0 && nodes.every((n) => n.clientWidth > 200)),
        );
      }
      await shot(file);
    }
    await page.getByRole('tab', { name: 'Resumen' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    const close = page.locator('.app-chrome__header-toggle--close');
    if (await close.isVisible()) await close.click();
    await shot('movil-resumen');
    assert(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth,
      ),
    );
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByRole('button', { name: 'Retomar cuaderno' }).click();
    await page.getByRole('button', { name: 'Ver ficha' }).first().waitFor();
    await page.locator('.desk-head').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot('interior');
    const bookmark = page.locator('.art-caption button[aria-pressed]').first();
    for (const state of ['false', 'true']) {
      await bookmark.click();
      await page
        .locator('.art-caption button[aria-pressed="' + state + '"]')
        .first()
        .waitFor();
      assert.equal((await (await a.request.get('/api/me/notebooks')).json())[0].items.length, 3);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(600);
    if (await close.isVisible()) await close.click();
    await page.waitForTimeout(550);
    await page.screenshot({ path: dir + 'movil-cuaderno.png', fullPage: true });
    await page.locator('.inspector').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot('movil-notas');
    assert(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth,
      ),
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('.desk-head').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const mode = (name) =>
      page.locator('.desk-head').getByRole('button', { name, exact: true }).click();
    await mode('Comparar');
    const selects = page.locator('app-notebook-workspace .overview select');
    await selects.nth(1).selectOption(rows[1].slug);
    await page.getByRole('button', { name: 'Ver ficha' }).nth(1).waitFor();
    const viewer = page.locator('.desk app-graph').first();
    await viewer.locator('.image-zoom button').nth(1).click();
    await viewer.locator('.image-zoom__value').filter({ hasText: '114%' }).waitFor();
    await page
      .locator('.desk app-graph')
      .nth(1)
      .locator('img.image-stage__img:not(.is-loading)')
      .waitFor();
    await page.screenshot({ path: dir + 'comparacion.png', animations: 'disabled' });
    const draft = page.locator('.inspector textarea');
    await draft.fill('Borrador de comparación');
    await page.getByRole('button', { name: 'Ver ficha' }).nth(1).click();
    await page.locator('app-entity-detail-view .entity-information').scrollIntoViewIfNeeded();
    await page.locator('.desk-head').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot('ficha');
    await page
      .locator('.inspector')
      .getByRole('button', { name: /^Notas/ })
      .click();
    assert.equal(await draft.inputValue(), 'Borrador de comparación');
    assert.equal(await viewer.locator('.image-zoom__value').innerText(), '114%');
    await page.locator('.inspector .ds-btn[aria-pressed]').click();
    await viewer.locator('.image-mark-target').click();
    await viewer.locator('.image-mark').waitFor();
    await draft.fill('Marca de prueba');
    await page.locator('.inspector').getByRole('button', { name: 'Guardar' }).click();
    const savedMark = page.getByRole('button', { name: /Marca de prueba/ });
    await savedMark.waitFor();
    await page.setViewportSize({ width: 1150, height: 850 });
    await savedMark.click();
    await viewer.locator('.image-mark').waitFor();
    const mark = await viewer
      .locator('.image-mark')
      .evaluate((el) => [el.style.left, el.style.top]);
    assert(mark.every((v) => Number.parseFloat(v) >= 0 && Number.parseFloat(v) <= 100));
    await page.setViewportSize({ width: 1440, height: 900 });
    assert.equal(await selects.nth(1).inputValue(), rows[1].slug);
    await page.getByRole('button', { name: 'Descargar cuaderno' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar PDF' }).click();
    await (await download).saveAs(dir + 'cuaderno.pdf');
    const exportPanel = page
      .locator('dialog[open]')
      .filter({ has: page.getByRole('button', { name: 'Descargar PDF' }) });
    for (const checkbox of await exportPanel.getByRole('checkbox').all()) await checkbox.uncheck();
    const cleanFile = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar PDF' }).click();
    const cleanPath = await (await cleanFile).path();
    const cli = require('node:child_process').execFileSync;
    const full = cli('pdftotext', [dir + 'cuaderno.pdf', '-'], { encoding: 'utf8' });
    for (const text of ['Marca de prueba', 'Apuntes sobre el clima', 'La luz reflejada en el agua'])
      assert(full.includes(text));
    const clean = cli('pdftotext', [cleanPath, '-'], { encoding: 'utf8' });
    assert.doesNotMatch(
      clean,
      /Apuntes sobre el clima|Marca de prueba|Observación de prueba|La luz reflejada en el agua|Borrador de comparación|@example.invalid/,
    );
    assert.doesNotMatch(cli('pdfinfo', [cleanPath], { encoding: 'utf8' }), /^Author:/m);
    assert(!ids.some((id) => clean.includes(id)));
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('.preview canvas[aria-label="Spatial Orbit"]').waitFor();
    await page.locator('.space-tabs button').filter({ hasText: 'Notas' }).click();
    await savedMark.click();
    assert.equal(await draft.inputValue(), 'Marca de prueba');
    assert.equal(await page.locator('.inspector .note-open').count(), 4);
    await page
      .locator('.inspector .note-open')
      .last()
      .evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await page.locator('.desk-head').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot('notas');
    await page.setViewportSize({ width: 1366, height: 768 });
    await mode('Grafo del cuaderno');
    await page.locator('.graph-area').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.locator('.graph-area canvas[aria-label="Spatial Orbit"]').waitFor();
    await page.locator('.graph-area').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.locator('.graph-head').waitFor();
    await shot('grafo-cuaderno');
    const area = page.locator('.graph-area');
    await area.getByRole('button', { name: 'Acercar grafo' }).click();
    await area.locator('.graph-scale').filter({ hasText: '114%' }).waitFor();
    await mode('Comparar');
    await mode('Grafo del cuaderno');
    await area.locator('.graph-scale').filter({ hasText: '114%' }).waitFor();
    await area.locator('.graph-head summary').click();
    await area.getByRole('button', { name: 'Mis conexiones' }).click();
    await area.getByRole('button', { name: 'Todas las relaciones' }).click();
    await area.locator('.graph-head summary').click();
    await area.locator('.node-tools select').first().selectOption(ids[0]);
    await page.getByRole('button', { name: /^Conectar/ }).click();
    await page.getByRole('searchbox', { name: 'Elegir de la lista' }).scrollIntoViewIfNeeded();

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Conectar/ }).click();
    const form = page
      .locator('form')
      .filter({ has: page.getByRole('searchbox', { name: 'Elegir de la lista' }) });
    await form.locator('select').selectOption(ids[2]);
    const reason = form.locator('textarea');
    await reason.fill('Comparación del autor');
    await area.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot('conectar');
    await page.route('**/me/notebooks/links**', (route) =>
      route.fulfill({ status: 503, body: '{}' }),
    );
    await form.getByRole('button', { name: 'Guardar' }).click();
    await page.locator('app-notebook-workspace [role=alert]').waitFor();
    assert.equal(await reason.inputValue(), 'Comparación del autor');
    await page.unroute('**/me/notebooks/links**');
    await form.getByRole('button', { name: 'Guardar' }).click();
    await form.waitFor({ state: 'hidden' });
    assert(
      (await (await a.request.get('/api/me/notebooks/graph/' + book.id)).json()).links.some(
        (l) => l.reason === 'Comparación del autor',
      ),
    );
    assert.equal((await a.request.get('/api/me/notebooks/graph/general')).status(), 200);
    const graph = async (scope) =>
      await (await a.request.get('/api/me/notebooks/graph/' + scope)).json();
    assert((await graph('general')).links.some((l) => l.id === link.id));
    assert.equal((await b.request.get('/api/me/notebooks/' + book.id + '/export')).status(), 404);
    await page.reload();
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.locator('.preview canvas[aria-label="Spatial Orbit"]').waitFor();
    await page.locator('.space-tabs button').filter({ hasText: 'Grafo' }).click();
    await page.getByText('Comparación del autor', { exact: false }).first().waitFor();
    await area.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot('general');
    await page.addInitScript(() =>
      localStorage.setItem('jano:graph-environment', JSON.stringify({ mode: 'grid' })),
    );
    await page.goto('/entity/fruto-vivas');
    await page.locator('app-graph').first().waitFor();
    const expand = page.getByRole('button', { name: /Ver más conexiones/ }).first();
    if (await expand.isVisible()) await expand.click();
    await shot('original');
    await page
      .locator('app-graph .graph-stage')
      .first()
      .screenshot({ path: dir + 'original-mapa.png' });
    assert.equal((await a.request.delete('/api/me/saved/' + ids[0])).ok(), true);
    assert(!(await graph('general')).links.some((l) => l.id === link.id));
    assert((await graph(book.id)).links.some((l) => l.id === link.id));
    assert.equal(
      (
        await a.request.patch('/api/me/notebooks/links/' + link.id, {
          data: { reason: 'Motivo revisado' },
        })
      ).ok(),
      true,
    );
    assert.equal(
      (await graph(book.id)).links.find((l) => l.id === link.id).reason,
      'Motivo revisado',
    );
    assert.equal((await a.request.delete('/api/me/notebooks/links/' + link.id)).ok(), true);
    assert(!(await graph(book.id)).links.some((l) => l.id === link.id));
    const lone = await post('', { title: 'Prueba de una entidad', entityIds: [ids[2]] });
    assert.equal((await graph(lone.id)).nodes.length, 1);
    await page.goto('/my-space?lang=es');
    await page.locator('.preview canvas[aria-label="Spatial Orbit"]').waitFor();
    await page.getByRole('tab', { name: 'Cuadernos' }).click();
    await page.getByRole('button', { name: lone.title, exact: true }).first().click();
    await page.locator('.desk-head h2').filter({ hasText: lone.title }).waitFor();
    assert.equal(await savedMark.count(), 0);
    await mode('Grafo del cuaderno');
    await area.locator('canvas[aria-label="Spatial Orbit"]').waitFor();
    await mode('Explorar');
    await page.locator('.desk').getByRole('button', { name: 'Ver ficha' }).first().click();
    await page.locator('app-entity-detail-view .entity-information').waitFor();
    await page.getByRole('button', { name: 'Descargar cuaderno' }).click();
    const textDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar PDF' }).click();
    const textPath = await (await textDownload).path();
    assert.match(cli('pdftotext', [textPath, '-'], { encoding: 'utf8' }), /Fruto Vivas/);
    assert.equal(
      cli('pdfimages', ['-list', textPath], { encoding: 'utf8' }).trim().split('\n').length,
      2,
    );
    const canonical = await (await a.request.get('/api/entities/fruto-vivas/graph')).json();
    if (canonical.nodes?.length) {
      const same = await post('', {
        title: 'Fruto Vivas',
        entityIds: [ids[2], ...canonical.nodes.map((n) => n.id).filter((id) => id !== ids[2])],
      });
      await page.goto('/my-space?lang=es');
      await page.reload();

      await page.locator('.preview canvas[aria-label="Spatial Orbit"]').waitFor();
      await page.getByRole('tab', { name: 'Cuadernos' }).click();
      await page.getByRole('button', { name: same.title, exact: true }).first().click();
      await mode('Grafo del cuaderno');
      await area.locator('canvas[aria-label="Spatial Orbit"]').waitFor();
      await page.waitForTimeout(1000);
      await area.locator('.graph-stage').screenshot({ path: dir + 'privado-mapa.png' });
      console.log('same nodes', same.items.length, (await graph(same.id)).edges.length);
    }
    const candidates = [];
    for (let pageIndex = 1; pageIndex <= 3; pageIndex++) {
      const response = await b.request.get('/api/entities?limit=60&page=' + pageIndex);
      assert(response.ok());
      candidates.push(
        ...(await response.json()).items.filter(
          (item) => !candidates.some((previous) => previous.id === item.id),
        ),
      );
    }
    for (let i = 0; i < candidates.length; i += 8) {
      await Promise.all(
        candidates
          .slice(i, i + 8)
          .map(async (e) => assert((await b.request.post('/api/me/saved/' + e.id)).ok())),
      );
    }
    const library = await (await b.request.get('/api/me/notebooks/graph/general')).json();
    assert.equal(library.nodes.filter((n) => n.layer === 'base').length, candidates.length);
    assert.equal(library.links.length, 0);
    const large = await b.newPage();
    await large.setViewportSize({ width: 1440, height: 900 });
    await large.goto('/my-space?lang=en');
    await large.locator('.preview canvas[aria-label="Spatial Orbit"]').waitFor();
    await large.getByRole('tab', { name: /Graph/i }).click();
    await large
      .locator('.graph-area canvas[aria-label="Spatial Orbit"]')
      .waitFor({ timeout: 15000 });
    await large.locator('.graph-area').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await large.waitForTimeout(1400);
    await large.screenshot({ path: dir + 'biblioteca.png' });
    await large.close();
    const bridge = library.nodes.find((n) => n.layer === 'catalog');
    if (bridge) {
      const neighbors = [
        ...new Set(
          library.edges
            .filter((e) => e.source === bridge.id || e.target === bridge.id)
            .map((e) => (e.source === bridge.id ? e.target : e.source)),
        ),
      ];
      assert(neighbors.length >= 2);
      const subset = await b.request.post('/api/me/notebooks', {
        data: { title: bridge.label, entityIds: neighbors },
      });
      assert.equal(subset.status(), 201);
      assert.equal((await subset.json()).items.length, neighbors.length);
    }
    const isolated = [];
    for (const entity of candidates) {
      if (
        !library.edges.some(
          (edge) =>
            [edge.source, edge.target].includes(entity.id) &&
            isolated.some((id) => [edge.source, edge.target].includes(id)),
        )
      )
        isolated.push(entity.id);
      if (isolated.length === 5) break;
    }
    const pair = await post('', { title: 'Autor y obra', entityIds: [ids[0], ids[2]] });
    assert((await graph(pair.id)).edges.length > 0);
    const separate = await post('', { title: 'Entidades aisladas', entityIds: isolated });
    assert.equal((await graph(separate.id)).edges.length, 0);
    for (const example of [pair, separate]) {
      await page.reload();

      await page.locator('.preview canvas[aria-label="Spatial Orbit"]').waitFor();
      await page.getByRole('tab', { name: 'Cuadernos' }).click();
      await page.getByRole('button', { name: example.title, exact: true }).first().click();
      await mode('Grafo del cuaderno');
      await area.locator('canvas[aria-label="Spatial Orbit"]').waitFor();
      await page.waitForTimeout(700);
      await area
        .locator('.graph-stage')
        .screenshot({ path: dir + (example === pair ? 'par' : 'aisladas') + '.png' });
    }
    console.log('OK', candidates.length, 'guardados; puente:', Boolean(bridge));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
