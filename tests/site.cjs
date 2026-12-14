// Optional browser tests. From the project root, install Playwright and run node tests/site.cjs.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  });
  const address = process.env.STUDYCAM_SITE || pathToFileURL(process.cwd() + '/index.html').href;
  const page = await browser.newPage({ viewport: { width: 1366, height: 950 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  const go = async (path) => {
    await page.goto(address + '#' + path);
    await page.waitForFunction((path) => document.querySelector('nav a[aria-current]')?.hash === '#' + path, path);
  };
  const check = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  page.setDefaultTimeout(12000);
  try {
    for (const [id, board, total] of [
      ['A', 'oled', '3702'],
      ['B', 'round', '9469'],
      ['C', 'cam', '1860'],
    ]) {
      await go('build/' + id);
      const view = page.locator('.viewer canvas');
      await view.focus();
      await view.press('ArrowLeft');
      await page.click('[data-mode=split]');
      await page.click('[data-view=in]');
      await page.click('[data-view=reset]');
      await page.click('[data-view=expand]');
      assert(await page.locator('.enlarged').count());
      await page.keyboard.press('Escape');
      if (!(await page.isChecked('#battery'))) await page.click('.toggle');
      assert.equal((await page.textContent('.sum')).replace(/\D/g, ''), total);
      for (let j = 0; j < 6; j++) {
        await page.click('[data-step="' + j + '"]');
        await page.waitForTimeout(940);
        assert.equal(await page.textContent('#counter'), j + 1 + ' / 6');
        assert(await view.evaluate((c) => c.width > 0 && c.height > 0));
      }
      await page.click('.next');
      await page.click('.sim-ai');
      await page.click('.sim-long');
      await page.click('.sim-short');
      await page.waitForFunction(() => document.querySelector('.sim-state')?.textContent === 'Проверь кадр');
      await page.click('.sim-short');
      await page.waitForFunction(() => document.querySelector('.sim-state')?.textContent.includes('Решение'));
      await page.click('.sim-reset');
      await page.click('.flash summary');
      assert((await page.textContent('.flash details')).includes('--board ' + board));
      const file = 'studycam-' + board + '.bin';
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('.flash a[download]')]);
      assert.equal(download.suggestedFilename(), file);
      const sha = createHash('sha256')
        .update(fs.readFileSync(await download.path()))
        .digest('hex');
      assert(fs.readFileSync('bin/SHA256SUMS.txt', 'utf8').includes(sha + '  ' + file));
      await go('scheme/' + id);
      await page
        .frameLocator('iframe')
        .locator('article#' + id.toLowerCase() + ' svg')
        .waitFor();
      await page.click('.drawing-zoom');
      assert(await page.locator('.drawing-scroll.wide').count());
      await go('cloud/' + id);
      await page.fill('#device', 'test-unit_12');
      assert((await page.textContent('#commands')).includes('--device test-unit_12'));
      await page.fill('#host', 'invalid host');
      assert.equal(await page.locator('#commands pre').count(), 0);
      console.log('Checked ' + id + ' and SHA-256 of ' + file);
    }
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 915 });
      for (const tab of ['build', 'firmware', 'scheme', 'cloud']) {
        await go(tab + '/C');
        await check();
      }
    }
    assert.deepEqual(errors, []);
    console.log('Layout, device controls, navigation, commands and binary downloads OK');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
