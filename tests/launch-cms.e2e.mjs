import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xsl-ui-'));
process.env.DB_PATH=path.join(temp,'test.db');process.env.UPLOAD_DIR=path.join(temp,'uploads');
const {default:app}=await import('../server/index.js');
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();const output='test-results/launch-cms';fs.mkdirSync(output,{recursive:true});
try {
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page=await context.newPage();page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let version=0;
 const open=async route=>{await page.goto(base+'/?audit='+ ++version+'#/'+route,{waitUntil:'networkidle'});};
 await open('');await page.locator('.privacy-refuse').click();
 assert.equal(await page.locator('.top-categories,.member-editorial').count(),0);
 assert.equal(await page.locator('.series-row').count(),4);
 for(const [label,count] of [['古法减重',4],['科技减脂',5],['面部护理',9],['身体护理',16]]) {
  await page.locator('.series-row').filter({hasText:label}).click();
  await page.waitForFunction(n=>document.querySelectorAll('.service-card').length===n,count);
  await page.locator('uni-tabbar .uni-tabbar__label').filter({hasText:'首页'}).click();
 }
 await open('pages/service-detail/index?id=999999');
 await page.getByText('项目已下架或不存在',{exact:true}).waitFor();assert.equal(await page.locator('.detail-price,.bottom-actions').count(),0);
 await context.route('**/api/bootstrap',route=>route.abort());
 await open('pages/services/index');await page.getByText('暂时无法加载',{exact:true}).waitFor();assert.equal(await page.getByText('没有找到相关项目',{exact:true}).count(),0);
 await context.unroute('**/api/bootstrap');await page.getByText('重新加载',{exact:true}).click();await page.locator('.service-card').first().waitFor();
 await open('pages/consult/index');await page.locator('.picker-input').filter({hasText:'暂不确定，想先咨询'}).waitFor();
 await page.locator('.consent-dialog').waitFor();assert((await page.locator('.consent-dialog').innerText()).includes('隐私授权'));
 await page.getByText('同意并继续').click();await page.locator('.consent-dialog').waitFor({state:'detached'});
 await page.locator('.form-card input').first().fill('隔离测试用户');
 assert.equal(await page.locator('.form-card input[type="number"]').count(),0);assert.equal(await page.locator('.phone-empty').count(),1);
 await page.locator('.submit-button').click();assert.equal(await page.locator('.result-title').count(),0);assert.equal(await page.locator('.submit-error').count(),0);
 await open('pages/member/index');await page.locator('.anniversary-cover').first().waitFor();assert.equal(await page.locator('.anniversary-cover').count(),4);
 await page.locator('.cover-next').click();await page.locator('.offer-detail[data-offer="anniversary-20000"]').waitFor();
 await page.screenshot({path:output+'/activities-mobile.png',fullPage:true});
 await page.locator('.offer-consult').click();await page.waitForURL('**/pages/consult/index?activity=anniversary-20000');await page.locator('.activity-consult-note').waitFor();assert((await page.locator('.activity-consult-note').innerText()).includes('20,000'));assert.equal(await page.getByText('意向项目',{exact:true}).count(),0);
 // Full admin UI path, upload a real raster and publish a new service in the isolated database.
 await open('pages/admin/login');await page.locator('.field input').nth(0).fill('admin');await page.locator('.field input').nth(1).fill('Xsl@2026');await page.locator('.login-button').click();await page.waitForURL('**/pages/admin/dashboard');
 await open('pages/admin/projects');await page.locator('.project-toolbar .primary-button').click();
 const image=path.join(temp,'cover.png');fs.writeFileSync(image,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWM0AAAAASUVORK5CYII=','base64'));
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.image-upload .secondary-button').click()]);await chooser.setFiles(image);await page.waitForFunction(()=>document.querySelector('.image-upload img')?.src.includes('/uploads/'));
 await page.locator('.project-editor .field').filter({has:page.locator('.field-label').filter({hasText:/^项目名称$/})}).locator('input').fill('后台新增护理');
 await page.locator('.switch-row').filter({hasText:'发布到小程序'}).locator('uni-switch').click();
 await page.locator('.editor-save').click();await page.locator('.project-editor').waitFor({state:'hidden'});
 await page.getByText('后台新增护理',{exact:true}).waitFor();
 await open('pages/services/index');await page.locator('.category-chip').filter({hasText:/^科技减脂$/}).click();await page.getByText('后台新增护理',{exact:true}).waitFor();
 await page.locator('.service-card').filter({hasText:'后台新增护理'}).click();await page.locator('.detail-name').filter({hasText:'后台新增护理'}).waitFor();
 // Edit persisted campaign settings and verify the live consumer page.
 await open('pages/admin/activities');await page.locator('.cms-row').filter({hasText:'活动页标题与统一权益'}).getByText('编辑',{exact:true}).click();
 await page.locator('.cms-scroll input').first().fill('店庆后台编辑验收');await page.locator('.cms-editor > .primary-button').click();await page.locator('.cms-editor').waitFor({state:'hidden'});
 await open('pages/member/index');await page.getByText('店庆后台编辑验收',{exact:true}).waitFor();
 await open('pages/admin/activities');await page.screenshot({path:output+'/cms-mobile.png',fullPage:true});
 await page.locator('.cms-row').nth(1).getByText('编辑',{exact:true}).click();await page.screenshot({path:output+'/cms-editor-mobile.png'});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:1280,height:900});await page.screenshot({path:output+'/cms-editor-desktop.png'});
 assert.deepEqual(errors,[]);
 console.log('PASS mobile public routes; offline retry; invalid project; consent and receipt; activity tier consultation; authenticated upload and new service publication; CMS settings update reflected publicly; responsive editor. All writes used isolated temporary DB.');
} catch(error) {for(const context of browser.contexts())for(const page of context.pages()){console.log('Failure page:',page.url(),(await page.locator('body').innerText()).slice(-1800));await page.screenshot({path:output+'/failure.png'});}throw error;} finally {await browser.close();await new Promise(r=>server.close(r));fs.rmSync(temp,{recursive:true,force:true});}
