import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const output = 'test-results/anniversary';
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch();
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '/#/pages/member/index', { waitUntil: 'networkidle' });
  await page.locator('.anniversary-cover').first().waitFor();
  const amounts = [10000, 20000, 30000, 50000];
  async function selectTier(index) {
    const id = await page.locator('.offer-detail').getAttribute('data-offer');
    let active = amounts.indexOf(Number(id.replace('anniversary-', '')));
    while (active !== index) {
      await page.locator(active < index ? '.cover-next' : '.cover-prev').click();
      active += active < index ? 1 : -1;
      await page.locator(`.offer-detail[data-offer="anniversary-${amounts[active]}"]`).waitFor();
      await page.waitForTimeout(500);
    }
  }
  assert.equal(await page.locator('.cover-price-options,.cover-price-option').count(), 0);
  assert.equal(await page.locator('.activity-card,.schedule-note').count(), 0);
  assert.equal(await page.locator('.anniversary-cover').count(), 4);
  assert.deepEqual(await page.locator('.amount-number').allTextContents(), ['10,000', '20,000', '30,000', '50,000']);
  await page.locator('.offer-detail[data-offer="anniversary-10000"]').waitFor();
  assert(await page.locator('.cover-prev').isDisabled());
  await page.screenshot({ path: output + '/mobile-10000.png' });
  for (const [index, amount] of amounts.entries()) {
    await selectTier(index);
    await page.locator(`.offer-detail[data-offer="anniversary-${amount}"]`).waitFor();
    assert((await page.locator('.offer-consult').innerText()).includes(amount.toLocaleString('en-US')));
    assert((await page.locator('.offer-detail').innerText()).includes('10 月份充值专享'));
    if (index === 1) {
      await page.waitForTimeout(520);
      await page.screenshot({ path: output + '/mobile-20000.png' });
    }
  }
  assert(await page.locator('.cover-next').isDisabled());
  await page.locator('.cover-prev').click();
  await page.locator('.offer-detail[data-offer="anniversary-30000"]').waitFor();
  assert((await page.locator('.extra-care').innerText()).endsWith('6 次'));
  assert(!(await page.locator('.extra-care').innerText()).includes('各'));

  // Real touch gesture must change the selected tier and the synchronized benefits.
  await selectTier(0);
  await page.waitForTimeout(550);
  await page.locator('.anniversary-swiper').scrollIntoViewIfNeeded();
  const box = await page.locator('.anniversary-swiper').boundingBox();
  await page.screenshot({ path: output + '/swipe-before.png' });
  const cdp = await context.newCDPSession(page);
  const y = box.y + box.height * .52;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y }] });
  for (let x = 280; x >= 70; x -= 30) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await page.waitForTimeout(25);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(600);
  await page.screenshot({ path: output + '/swipe-after.png' });
  await page.locator('.offer-detail[data-offer="anniversary-20000"]').waitFor();

  // Keyboard navigation and both endpoints.
  await page.locator('.cover-frame.is-active .anniversary-cover').focus();
  await page.keyboard.press('ArrowRight');
  await page.locator('.offer-detail[data-offer="anniversary-30000"]').waitFor();
  await page.keyboard.press('End');
  await page.locator('.offer-detail[data-offer="anniversary-50000"]').waitFor();
  await page.keyboard.press('Home');
  await page.locator('.offer-detail[data-offer="anniversary-10000"]').waitFor();

  for (const width of [320, 360, 390, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(550);
    await page.waitForFunction(() => {
      const rect = document.querySelector('.cover-frame.is-active').getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth && Math.abs((rect.left + rect.right) / 2 - innerWidth / 2) < 2;
    });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow at ${width}`);
    if (width === 320 || width === 1280) await page.screenshot({ path: output + `/width-${width}.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await selectTier(3);
  await page.locator('.offer-detail[data-offer="anniversary-50000"]').waitFor();
  await page.waitForTimeout(550);
  await page.screenshot({ path: output + '/mobile-50000.png' });
  await page.screenshot({ path: output + '/full-page.png', fullPage: true });
  await page.locator('.poster-preview').click();
  const preview = page.locator('.image-preview');
  await preview.waitFor();
  assert((await preview.innerHTML()).includes('anniversary-50000.jpg'));
  await page.waitForTimeout(600);
  await page.screenshot({ path: output + '/original-poster.png' });
  await page.keyboard.press('Escape');
  await preview.waitFor({ state: 'hidden' });

  await page.locator('.offer-consult').click();
  await page.waitForURL('**/pages/consult/index?activity=anniversary-50000');
  await page.locator('.activity-consult-note').waitFor();
  assert((await page.locator('textarea').inputValue()).includes('50,000'));
  assert.equal(await page.getByText('意向项目', { exact: true }).count(), 0);
  await page.screenshot({ path: output + '/consult-50000.png', fullPage: true });
  await context.close();

  const quiet = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const q = await quiet.newPage();
  q.on('pageerror', e => errors.push(e.message));
  await q.goto(base + '/#/pages/member/index', { waitUntil: 'networkidle' });
  await q.locator('.cover-next').click();
  await q.locator('.offer-detail[data-offer="anniversary-20000"]').waitFor();
  assert.equal(await q.locator('.offer-detail').evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.equal(await q.locator('.cover-frame').first().evaluate(el => getComputedStyle(el).transitionDuration), '0s');
  await quiet.close();
  assert.deepEqual(errors, []);
  console.log('PASS four sorted recharge offers, all benefit states, touch swipe, arrows, keyboard, 320–1280px, original poster, selected-tier consultation, reduced motion; no page errors.');
} finally {
  await browser.close();
}
