import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xsl-simple-'));
process.env.DB_PATH=path.join(temp,'test.db');
process.env.UPLOAD_DIR=path.join(temp,'uploads');
const {default:app}=await import('../server/index.js');
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();
const output='output/playwright/simplification';fs.mkdirSync(output,{recursive:true});
const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
let navigation=0;
const open=async route=>{await page.goto(base+'/?check='+ ++navigation+'#/'+route,{waitUntil:'networkidle'});await page.locator('.page').waitFor();};
try {
  await open('pages/my/index');
  assert.equal(await page.locator('.personal-quick-links :is(button,uni-button)').count(),3);
  assert.equal(await page.locator('.profile-card').count(),1);
  assert.equal(await page.locator('.activities-invitation').count(),0);
  assert(!/会员|积分|核销/.test(await page.locator('.my-page').innerText()));
  assert.equal(await page.evaluate(()=>(localStorage.getItem('userToken') || '')), '');
  await page.locator('.user-login').click();
  assert.equal(await page.locator('.profile-edit').count(),0);
  await page.locator('.consent-notice .uni-checkbox-input').click();
  await page.locator('.user-login').click();await page.locator('.profile-edit').waitFor();
  await page.locator('.profile-edit').click();
  await page.locator('.profile-form input').nth(0).fill('资料恢复验收');
  await page.locator('.profile-form input').nth(1).fill('13987654321');
  await page.locator('.profile-form .primary-button').click();
  await page.locator('.profile-form').waitFor({state:'detached'});
  await open('pages/my/index');
  assert((await page.locator('.profile-info').innerText()).includes('资料恢复验收'));
  assert((await page.locator('.profile-info').innerText()).includes('139****4321'));
  await page.locator('.profile-edit').click();
  await page.locator('.profile-form input').nth(0).fill('资料更新验收');
  await page.locator('.profile-form .primary-button').click();
  await page.locator('.profile-form').waitFor({state:'detached'});
  assert((await page.locator('.profile-info').innerText()).includes('资料更新验收'));
  assert((await page.locator('.profile-info').innerText()).includes('139****4321'));
  assert.equal(await page.evaluate(()=>Boolean(localStorage.getItem('contact'))),false);
  for(const width of [320,375,1280]) {
    await page.setViewportSize({width,height:812});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await page.screenshot({path:`${output}/my-${width}.png`,fullPage:true});
  }
  await page.setViewportSize({width:375,height:812});
  for(const [label,route] of [['活动主题','pages/member/index'],['联系门店','pages/stores/index'],['留资咨询','pages/consult/index']]) {
    await open('pages/my/index');await page.locator('.personal-quick-links uni-button').filter({hasText:label}).click();await page.waitForURL('**/'+route);await page.locator('.page').waitFor();
  }
  await open('pages/my/index');
  const oldToken=await page.evaluate(()=>localStorage.getItem('userToken'));
  await page.locator('.logout-button').click();await page.locator('.user-login').waitFor();
  assert.equal(await page.evaluate(()=>Boolean(localStorage.getItem('userToken'))),false);
  const loggedOut=await fetch(base+'/api/auth/me',{headers:{Authorization:'Bearer '+oldToken}});
  assert.equal((await loggedOut.json()).data,null);
  await open('pages/legal/index');
  for(const label of ['隐私政策','用户协议']) {
    await page.locator('.legal-tabs :is(button,uni-button)').filter({hasText:label}).click();
    assert.equal(await page.locator('.request-section,textarea').count(),0);
    assert(!/正式发布前|注销会员|积分与权益|个人资料申请/.test(await page.locator('.legal-content').innerText()));
  }
  await page.screenshot({path:`${output}/legal.png`,fullPage:true});
  await open('pages/consult/index');
  await page.locator('.form-card').waitFor();
  await page.locator('.form-card input').nth(0).fill('简化验收');
  await page.locator('.form-card input').nth(1).fill('13912345678');
  await page.locator('.consent-notice .uni-checkbox-input').click();
  await page.locator('.submit-button').click();await page.locator('.result-title').waitFor();
  assert.equal(await page.evaluate(()=>Boolean(localStorage.getItem('contact'))),false);
  assert((await page.locator('.result-description').innerText()).includes('非营业时间'));
  await open('pages/consult/index');
  await page.locator('.form-card input').nth(0).fill('记住联系');
  await page.locator('.form-card input').nth(1).fill('13912345679');
  await page.locator('.remember-contact .uni-checkbox-input').click();
  await page.locator('.submit-button').click();await page.locator('.result-title').waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('contact')).data.phone),'13912345679');
  await open('pages/admin/login');
  await page.locator('.field input').nth(0).fill('admin');
  await page.locator('.field input').nth(1).fill('Xsl@2026');
  await page.locator('.login-button').click();await page.waitForURL('**/pages/admin/dashboard');
  await page.locator('.metrics-grid').waitFor();
  assert(!/会员|积分|核销|客户档案|隐私申请/.test(await page.locator('.page').innerText()));
  await page.screenshot({path:`${output}/dashboard.png`,fullPage:true});
  await open('pages/admin/leads');
  await page.locator('.contact-button').filter({hasText:'查看联系电话'}).first().click();
  await page.getByText('13912345679',{exact:true}).waitFor();
  for(const route of ['users','projects','products','activities','stores']) {
    await open('pages/admin/'+route);
    assert(!/会员|积分|核销|隐私申请/.test(await page.locator('.admin-nav').innerText()));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: login, profile save/edit/reload, logout, three icons and legal tabs; all three links; 320/375/1280 widths; consultation with optional local contact; admin login, scoped contact and five modules. Isolated database only.');
} catch(error) {
  await page.screenshot({path:`${output}/failure.png`,fullPage:true});
  console.log('Failure page',page.url(),(await page.locator('body').innerText()).slice(-1600));throw error;
} finally {
  await browser.close();await new Promise(r=>server.close(r));
  const {closeDatabase}=await import('../server/db.js');closeDatabase();
  fs.rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
