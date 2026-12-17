const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const origin = 'http://localhost:4721';
const email = 'commerce-' + randomUUID() + '@example.test';
const path = '/research/dt26-research-dante-madrid';
const customer = randomUUID();
const snapshot = 'docs/commerce-captures/';
const sql = (query) =>
  execFileSync(
    'docker',
    [
      'exec',
      'infra-db-1',
      'psql',
      '-XAt',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'jano',
      '-d',
      'jano_commerce_qa',
      '-c',
      query,
    ],
    { encoding: 'utf8' },
  ).trim();

(async () => {
  const catalog = await (await fetch(origin + '/api/commerce/catalog')).json();
  assert(catalog.sandbox && !catalog.sales);
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, locale: 'es-ES' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => {
    await page.evaluate(() => globalThis.document.fonts.ready);
    await page.screenshot({ path: snapshot + name + '.png', animations: 'disabled' });
  };
  try {
    const modal = page.locator('app-publication-access dialog[open]');
    const listPath = origin + '/api/public/research';
    const rows = async () => (await page.request.get(listPath)).json();
    const projects = await rows();
    assert(projects.length > 1 && projects.every((p) => p.offer.locked && !p.scope));
    const edition = projects.find((p) => '/research/' + p.id === path).offer.versionId;
    for (const p of projects) {
      const response = await page.request.get(listPath + '/' + p.id);
      assert.match(response.headers()['cache-control'], /no-store/);
      const data = await response.json();
      assert(data.offer.locked && !data.scope);
      for (const field of ['outlineSections', 'entities', 'sources', 'relations', 'related'])
        assert.deepEqual(data[field], []);
      assert.equal(
        (await page.request.get(listPath + '/' + p.id + '?edition=' + p.offer.versionId)).status(),
        404,
      );
    }
    await page.goto(origin + '/research?lang=es', { waitUntil: 'domcontentloaded' });
    const firstCover = page.locator('.explorer3d__active-link');
    await firstCover.waitFor({ state: 'attached' });
    assert.equal(await firstCover.locator('app-publication-lock').count(), 1);
    await page.mouse.move(700, 400);
    const cover = page.locator('.explorer3d__active-link.is-visible');
    await cover.locator('app-publication-lock').waitFor();
    await shot('research-locked');
    await cover.click();
    await modal.waitFor();
    assert.equal(new URL(page.url()).pathname, '/research');
    assert.equal(await modal.getByRole('radio').count(), 2);
    assert.match(await modal.innerText(), /3 €/);
    assert.match(await modal.innerText(), /8 €\/mes/);
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'hidden' });
    assert(await cover.evaluate((el) => globalThis.document.activeElement === el));
    await page.locator('.explorer3d__info-toggle').click();
    await page.locator('.explorer3d__summary').first().waitFor();
    await page.locator('.explorer3d__cta').click();
    await modal.waitFor();
    await modal.locator('.close').click();
    await modal.waitFor({ state: 'hidden' });
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Lista' }).click();
    const cards = page.locator('.entity-card');
    await cards.first().waitFor();
    assert.equal(await cards.locator('app-publication-lock').count(), projects.length);
    await cards.last().press('Enter');
    await modal.waitFor();
    await page.mouse.click(10, 10);
    await modal.waitFor({ state: 'hidden' });
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: 'en-US',
    });
    await mobile.addInitScript(() => globalThis.localStorage.setItem('jano.theme', 'light'));
    await mobile.goto(origin + '/research?lang=en', { waitUntil: 'networkidle' });
    await mobile.locator('.explorer-totem__card--active .explorer-totem__card-link').tap();
    const mobileModal = mobile.locator('app-publication-access dialog[open]');
    await mobileModal.waitFor();
    assert.match(await mobileModal.innerText(), /Subscribe/);
    assert(await mobileModal.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await mobile.close();
    const atlas = await page.request.get(origin + '/api/entities/moda-masculina-atlas');
    const body = await atlas.json();
    assert(!body.translations && !JSON.stringify(body).includes('Un traje no es solamente'));
    for (const lang of ['es', 'en']) {
      const response = await page.goto(origin + '/jano?lang=' + lang, { waitUntil: 'networkidle' });
      const html = await response.text();
      assert(
        html.includes('lang="' + lang + '"') &&
          html.includes('rel="canonical"') &&
          html.includes('application/ld+json'),
      );
      assert.match(
        await page.locator('.hero h1').innerText(),
        lang === 'es' ? /La cultura/ : /Culture/,
      );
      if (lang === 'es') await shot('landing-es');
      const nodes = page.locator('.tree button');
      await nodes.first().focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await page.locator('.tree button:nth-child(2)[aria-pressed=true]').waitFor();
      assert.equal(await nodes.nth(1).getAttribute('aria-pressed'), 'true');
      await page
        .locator('.chapter')
        .first()
        .evaluate((el) => el.scrollIntoView({ block: 'center' }));
      if (lang === 'es') await shot('connections');
      await page.evaluate(() => localStorage.setItem('jano.theme', 'light'));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
      assert(await page.locator('.sheet').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      if (lang === 'en') await shot('mobile-en');
      await page.setViewportSize({ width: 1280, height: 860 });
      await page.evaluate(() => localStorage.setItem('jano.theme', 'dark'));
      const publication = await page.goto(origin + path + '?lang=' + lang, {
        waitUntil: 'networkidle',
      });
      assert.match(publication.headers()['cache-control'], /no-store/);
      const preview = await publication.text();
      assert(preview.includes('isAccessibleForFree') && preview.includes('app-offer'));
      const hidden = sql(
        `SELECT left(s->>'content',90) FROM "PublicationVersion",jsonb_array_elements(sections) WITH ORDINALITY AS item(s,n) WHERE "projectId"='dt26-research-dante-madrid' AND n=1 ORDER BY "PublicationVersion".id DESC LIMIT 1`,
      );
      assert(hidden.length > 20 && !preview.includes(hidden));
      assert(
        !preview.includes('class="publication__chapter') &&
          !preview.includes('class="publication__graph'),
      );
      const offer = page.locator('app-offer');
      await modal.waitFor();
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.publication__chapter,.publication__tabs').count(), 0);
      await page.locator('button.publication__access').click();
      await modal.waitFor();
      assert.match(
        await offer.innerText(),
        lang === 'es' ? /Ventas desactivadas/ : /Sales are disabled/,
      );
      if (lang === 'es') await shot('preview');
    }
    const intent = path + '?lang=es&access=membership';
    await page.goto(origin + intent, { waitUntil: 'networkidle' });
    await modal.locator('a.action').click();
    await page.locator('a[href^="/register"]').click();
    await page.locator('[formcontrolname="name"]').fill('Jano QA');
    await page.locator('[formcontrolname="email"]').fill(email);
    await page.locator('[formcontrolname="password"]').fill(randomUUID());
    await page.locator('.beta-auth-submit').click();
    await page.waitForURL(origin + intent);
    await modal.waitFor();
    assert(await modal.locator('input[value=membership]').isChecked());
    assert.equal(await page.locator('.publication__chapter').count(), 0);
    // The isolated QA container uses development mail. Never log the one-use URL.
    const mail = execFileSync(
      'docker',
      [
        'exec',
        'jano-commerce-qa-api',
        'sh',
        '-ec',
        'cat "$(ls -t /tmp/jano-mail-*/message.txt | head -1)"',
      ],
      { encoding: 'utf8' },
    );
    const verification = new URL(
      mail.match(/http:\/\/localhost:4721\/verify-email\?\S+/)?.[0] ?? origin,
    );
    assert(verification.hash && !verification.searchParams.has('token'));
    assert.equal(verification.searchParams.get('publication'), path.split('/').pop());
    assert.equal(verification.searchParams.get('access'), 'membership');
    try {
      await page.goto(verification.href, { waitUntil: 'networkidle' });
      await page.locator('app-verify-email a[href="' + path + '?access=membership"]').click();
      await page.waitForURL(origin + path + '?access=membership');
      await modal.waitFor();
      assert(await modal.locator('input[value=membership]').isChecked());
    } catch {
      throw new Error('Verification did not return to the publication');
    }
    assert.equal(
      sql(`SELECT "emailVerifiedAt" IS NOT NULL FROM "User" WHERE email='${email}'`),
      't',
    );
    const account = await page.goto(origin + '/membership?lang=es', { waitUntil: 'networkidle' });
    assert.match(account.headers()['x-robots-tag'], /noindex/);
    assert.match(account.headers()['cache-control'], /no-store/);
    await page.getByText('Aún no tienes pedidos.').waitFor();
    const plans = page.locator('.plans');
    assert.match(await plans.innerText(), /8 €\/mes/);
    assert.match(await plans.innerText(), /3 €.*por investigación/);
    assert.equal(await plans.locator('.subscribe').count(), 0);
    // Exercise the dialog on the isolated site without enabling Checkout on the server.
    const billing = await (await page.request.get(origin + '/api/commerce/library')).json();
    billing.membershipOffer.enabled = true;
    await page.route('**/api/commerce/library*', (route) => route.fulfill({ json: billing }));
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Pasar a Premium/ }).waitFor();
    await shot('library');
    billing.portal = true;
    billing.orders = [
      {
        id: 'qa-pending',
        kind: 'membership',
        state: 'pending',
        amount: 800,
        consentAt: new Date().toISOString(),
        payments: [],
        version: null,
      },
    ];
    await page.reload({ waitUntil: 'networkidle' });
    const resume = page.getByRole('button', { name: /Retomar el pago/ });
    await resume.waitFor();
    assert.match(await page.locator('.status').innerText(), /JANO Free/);
    await resume.click();
    const checkout = page.getByRole('dialog');
    assert.equal(await checkout.getByRole('radio').count(), 0);
    const submit = checkout.locator('app-offer button');
    assert.match(await submit.innerText(), /8 €\/mes/);
    await shot('library-checkout');
    for (const box of await checkout.getByRole('checkbox').all()) {
      assert(await submit.isDisabled());
      await box.check();
    }
    await checkout.locator('app-offer button:enabled').waitFor();
    await page.keyboard.press('Escape');
    await checkout.waitFor({ state: 'hidden' });
    await resume.click();
    assert(await submit.isDisabled());
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => localStorage.setItem('jano.theme', 'light'));
    await page.goto(origin + '/membership?lang=en', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Resume checkout/ }).waitFor();
    assert(await page.locator('.sheet').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await shot('library-mobile');
    billing.membershipProcessing = true;
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText(/checking your payment/).waitFor();
    assert.equal(await page.locator('.subscribe').count(), 0);
    await page.unroute('**/api/commerce/library*');
    await page.evaluate(() => localStorage.setItem('jano.theme', 'dark'));
    await page.setViewportSize({ width: 1280, height: 860 });
    assert.equal((await page.request.get(origin + '/api/admin/commerce')).status(), 403);
    // Only the disposable account in the QA clone is promoted.
    assert.equal(sql(`UPDATE "User" SET role='ADMIN' WHERE email='${email}'`), 'UPDATE 1');
    await page.goto(origin + '/admin/commerce?lang=es', { waitUntil: 'networkidle' });
    await page.locator('.metrics').waitFor();
    await shot('admin');
    // Local QA fixtures only. No provider, email, charge or change to the development data.
    sql(`INSERT INTO "CommerceCustomer" (id,realm,"userId") SELECT '${customer}','development',id FROM "User" WHERE email='${email}';
      INSERT INTO "CommerceOrder" (id,"customerId",kind,"versionId","priceId",amount,locale,terms,state)
      VALUES ('${randomUUID()}','${customer}','edition',${edition},'qa_fixture',300,'es','qa','paid')`);
    const purchases = await rows();
    assert.deepEqual(
      purchases.filter((p) => !p.offer.locked).map((p) => p.offer.versionId),
      [edition],
    );
    await page.goto(origin + '/research', { waitUntil: 'networkidle' });
    await page.locator('.app-chrome__account-trigger').click();
    const menu = page.locator('#app-account-options');
    for (const url of ['/membership', '/jano']) {
      await menu.locator('a[href="' + url + '"] svg').waitFor();
    }
    await shot('account-menu');
    await page.locator('.app-chrome__account-trigger').click();
    await page.getByRole('tab', { name: 'Lista' }).click();
    const owned = page.locator('.entity-card:not([aria-haspopup])');
    await owned.click();
    await page.waitForURL(origin + path);
    await page.locator('.publication__chapter').waitFor();
    assert.equal(await modal.count(), 0);
    const memberOrder = randomUUID();
    sql(`INSERT INTO "CommerceOrder" (id,"customerId",kind,"versionId","priceId",amount,locale,terms,state,"paidUntil")
      VALUES ('${memberOrder}','${customer}','membership',${edition},'qa_fixture',800,'es','qa','paid',now()+interval '1 day')`);
    assert((await rows()).every((p) => !p.offer.locked));
    await page.goto(origin + '/membership?lang=es&order=' + memberOrder, {
      waitUntil: 'networkidle',
    });
    assert.equal(await page.locator('.status a').getAttribute('href'), path);
    await page.locator('.shelf a').first().waitFor();
    assert.equal(await page.locator('.subscribe').count(), 0);
    await shot('library-member');
    const other = projects.find((p) => p.offer.versionId !== edition);
    await page.goto(origin + '/research/' + other.id, { waitUntil: 'networkidle' });
    await page.locator('.publication__chapter').waitFor();
    assert.equal(await modal.count(), 0);
    sql(
      `UPDATE "CommerceOrder" SET "paidUntil"=now()-interval '1 day' WHERE "customerId"='${customer}' AND kind='membership'`,
    );
    await page.reload({ waitUntil: 'networkidle' });
    await modal.waitFor();
    assert.equal(await page.locator('.publication__chapter').count(), 0);
    assert.deepEqual(
      (await rows()).filter((p) => !p.offer.locked).map((p) => p.offer.versionId),
      [edition],
    );
    await page.goto(origin + path, { waitUntil: 'networkidle' });
    await page.locator('.publication__chapter').waitFor();
    await page.locator('.app-chrome__header-toggle--open').click();
    await page.locator('.app-chrome__account-trigger').click();
    await Promise.all([
      page.waitForResponse((r) => new URL(r.url()).pathname === '/api/auth/logout' && r.ok()),
      page.locator('.account-logout').click(),
    ]);
    await page.waitForURL(origin + '/home');
    assert.equal(await page.locator('.publication__chapter').count(), 0);
    await page.goto(origin + path, { waitUntil: 'networkidle' });
    await modal.waitFor();
    assert.equal(await page.locator('.publication__chapter').count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      'OK: SSR, languages, themes, graph, keyboard, mobile, catalog locks, modal, purchase & membership fixtures, expiry, registration, verification return, library, admin',
    );
  } catch (e) {
    console.error(new URL(page.url()).pathname, errors.length);
    throw e;
  } finally {
    await browser.close();
    sql(
      `DELETE FROM "CommerceOrder" WHERE "customerId"='${customer}'; DELETE FROM "CommerceCustomer" WHERE id='${customer}';
      DELETE FROM "CommerceAudit" WHERE actor IN (SELECT id FROM "User" WHERE email='${email}');DELETE FROM "User" WHERE email='${email}'`,
    );
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
