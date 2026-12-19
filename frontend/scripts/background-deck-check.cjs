const assert = require('node:assert/strict');
const path = require('node:path');
const { launch } = require('./graph-browser.cjs');

async function run(browser) {
  const landscape = { width: 1024, height: 768 };
  const page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true });
  const base = process.env.BASE || 'http://localhost:4321';
  await page.route('**/api/auth/me*', (route) =>
    route.fulfill({
      json: {
        id: 'deck-check',
        name: 'Test',
        email: 'test@example.invalid',
        role: 'USER',
        emailVerifiedAt: '2026-01-01',
      },
    }),
  );
  const editor = page.locator('app-background-editor');
  async function openMenu() {
    if (await page.locator('.app-chrome__header--collapsed').count())
      await page.locator('.app-chrome__header-toggle--open').click();
  }
  async function checkPosition() {
    const card = page.locator('.explorer3d__active-link.is-visible');
    await card.waitFor();
    await page.waitForTimeout(800);
    const top = await page.locator('.entities-hud__controls').boundingBox();
    const bottom = await page.locator('.explorer3d__navigation').boundingBox();
    const box = await card.boundingBox();
    const gapAbove = box.y - top.y - top.height;
    const gapBelow = bottom.y - box.y - box.height;
    assert(
      gapAbove > 0 && gapBelow > 0 && Math.abs(gapAbove - gapBelow) < 6,
      JSON.stringify({ gapAbove, gapBelow }),
    );
  }

  await page.goto(base + '/entities/artwork');
  await checkPosition();
  for (const model of ['Flow', 'Image']) {
    await openMenu();
    await page.locator('.app-chrome__account-trigger').click();
    await page.locator('#app-account-options a[href="/settings"]').click();
    await editor.getByRole('button', { name: model === 'Flow' ? 'Flow' : /^Image(n)?$/ }).click();
    if (model === 'Image') {
      await editor
        .locator('input[type=file]')
        .setInputFiles(path.join(__dirname, '../public/assets/home/museum-room.jpg'));
      await editor.locator('.photo[src^=blob]').waitFor();
    }
    await editor.getByRole('button', { name: /^(Aplicar|Apply)$/ }).click();
    await page
      .locator(model === 'Flow' ? '.app-shell > app-ambient.ready' : '.app-shell--photo')
      .waitFor();
    await openMenu();
    await page.locator('a[href="/entities"]:visible').first().click();
    await page.locator('.archive-page__open[href="/entities/artwork"]').tap();
    await checkPosition();
    for (const viewport of [{ width: 768, height: 1024 }, landscape]) {
      await page.setViewportSize(viewport);
      await checkPosition();
    }
  }
}
(async () => {
  const browser = await launch();
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})();
