import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const output = 'test-results/four-care-categories';
fs.mkdirSync(output, { recursive: true });
const { data } = await (await fetch(base + '/api/bootstrap')).json();
// Independent expected membership: do not import the production collection definitions.
const groups = [
  ['古法减重', [7, 8, 16, 24]],
  ['科技减脂', [9, 10, 11, 12, 13]],
  ['面部护理', [32, 33, 34, 35, 36, 37, 38, 39, 40]],
  ['身体护理', [14, 15, 17, 18, 19, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30, 31]],
];
const ids = groups.flatMap(([, items]) => items);
assert.equal(new Set(ids).size, ids.length, 'Groups must not overlap');
assert.deepEqual([...ids].sort((a,b) => a-b), data.services.map(s => s.id).sort((a,b) => a-b), 'Every live service must be reviewed');
const report = ['# 四类护理项目跳转核对', '', '以下为当前 34 个项目的实际浏览器检查结果；项目名称、价格及数据库原分类保留。', '', '| 首页入口 | 原分类 | 项目 | ID | 详情与咨询 |', '| --- | --- | --- | --- | --- |'];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const tab = label => page.locator('uni-tabbar .uni-tabbar__label').filter({ hasText: label });
  const expectedFor = ids => data.services.filter(service => ids.includes(service.id));
  async function expectGroup(label, ids) {
    await page.waitForURL('**/pages/services/index');
    await page.waitForFunction(label => document.querySelector('.category-chip.active')?.textContent.trim() === label, label);
    await page.waitForFunction(count => document.querySelectorAll('.service-card').length === count, ids.length);
    assert.deepEqual(await page.locator('.service-name').allTextContents(), expectedFor(ids).map(s => s.name));
  }
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('.privacy-refuse').click();
  assert.deepEqual(await page.locator('.series-copy > uni-text:first-child').allTextContents(), groups.map(([label]) => label));
  for (const [label, ids] of groups) {
    await tab('首页').click();
    await page.locator('.series-row').filter({ hasText: label }).click();
    await expectGroup(label, ids);
    for (const service of expectedFor(ids)) {
      const card = page.locator('.service-card').filter({ has: page.getByText(service.name, { exact: true }) });
      assert.equal(await card.count(), 1);
      const cardPrice = (await card.locator('.price').innerText()).replace('会员价 / 次', '').trim();
      await card.click();
      await page.waitForURL(`**/pages/service-detail/index?id=${service.id}`);
      await page.waitForFunction(name => document.querySelector('.detail-name')?.textContent === name, service.name);
      assert.equal((await page.locator('.detail-price > uni-text').first().innerText()).trim(), cardPrice);
      assert((await page.locator('.detail-category').innerText()).startsWith(service.category));
      assert.equal(await page.locator('.detail-subtitle').innerText(), service.subtitle);
      await page.locator('.bottom-actions .secondary-button').click();
      await page.waitForURL(`**/pages/consult/index?serviceId=${service.id}`);
      const project = page.locator('.field').filter({ has: page.getByText('意向项目', { exact: true }) }).locator('.picker-input');
      await project.getByText(service.name, { exact: true }).waitFor();
      assert.equal((await project.innerText()).trim(), service.name);
      await page.locator('.header-wrap .icon-button').click();
      await page.waitForURL(`**/pages/service-detail/index?id=${service.id}`);
      await page.locator('.header-wrap .icon-button').click();
      await expectGroup(label, ids);
      report.push(`| ${label} | ${service.category} | ${service.name} | ${service.id} | 通过 |`);
    }
    console.log(`PASS ${label}: ${ids.length} services, card prices, detail IDs/names, consultation preselection`);
  }
  // Repeated homepage entry must clear old search filters.
  for (const [label, ids] of groups) {
    await page.locator('.search-box input').fill('不存在的核对项目');
    await page.getByText('没有找到相关项目', { exact: true }).waitFor();
    await tab('首页').click();
    await page.locator('.series-row').filter({ hasText: label }).click();
    await expectGroup(label, ids);
    await page.waitForFunction(() => document.querySelector('.search-box input').value === '');
  }
  await page.locator('.category-chip').filter({ hasText: /^全部$/ }).click();
  await page.waitForFunction(count => document.querySelectorAll('.service-card').length === count, data.services.length);
  // Original finer categories remain accessible and must still match their data.
  for (const label of data.categories.filter(label => label !== '全部' && !groups.some(([name]) => name === label))) {
    await page.locator('.category-chip').filter({ hasText: label, }).filter({ hasText: new RegExp('^' + label + '$') }).click();
    await expectGroup(label, data.services.filter(s => s.category === label).map(s => s.id));
  }
  await tab('首页').click();
  await page.setViewportSize({ width: 390, height: 1500 });
  await page.locator('.series-list').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('.series-photo img')].every(image => image.complete && image.naturalWidth > 0));
  await page.waitForTimeout(1000);
  await page.locator('.series-list').screenshot({ path: output + '/home-entries.png' });
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Home overflow at ${width}`);
  }
  await page.locator('.series-list').screenshot({ path: output + '/home-entries-desktop.png' });
  assert.deepEqual(errors, []);
  const latest = await (await fetch(base + '/api/bootstrap')).json();
  assert.deepEqual(latest.data.services, data.services, 'Original product content/prices must remain unchanged');
  fs.writeFileSync(output + '/项目归属与跳转核对.md', report.join('\n') + '\n');
  console.log('PASS all 34 services, four homepage routes, no duplicates/omissions, old filters, stale-search reset, images, responsive widths, no page errors; API service data unchanged.');
} finally {
  await browser.close();
}
