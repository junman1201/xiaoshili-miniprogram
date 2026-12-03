import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const browser = await chromium.launch();
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
fs.mkdirSync('test-results/motion', { recursive: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('.privacy-refuse').click();
  await page.locator('.botanical-page.motion-enter').waitFor();
  assert.equal(await page.locator('.botanical-hero').evaluate(el => getComputedStyle(el).animationName), 'room-image-in');
  const product = page.locator('.product-story').first();
  await product.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !document.querySelector('.product-story').classList.contains('motion-reveal-wait'));
  const disclosure = product.locator('.motion-disclosure');
  assert((await disclosure.boundingBox()).height < 1);
  await product.locator('.product-toggle').click();
  await page.waitForFunction(() => document.querySelector('.product-story .motion-disclosure').getBoundingClientRect().height > 80);
  await product.locator('.product-toggle').click();
  await page.waitForFunction(() => document.querySelector('.product-story .motion-disclosure').getBoundingClientRect().height < 1);
  await product.locator('.product-toggle').evaluate(el => { for (let n = 0; n < 8; n++) el.click(); });
  assert.equal(await product.locator('.product-toggle').getAttribute('aria-expanded'), 'false');

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => !document.querySelector('.motion-touch-ring'));
  const search = page.locator('.plain-icon').first();
  const bounds = await search.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  assert.equal(await page.locator('.motion-touch-ring').count(), 1);
  await page.screenshot({ path: 'test-results/motion/tap-feedback.png' });
  await page.mouse.up();
  await page.waitForURL('**/pages/services/index');
  await page.locator('.catalog-page.motion-enter').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'horizontal overflow during entry');
  await page.locator('.service-card').first().click();
  await page.locator('.detail-page.motion-enter').waitFor();
  await page.locator('.header-wrap .icon-button').click();
  await page.waitForURL('**/pages/services/index');
  await page.locator('.catalog-page.motion-back.motion-enter').waitFor();

  for (const [label,route] of [['活动','member'],['我的','my'],['首页','index'],['活动','member'],['我的','my'],['分类','services']]) {
    await page.locator('uni-tabbar .uni-tabbar__label').filter({ hasText: label }).click();
    if (route === 'index') await page.waitForURL(url => url.hash === '#/' || url.hash === '#/pages/index/index');
    else await page.waitForURL(`**/pages/${route}/index`);
  }
  await page.waitForFunction(() => !document.querySelector('.motion-preparing'));
  await page.waitForFunction(() => !document.querySelector('.motion-route-accent,.motion-touch-ring'));
  for (const width of [360,390,430,1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow at ${width}`);
  }
  assert.deepEqual(errors, []);
  await context.close();

  const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const quietPage = await reduced.newPage();
  quietPage.on('pageerror', error => errors.push(error.message));
  await quietPage.goto(base, { waitUntil: 'networkidle' });
  await quietPage.locator('.privacy-refuse').click();
  await quietPage.locator('.botanical-page.motion-enter').waitFor();
  assert.equal(await quietPage.locator('.botanical-hero').evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.equal(await quietPage.locator('.motion-reveal-wait').count(), 0);
  await quietPage.locator('.plain-icon').first().click();
  await quietPage.locator('.catalog-page.motion-enter').waitFor();
  assert.equal(await quietPage.locator('.motion-touch-ring,.motion-route-accent').count(), 0);
  assert.equal(await quietPage.locator('.catalog-content').evaluate(el => getComputedStyle(el).opacity), '1');
  assert.deepEqual(errors, []);
  await reduced.close();
  console.log('PASS image entry, scroll reveals, expanding/collapsing and rapid toggle, tap feedback, forward/back navigation, rapid tab switching, cleanup, responsive widths and reduced motion');
} finally {
  await browser.close();
}
