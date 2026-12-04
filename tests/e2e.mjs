import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const output = path.resolve("test-results");
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
const errors = [];
const button = (name) =>
  page.locator("button,uni-button").filter({ hasText: name }).first();
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

try {
  await page.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
  const agree = button("同意并继续");
  await agree.waitFor({ state: "visible" });
  await agree.click();
  await page.locator(".modal-mask").waitFor({ state: "hidden" });
  await page.getByText("在小室里，慢下来", { exact: true }).waitFor();
  const logoLoaded = await page.locator('.wordmark img').evaluate(image => image.complete && image.naturalWidth > 0)
  if (!logoLoaded) throw new Error('品牌 Logo 未正确加载')
  if (await page.getByText("AI 助手", { exact: true }).count())
    throw new Error("首页仍残留 AI 助手");
  if (await page.getByText("立即预约", { exact: true }).count())
    throw new Error("首页仍残留预约");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  if (overflow) throw new Error("首页出现横向溢出");
  await page.screenshot({
    path: path.join(output, "v11-01-home.png"),
    fullPage: true,
  });

  await page.locator(".series-row").nth(1).click();
  await page.getByText("护理分类", { exact: true }).waitFor();
  await page.locator(".service-card").first().click();
  await page.getByText("门店活动", { exact: true }).first().waitFor();
  if (await page.getByText("立即预约", { exact: true }).count())
    throw new Error("详情页仍残留预约");

  await page.goto('http://127.0.0.1:3000/#/pages/store-detail/index?id=1', { waitUntil: 'networkidle' })
  await page.locator('.store-hero-image img').first().waitFor()
  const storeImage = await page.locator('.store-hero-image img').first().getAttribute('src')
  if (!storeImage?.includes('store-')) throw new Error('门店详情未使用实景图片')
  await page.screenshot({ path: path.join(output, 'v11-store-real.png'), fullPage: true })
  await page.locator(".contact-card").waitFor()
  const contactRows = page.locator(".contact-row")
  const iconPositions = []
  const textPositions = []
  for (let index = 0; index < await contactRows.count(); index++) {
    const row = contactRows.nth(index)
    iconPositions.push((await row.locator(":scope > :first-child").boundingBox()).x)
    textPositions.push((await row.locator(":scope > *").nth(1).boundingBox()).x)
  }
  if (Math.max(...iconPositions) - Math.min(...iconPositions) > 1 ||
      Math.max(...textPositions) - Math.min(...textPositions) > 1) {
    throw new Error(`门店信息行未对齐：图标 ${iconPositions.join(",")}，文字 ${textPositions.join(",")}`)
  }
  await page.locator(".contact-card").screenshot({
    path: path.join(output, "v12-contact-card.png"),
  })

  await context.route("https://www.dianping.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html><body>Dianping test</body></html>" }),
  )
  const dianpingPagePromise = context.waitForEvent("page")
  await button("大众点评").click()
  const dianpingPage = await dianpingPagePromise
  await dianpingPage.waitForURL(/dianping\.com\/search\/keyword/)
  if (!dianpingPage.url().includes(encodeURIComponent("南山店"))) {
    throw new Error("点评入口未对应当前门店")
  }
  await dianpingPage.close()

  await page.goto("http://127.0.0.1:3000/#/pages/stores/index", { waitUntil: "networkidle" })
  await page.locator(".store-option").first().waitFor()
  const storeCount = await page.locator(".store-option").count()
  if (storeCount !== 7)
    throw new Error(`门店列表未完整展示 7 家门店，当前为 ${storeCount}`)
  await page.screenshot({ path: path.join(output, "v12-stores.png"), fullPage: true })
  await page.route("https://uri.amap.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html><body>Navigation test</body></html>" }),
  )
  await Promise.all([
    page.waitForURL(/uri\.amap\.com\/navigation/),
    button("导航到店").first().click(),
  ])
  if (!page.url().includes("113.932818,22.517285"))
    throw new Error("门店导航坐标不正确")

  await page.goto("http://127.0.0.1:3000/#/pages/services/index", { waitUntil: "networkidle" })
  await page.locator(".service-card").first().waitFor()
  if (await page.locator(".service-card").count() !== 34)
    throw new Error("项目目录未完整展示 34 个项目")
  await button("全身项目").click()
  await page.locator(".service-card").first().click()
  await page.getByText("70 / 100 分钟", { exact: false }).waitFor()
  await page.getByText("¥498 / ¥698", { exact: true }).waitFor()
  await page.getByText("¥3680 / ¥5680", { exact: true }).waitFor()
  await page.screenshot({ path: path.join(output, "v12-multi-price.png"), fullPage: true })

  await page.goto("http://127.0.0.1:3000/#/pages/my/index", { waitUntil: "networkidle" });
  await page.locator('.personal-quick-links').waitFor();
  if (/积分|服务记录|次到店|会员成长/.test(await page.locator('.my-page').innerText())) throw Error('个人中心仍显示旧会员统计');
  await page.locator('.personal-quick-links :is(button,uni-button)').filter({hasText:'活动主题'}).click();
  await page.locator('.activities-page').waitFor();
  // 活动页已改版为周年礼遇 coverflow（旧的三张活动主题卡已下线）
  await page.locator('.anniversary-cover').first().waitFor();
  const tiers = await page.locator('.anniversary-cover').count();
  if (tiers !== 4) throw Error(`周年礼遇档位未完整显示，当前 ${tiers} 档`);
  if (await page.locator('.cover-number').first().innerText() !== '12')
    throw Error('周年数字未从活动设置读取');
  if (await page.locator('.activity-filters').count()) throw Error('活动页仍显示分类筛选');
  await page.locator('.cover-next').click();
  await page.locator('.offer-title').filter({ hasText: '20,000' }).waitFor();
  await page.locator('.offer-consult').first().click();
  await page.waitForURL('**/pages/consult/index?activity=anniversary-20000');
  // 咨询留资：先隐私授权，再出现微信手机号授权（H5 不提供手动输入）
  await page.evaluate(() => localStorage.removeItem('privacyAgreed'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.consent-dialog').waitFor();
  if (!(await page.locator('.consent-dialog').innerText()).includes('隐私授权'))
    throw Error('咨询页未先弹出隐私授权');
  await page.getByText('同意并继续').click();
  await page.locator('.consent-dialog').waitFor({ state: 'detached' });
  if (!(await page.locator('.activity-consult-note').innerText()).includes('12 周年店庆'))
    throw Error('活动咨询未展示活动说明');
  if (await page.locator('textarea').count()) throw Error('咨询表单仍保留多余的多行输入');
  if (await page.locator('.form-card input[type="number"]').count())
    throw Error('咨询表单仍允许手动输入手机号');
  if (await page.getByText('意向项目', {exact:true}).count()) throw Error('活动咨询错误绑定护理项目');
  if (errors.length) throw new Error(`浏览器错误：${errors.join("\n")}`);
  console.log(
    "E2E_OK 项目、门店、价格、导航、活动完整展示与咨询跳转通过",
  );
} finally {
  await browser.close();
}
