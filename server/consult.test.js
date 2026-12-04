import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 用假的微信接口验证手机号授权链路，不依赖真实 AppID。
const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "xiaoshili-consult-test-"));
process.env.DB_PATH = path.join(tempDirectory, "test.db");
process.env.WECHAT_APPID = "wxtestappid0001";
process.env.WECHAT_SECRET = "test-secret";
const realFetch = globalThis.fetch;
const json = (body) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : String(input?.url || input);
  if (url.includes("api.weixin.qq.com/cgi-bin/token"))
    return json({ access_token: "TEST_ACCESS_TOKEN", expires_in: 7200 });
  if (url.includes("getuserphonenumber"))
    return json({
      errcode: 0,
      errmsg: "ok",
      phone_info: { phoneNumber: "+8613912345678", purePhoneNumber: "13912345678", countryCode: "86" },
    });
  return realFetch(input, init);
};

let server;
let base;
let userToken;
let adminToken;
let storeToken;
let serviceId;
let serviceName;
let leadId;

before(async () => {
  const { default: app } = await import("./index.js");
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  globalThis.fetch = realFetch;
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
  return { status: response.status, body: await response.json() };
}

test("咨询留资：微信授权手机号 + 称呼 + 生日写入用户表与咨询线索", async () => {
  const bootstrap = await api("/bootstrap");
  const service = bootstrap.body.data.services[0];
  serviceId = service.id;
  serviceName = service.name;

  userToken = (await api("/auth/guest", { method: "POST", body: {} })).body.data.token;
  adminToken = (await api("/auth/staff", { method: "POST", body: { username: "admin", password: "Xsl@2026" } })).body.data.token;
  storeToken = (await api("/auth/staff", { method: "POST", body: { username: "staff2", password: "Staff@2026" } })).body.data.token;

  // 1) 没授权手机号不能直接留资
  const blocked = await api("/consult/leads", {
    method: "POST",
    token: userToken,
    body: { name: "林女士", storeId: 1, serviceId },
  });
  assert.equal(blocked.status, 400);
  assert.equal(blocked.body.error.code, "PHONE_REQUIRED");

  // 2) 微信授权换手机号，不经过手输
  const phone = await api("/consult/phone", {
    method: "POST",
    token: userToken,
    body: { code: "mock-phone-code-0001", name: "林女士" },
  });
  assert.equal(phone.status, 200);
  assert.equal(phone.body.data.phone, "139****5678");
  assert.equal(phone.body.data.user.hasPhone, true);
  assert.equal(phone.body.data.user.phoneVerified, true);

  // 3) 生日不合法时拒绝
  const badBirthday = await api("/consult/leads", {
    method: "POST",
    token: userToken,
    body: { name: "林女士", birthday: "2099-01-01", storeId: 1, serviceId },
  });
  assert.equal(badBirthday.status, 400);
  assert.match(badBirthday.body.error.message, /生日/);

  // 4) 正常留资：称呼、生日、项目、门店、提交时间
  const created = await api("/consult/leads", {
    method: "POST",
    token: userToken,
    body: {
      name: "林女士",
      birthday: "1993-05-20",
      storeId: 1,
      serviceId,
      requestKey: "test_key_0000000001",
    },
  });
  assert.equal(created.status, 201);
  leadId = created.body.data.id;
  assert.equal(created.body.data.user.birthday, "1993-05-20");

  // 5) 同一 requestKey 重复提交不产生第二条线索
  const replay = await api("/consult/leads", {
    method: "POST",
    token: userToken,
    body: {
      name: "林女士",
      birthday: "1993-05-20",
      storeId: 1,
      serviceId,
      requestKey: "test_key_0000000001",
    },
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.data.id, leadId);

  const { db } = await import("./db.js");
  const rows = db.prepare("SELECT * FROM leads WHERE user_id=(SELECT id FROM users WHERE phone_hash IS NOT NULL)").all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].store_id, 1);
  assert.equal(rows[0].service_id, serviceId);
  assert.ok(rows[0].created_at);
  const userRow = db.prepare("SELECT * FROM users WHERE id=?").get(rows[0].user_id);
  assert.equal(userRow.birthday, "1993-05-20");
  assert.equal(userRow.name, "林女士");
  assert.equal(userRow.phone_verified, 1);
});

test("后台用户信息：手机号、生日、咨询项目可见且可按手机号搜到", async () => {
  const list = await api("/admin/users", { token: adminToken });
  assert.equal(list.status, 200);
  const user = list.body.data.find((item) => item.phone === "13912345678");
  assert.ok(user, "后台应能看到完整手机号");
  assert.equal(user.birthday, "1993-05-20");
  assert.equal(user.phoneVerified, true);
  assert.equal(user.consults.length, 1);
  assert.equal(user.consults[0].service, serviceName);
  assert.equal(user.consults[0].store, "小室里 · 南山店");

  const searched = await api("/admin/users?search=13912345678", { token: adminToken });
  assert.equal(searched.body.data.length, 1);
  assert.equal(searched.body.data[0].id, user.id);

  const byName = await api("/admin/users?search=" + encodeURIComponent("林女士"), { token: adminToken });
  assert.ok(byName.body.data.some((item) => item.id === user.id));

  // 福田店员工看不到南山店的咨询用户
  const other = await api("/admin/users?search=13912345678", { token: storeToken });
  assert.equal(other.body.data.length, 0);

  // 线索详情里也能看到同一条咨询
  const leads = await api("/admin/leads", { token: adminToken });
  assert.ok(leads.body.data.some((item) => item.id === leadId && item.service_name === serviceName));
});
