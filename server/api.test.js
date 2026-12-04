import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const tempDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), "xiaoshili-member-test-"),
);
process.env.DB_PATH = path.join(tempDirectory, "test.db");
delete process.env.MOONSHOT_API_KEY;
delete process.env.DASHSCOPE_API_KEY;
let server;
let base;
let userToken;
let adminToken;
let storeToken;
const phone = `139${String(Date.now()).slice(-8)}`;

before(async () => {
  const { default: app } = await import("./index.js");
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  server.closeAllConnections?.();
  const { closeDatabase } = await import("./db.js");
  closeDatabase();
  fs.rmSync(tempDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});
async function api(pathname, { method = "GET", token, body } = {}) {
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  return { status: response.status, body: data };
}

test("正式疗程单与七家门店目录完整可用", async () => {
  const result = await api("/bootstrap");
  assert.equal(result.body.data.stores.length, 7);
  assert.equal(result.body.data.services.length, 34);
  assert.ok(result.body.data.stores.every((item) => item.latitude && item.longitude));
  assert.ok(result.body.data.stores.every((item) => item.dianping_url.includes("dianping.com")));
  const balance = result.body.data.services.find((item) => item.menu_key === "body-balance");
  assert.deepEqual(balance.duration_options, [70, 100]);
  assert.deepEqual(balance.price_options, [498, 698]);
  assert.equal(balance.course_price, "3680 / 5680");
  assert.equal(result.body.data.services.filter((item) => item.featured).length, 3);
});


test('旧会员、积分、核销、资料申请全部关闭，历史记录逐字段保留', async () => {
  userToken = (await api('/auth/guest',{method:'POST',body:{}})).body.data.token;
  adminToken = (await api('/auth/staff',{method:'POST',body:{username:'admin',password:'Xsl@2026'}})).body.data.token;
  storeToken = (await api('/auth/staff',{method:'POST',body:{username:'staff2',password:'Staff@2026'}})).body.data.token;
  const {db}=await import('./db.js');
  const userId=(await api('/auth/me',{token:userToken})).body.data.user.id;
  db.prepare("UPDATE users SET member_since='2025-01-01',member_no='XSL0000001',points=50 WHERE id=?").run(userId);
  const customerId=Number(db.prepare("INSERT INTO customers(store_id,name,phone_enc,phone_hash,total_spend,visits) VALUES (1,'历史客户','historical','historical',100,1)").run().lastInsertRowid);
  db.prepare("INSERT INTO visits(customer_id,store_id,amount,visit_date,source_type,source_id) VALUES (?,1,100,'2025-01-01','redemption','history')").run(customerId);
  db.prepare("INSERT INTO redemptions(coupon_code,order_no,store_id,amount,status) VALUES ('HISTORY','HISTORY',1,100,'redeemed')").run();
  db.prepare("INSERT INTO point_transactions(user_id,points_change,balance_after,type,note,source_type,source_id) VALUES (?,50,50,'visit','历史积分','redemption','history')").run(userId);
  db.prepare("INSERT INTO benefit_claims(user_id,store_id,benefit_code,claim_code,period,expires_on,status) VALUES (?,1,'welcome','HISTORY','once','2025-12-31','used')").run(userId);
  db.prepare("INSERT INTO data_requests(user_id,kind,status) VALUES (?,'deletion','pending')").run(userId);
  const tables=['users','customers','visits','redemptions','point_transactions','benefit_claims','data_requests'];
  const snapshot=()=>Object.fromEntries(tables.map(table=>[table,db.prepare('SELECT * FROM '+table+' ORDER BY id').all()]));
  const before=snapshot();
  for(const [url,method] of [
    ['/member','GET'],['/member/join','POST'],['/member/profile','PATCH'],['/member/benefits/welcome/claim','POST'],
    ['/admin/members','GET'],['/admin/members/'+userId+'/points','POST'],['/admin/customers','GET'],['/admin/customers/'+customerId+'/visits','POST'],
    ['/admin/benefits','GET'],['/admin/benefits/1/use','POST'],['/admin/coupons','GET'],['/admin/coupons/export','GET'],['/admin/coupons/verify','POST'],['/admin/coupons/redeem','POST'],['/admin/coupons/1/reverse','POST'],
    ['/data-requests','POST'],['/admin/data-requests/1','PATCH'],
  ]) {
    const result=await api(url,{method,token:url.startsWith('/admin')?adminToken:userToken,body:method==='GET'?undefined:{points:20,amount:100,storeId:1,phone,code:'HISTORY',birthday:'2000-01-01'}});
    assert.equal(result.status,410,url);assert.equal(result.body.error.code,'FEATURE_RETIRED',url);
  }
  assert.deepEqual(snapshot(),before);
  const profile=(await api('/auth/me',{token:userToken})).body.data.user;
  for(const field of ['points','memberNo','memberSince'])assert.equal(profile[field],undefined);
});

test('咨询跟进和电话按门店隔离，到店状态不产生消费或积分', async () => {
  const lead=await api('/leads',{method:'POST',token:userToken,body:{name:'咨询测试',phone,storeId:1}});
  assert.equal(lead.status,201);
  const id=lead.body.data.id;
  assert.equal((await api('/admin/leads/'+id+'/contact',{token:storeToken})).status,404);
  assert.equal((await api('/admin/leads/'+id+'/contact',{token:userToken})).status,401);
  assert.equal((await api('/admin/leads/'+id+'/contact',{token:adminToken})).body.data.phone,phone);
  const {db}=await import('./db.js');const snapshot=()=>['customers','visits','point_transactions'].map(t=>db.prepare('SELECT * FROM '+t+' ORDER BY id').all());const before=snapshot();
  assert.equal((await api('/admin/leads/'+id+'/followups',{method:'POST',token:storeToken,body:{status:'arrived'}})).status,404);
  assert.equal((await api('/admin/leads/'+id+'/followups',{method:'POST',token:adminToken,body:{status:'arrived',notes:'已联系并到店'}})).status,200);
  assert.deepEqual(snapshot(),before);
  assert.equal((await api('/admin/leads/'+id+'/followups',{token:adminToken})).body.data[0].notes,'已联系并到店');
  const dashboard=(await api('/admin/dashboard',{token:adminToken})).body.data;
  assert.equal(dashboard.leads.arrived,1);assert.deepEqual(Object.keys(dashboard),['leads']);
  assert.equal((await api('/admin/dashboard',{token:storeToken})).body.data.leads.total,0);
});

test('用户登录、资料保存和门店范围恢复，积分保持不变',async()=>{
  const {db}=await import('./db.js');
  const uid=(await api('/auth/me',{token:userToken})).body.data.user.id;
  const before=db.prepare('SELECT points FROM users WHERE id=?').get(uid).points;
  assert.equal((await api('/auth/profile',{method:'PATCH',body:{name:'未登录'}})).status,401);
  assert.equal((await api('/auth/profile',{method:'PATCH',token:adminToken,body:{name:'员工冒用'}})).status,401);
  assert.equal((await api('/auth/profile',{method:'PATCH',token:userToken,body:{name:'资料用户',birthday:'2000-02-30'}})).status,400);
  const saved=await api('/auth/phone',{method:'POST',token:userToken,body:{name:'资料用户',phone,birthday:'2000-02-29'}});
  assert.equal(saved.status,200);assert.equal(saved.body.data.user.birthday,'2000-02-29');
  assert.equal(saved.body.data.user.phone,phone.slice(0,3)+'****'+phone.slice(-4));
  const changed=await api('/auth/profile',{method:'PATCH',token:userToken,body:{name:'修改称呼',phone:'13800000000',points:99999}});
  assert.equal(changed.status,200);assert.equal(changed.body.data.user.name,'修改称呼');
  assert.equal(changed.body.data.user.phone,saved.body.data.user.phone);assert.equal(changed.body.data.user.birthday,'2000-02-29');
  assert.equal(db.prepare('SELECT points FROM users WHERE id=?').get(uid).points,before);
  assert.equal((await api('/admin/users',{token:userToken})).status,401);
  assert((await api('/admin/users',{token:adminToken})).body.data.some(u=>u.id===uid));
  assert(!(await api('/admin/users',{token:storeToken})).body.data.some(u=>u.id===uid));
  const ownStaff=(await api('/auth/staff',{method:'POST',body:{username:'store1',password:'Store@2026'}})).body.data.token;
  assert((await api('/admin/users',{token:ownStaff})).body.data.some(u=>u.id===uid));
  const guest=(await api('/auth/guest',{method:'POST',body:{}})).body.data;
  assert.equal((await api('/auth/phone',{method:'POST',token:guest.token,body:{name:'占用他人手机号',phone}})).status,400);
  await api('/auth/logout',{method:'POST',token:guest.token});
  assert.equal((await api('/auth/profile',{method:'PATCH',token:guest.token,body:{name:'已退出'}})).status,401);
  assert.equal((await api('/auth/me',{token:guest.token})).body.data,null);
});

test('门店与账号仍可维护，历史关联依旧禁止删店',async()=>{
  const {db}=await import('./db.js');
  const created=await api('/admin/stores',{method:'POST',token:adminToken,body:{name:'测试门店',address:'测试地址',phone:''}});
  assert.equal(created.status,201);const id=created.body.data.id;
  assert.equal((await api('/admin/stores/'+id,{method:'PATCH',token:adminToken,body:{name:'新门店名称'}})).status,200);
  const account=await api('/admin/accounts',{method:'POST',token:adminToken,body:{username:'reviewstaff',name:'测试店员',password:'Test@2026',role:'staff',storeId:id}});assert.equal(account.status,201);
  assert.equal((await api('/admin/stores/'+id,{method:'DELETE',token:adminToken})).status,409);
  // 用无账号、无活动关联的门店验证核销和消费等历史表的独立保护。
  db.prepare('DELETE FROM content_items').run();
  for(const table of ['redemptions','visits','benefit_claims']) {
    const sid=Number(db.prepare("INSERT INTO stores(name,district,address,phone) VALUES ('历史门店','测试区','历史地址','')").run().lastInsertRowid);
    const uid=db.prepare('SELECT id FROM users LIMIT 1').get().id;
    if(table==='redemptions')db.prepare("INSERT INTO redemptions(coupon_code,order_no,store_id) VALUES ('KEEP','KEEP',?)").run(sid);
    if(table==='visits')db.prepare("INSERT INTO visits(customer_id,store_id,visit_date,source_type) VALUES (1,?,'2025-01-01','history')").run(sid);
    if(table==='benefit_claims')db.prepare("INSERT INTO benefit_claims(user_id,store_id,benefit_code,claim_code,period,expires_on) VALUES (?,?,'birthday','KEEP','2025','2025-12-31')").run(uid,sid);
    const result=await api('/admin/stores/'+sid,{method:'DELETE',token:adminToken});assert.equal(result.status,409,table);assert.equal(result.body.error.code,'STORE_IN_USE',table);
    assert.ok(db.prepare('SELECT id FROM stores WHERE id=?').get(sid));
  }
});

test('宣传禁用词拦截，预约和 AI 用户接口仍关闭',async()=>{
  const forbidden=await api('/admin/services',{method:'POST',token:adminToken,body:{category:'塑形',name:'治疗测试项目',price:100,duration:60}});assert.equal(forbidden.body.error.code,'PROHIBITED_COPY');
  for(const pathname of ['/appointments/mine','/ai/models'])assert.equal((await api(pathname,{token:userToken})).status,404);
});
