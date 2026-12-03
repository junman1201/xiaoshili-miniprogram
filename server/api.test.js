import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const tempDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), "xiaoshili-member-test-"),
);
process.env.DB_PATH = path.join(tempDirectory, "test.db");
process.env.MEITUAN_MODE = "demo";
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
  fs.rmSync(tempDirectory, { recursive: true, force: true });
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

test("完善资料、免费入会、50 积分和重复入会幂等", async () => {
  const guest = await api("/auth/guest", { method: "POST", body: {} });
  userToken = guest.body.data.token;
  const early = await api("/member/join", {
    method: "POST",
    token: userToken,
    body: {},
  });
  assert.equal(early.status, 400);
  const saved = await api("/auth/phone", {
    method: "POST",
    token: userToken,
    body: { name: "会员测试", phone },
  });
  assert.equal(saved.status, 200);
  const joined = await api("/member/join", {
    method: "POST",
    token: userToken,
    body: {},
  });
  assert.equal(joined.status, 201);
  assert.equal(joined.body.data.user.points, 50);
  assert.match(joined.body.data.user.memberNo, /^XSL\d{7}$/);
  await api("/member/join", { method: "POST", token: userToken, body: {} });
  const profile = await api("/member", { token: userToken });
  assert.equal(profile.body.data.user.points, 50);
  assert.equal(profile.body.data.points.length, 1);
  assert.equal(profile.body.data.level.name, "新朋友");
});

test("权益领取幂等、凭证查询、跨店核销越权和正常使用", async () => {
  const admin = await api("/auth/staff", {
    method: "POST",
    body: { username: "admin", password: "Xsl@2026" },
  });
  const staff = await api("/auth/staff", {
    method: "POST",
    body: { username: "staff2", password: "Staff@2026" },
  });
  adminToken = admin.body.data.token;
  storeToken = staff.body.data.token;
  const newMembers = await api("/admin/members", { token: adminToken });
  assert.ok(newMembers.body.data.some((item) => item.name === "会员测试"));
  const claimed = await api("/member/benefits/welcome/claim", {
    method: "POST",
    token: userToken,
    body: { storeId: 1 },
  });
  assert.equal(claimed.status, 201);
  const claimId = claimed.body.data.id;
  const duplicate = await api("/member/benefits/welcome/claim", {
    method: "POST",
    token: userToken,
    body: { storeId: 1 },
  });
  assert.equal(duplicate.status, 400);
  const denied = await api(`/admin/benefits/${claimId}/use`, {
    method: "POST",
    token: storeToken,
    body: {},
  });
  assert.equal(denied.status, 404);
  const used = await api(`/admin/benefits/${claimId}/use`, {
    method: "POST",
    token: adminToken,
    body: {},
  });
  assert.equal(used.status, 200);
  const secondUse = await api(`/admin/benefits/${claimId}/use`, {
    method: "POST",
    token: adminToken,
    body: {},
  });
  assert.equal(secondUse.status, 400);
});

test("会员消费积分、撤销冲正和后台积分调整均留痕", async () => {
  const code = `MEMBER${Date.now()}`.slice(0, 20);
  const redeemed = await api("/admin/coupons/redeem", {
    method: "POST",
    token: adminToken,
    body: { code, storeId: 1, name: "会员测试", phone, serviceId: 1 },
  });
  assert.equal(redeemed.status, 201);
  let profile = await api("/member", { token: userToken });
  assert.equal(profile.body.data.user.points, 448);
  assert.equal(profile.body.data.visitCount, 1);
  const adjusted = await api(
    `/admin/members/${profile.body.data.user.id}/points`,
    {
      method: "POST",
      token: adminToken,
      body: { points: 20, note: "会员活动测试奖励" },
    },
  );
  assert.equal(adjusted.status, 201);
  const reversed = await api(
    `/admin/coupons/${redeemed.body.data.id}/reverse`,
    { method: "POST", token: adminToken, body: {} },
  );
  assert.equal(reversed.status, 200);
  profile = await api("/member", { token: userToken });
  assert.equal(profile.body.data.user.points, 70);
  assert.equal(profile.body.data.visitCount, 0);
  assert.ok(
    profile.body.data.points.some(
      (item) => item.type === "reversal" && item.points_change === -398,
    ),
  );
});

test("宣传禁用词拦截与门店会员数据隔离", async () => {
  const forbidden = await api("/admin/services", {
    method: "POST",
    token: adminToken,
    body: { category: "塑形", name: "治疗测试项目", price: 100, duration: 60 },
  });
  assert.equal(forbidden.body.error.code, "PROHIBITED_COPY");
  const members = await api("/admin/members", { token: storeToken });
  assert.equal(members.body.data.length, 0);
  const dashboard = await api("/admin/dashboard", { token: storeToken });
  assert.equal(dashboard.body.data.members.total, 0);
});

test("预约和 AI 用户接口已从当前版本移除", async () => {
  for (const pathname of ["/appointments/mine", "/ai/models"]) {
    const response = await api(pathname, { token: userToken });
    assert.equal(response.status, 404);
    assert.equal(response.body.error.code, "NOT_FOUND");
  }
});
