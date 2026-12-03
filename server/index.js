import crypto from "node:crypto";
import { production } from "./production.js";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  db,
  publicStore,
  publicService,
  publicUser,
  publicCustomer,
  upsertCustomer,
  resetCustomerStats,
  parseJson,
} from "./db.js";
import {
  createSession,
  getSession,
  optionalAuth,
  requireUser,
  requireStaff,
  requireAdmin,
  staffStoreId,
  loginStaff,
  loginGuest,
} from "./auth.js";
import {
  encrypt,
  decrypt,
  hashPhone,
  maskPhone,
  randomId,
  hashToken,
  hashPassword,
} from "./security.js";
import { callMeituan } from "./meituan.js";
import { listRemoteModels, AiError } from "./ai.js";
import {
  joinMember,
  getMemberProfile,
  claimBenefit,
  addPoints,
  awardVisitPoints,
  reverseVisitPoints,
  levelForSpend,
} from "./membership.js";
import { serviceCategories } from "./catalog.js";

import { installContent, contentData, getActivity, publicProducts, publicProductSettings, PRIVACY_VERSION } from './content.js';

const directory = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: production ? process.env.PUBLIC_ORIGIN : true, credentials: false }));
app.use((req,res,next) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  if (production) res.setHeader('Strict-Transport-Security','max-age=31536000');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control','no-store');
  next();
});
const rates = new Map();
app.use('/api', (req,res,next) => {
  if (req.method === 'GET') return next();
  const limit=req.path==='/auth/staff'?20:req.path==='/leads'?15:180;
  const key=req.ip+':'+req.path;
  const now=Date.now();
  if(rates.size>10000) for(const [k,v] of rates) if(v.until<now) rates.delete(k);
  const bucket=rates.get(key);
  if(bucket && bucket.until>now && bucket.count>=limit) {res.setHeader('Retry-After','60');return res.status(429).json({error:{code:'RATE_LIMIT',message:'操作较频繁，请稍后再试'}});}
  rates.set(key,bucket&&bucket.until>now?{...bucket,count:bucket.count+1}:{count:1,until:now+60000});
  next();
});
app.use(express.json({ limit: "2mb" }));
app.use(optionalAuth);
app.use("/static", express.static(path.join(directory,"..","src","static"),{maxAge:"1d"}));
app.use(
  "/uploads",
  express.static(process.env.UPLOAD_DIR || path.join(directory, "data", "uploads"), { maxAge: "1d", setHeaders: res => res.setHeader("X-Content-Type-Options", "nosniff") }),
);

installContent(app, process.env.UPLOAD_DIR || path.join(directory, 'data', 'uploads'));

const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
const badRequest = (res, message, code = "VALIDATION_ERROR") =>
  res.status(400).json({ error: { code, message } });
const cleanPhone = (value) => String(value || "").replace(/\s/g, "");
const validPhone = (value) => /^1\d{10}$/.test(value);
const today = () => new Date().toLocaleDateString("en-CA");
const numberOptions = (value, fallback) =>
  (Array.isArray(value) && value.length ? value : [fallback]).map(Number);
const validDianpingUrl = (value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname === "dianping.com" || url.hostname.endsWith(".dianping.com"))
    );
  } catch {
    return false;
  }
};

function bindUserContact(userId, name, phone) {
  if (!validPhone(phone)) throw new Error("请输入正确的 11 位手机号");
  const existing = db
    .prepare("SELECT id FROM users WHERE phone_hash=? AND id<>?")
    .get(hashPhone(phone), userId);
  if (existing)
    throw new Error("该手机号已绑定其他体验账号，请在我的页面重新登录");
  db.prepare("UPDATE users SET name=?,phone_enc=?,phone_hash=? WHERE id=?").run(
    String(name).trim(),
    encrypt(phone),
    hashPhone(phone),
    userId,
  );
}

function scopeCondition(req, alias = "") {
  const prefix = alias ? `${alias}.` : "";
  return req.account.role === "admin"
    ? { sql: "1=1", params: [] }
    : { sql: `${prefix}store_id=?`, params: [req.account.store_id] };
}

app.get('/api/runtime', (_req,res)=>res.json({data:{production,privacyVersion:PRIVACY_VERSION}}));
app.post('/api/privacy/consent',requireUser,(req,res)=>{
  if(req.body.version!==PRIVACY_VERSION) return badRequest(res,'隐私政策已更新，请重新阅读');
  db.prepare('INSERT INTO privacy_consents(user_id,version) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET version=excluded.version,accepted_at=CURRENT_TIMESTAMP').run(req.session.user.id,PRIVACY_VERSION);
  res.json({data:{success:true}});
});
app.delete('/api/privacy/consent',requireUser,(req,res)=>{
  db.prepare('DELETE FROM privacy_consents WHERE user_id=?').run(req.session.user.id);
  res.json({data:{success:true}});
});
const consentRequired=(req,res,next)=>{
  if(production&&!db.prepare('SELECT user_id FROM privacy_consents WHERE user_id=? AND version=?').get(req.session.user.id,PRIVACY_VERSION)) return res.status(403).json({error:{code:'CONSENT_REQUIRED',message:'请阅读并同意隐私政策'}});
  next();
};
app.get('/api/data-requests',requireUser,(req,res)=>res.json({data:db.prepare('SELECT id,kind,status,resolution,created_at FROM data_requests WHERE user_id=? ORDER BY id DESC LIMIT 30').all(req.session.user.id)}));
app.post('/api/data-requests',requireUser,(req,res)=>{
  if(!['access','correction','deletion'].includes(req.body.kind)) return badRequest(res,'申请类型无效');
  const pending=db.prepare("SELECT id FROM data_requests WHERE user_id=? AND kind=? AND status='pending'").get(req.session.user.id,req.body.kind);
  if(pending) return res.json({data:{id:pending.id}});
  const result=db.prepare('INSERT INTO data_requests(user_id,kind,notes) VALUES (?,?,?)').run(req.session.user.id,req.body.kind,String(req.body.notes||'').slice(0,500));
  res.status(201).json({data:{id:Number(result.lastInsertRowid)}});
});
app.get('/api/admin/data-requests',requireStaff,requireAdmin,(_req,res)=>res.json({data:db.prepare('SELECT id,user_id,kind,notes,status,resolution,created_at FROM data_requests ORDER BY id DESC').all()}));
app.patch('/api/admin/data-requests/:id',requireStaff,requireAdmin,(req,res)=>{
  if(!['processing','completed','rejected'].includes(req.body.status)||!String(req.body.resolution||'').trim()) return badRequest(res,'请选择状态并填写处理说明');
  const result=db.prepare('UPDATE data_requests SET status=?,resolution=? WHERE id=?').run(req.body.status,String(req.body.resolution).slice(0,1000),req.params.id);
  if(!result.changes) return res.status(404).json({error:{message:'申请不存在'}});
  res.json({data:{success:true}});
});

app.get("/api/health", (_req, res) =>
  res.json({
    data: { status: "ok", time: new Date().toISOString(), version: "1.1.0" },
  }),
);

app.post("/api/auth/guest", (_req, res) => res.json({ data: loginGuest() }));

app.post(
  "/api/auth/wechat",
  asyncRoute(async (req, res) => {
    const { code } = req.body;
    if (!process.env.WECHAT_APPID || !process.env.WECHAT_SECRET)
      return badRequest(
        res,
        "微信 AppID/AppSecret 尚未配置，请使用体验登录",
        "WECHAT_NOT_CONFIGURED",
      );
    const url = new URL("https://api.weixin.qq.com/sns/jscode2session");
    url.search = new URLSearchParams({
      appid: process.env.WECHAT_APPID,
      secret: process.env.WECHAT_SECRET,
      js_code: code,
      grant_type: "authorization_code",
    });
    const response = await fetch(url, {signal:AbortSignal.timeout(10000)});
    const result = await response.json();
    if (!result.openid) return badRequest(res, result.errmsg || "微信登录失败");
    res.json({ data: loginGuest(result.openid) });
  }),
);

app.post("/api/auth/phone", requireUser, consentRequired, (req, res) => {
  const { name, phone } = req.body;
  if(production && (!req.session.user.phone_verified || decrypt(req.session.user.phone_enc)!==cleanPhone(phone))) return res.status(403).json({error:{code:'PHONE_VERIFICATION_REQUIRED',message:'请先使用微信手机号授权；咨询联系电话不等于账号绑定'}});
  if (!String(name || "").trim()) return badRequest(res, "请输入称呼");
  if (!validPhone(cleanPhone(phone)))
    return badRequest(res, "请输入正确的 11 位手机号");
  try {
    db.transaction(() => {
      bindUserContact(req.session.user.id,String(name).trim(),cleanPhone(phone));
      if(req.body.birthday) {
        const date=String(req.body.birthday);
        const parsed=new Date(date+'T00:00:00Z');
        if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date>new Date().toISOString().slice(0,10)||date<'1900-01-01') throw new Error('生日无效');
        if(req.session.user.birthday&&req.session.user.birthday!==date) throw new Error('生日修改请联系门店核验');
        db.prepare('UPDATE users SET birthday=? WHERE id=?').run(date,req.session.user.id);
      }
    })();
    const user = db
      .prepare("SELECT * FROM users WHERE id=?")
      .get(req.session.user.id);
    res.json({ data: { user: publicUser(user) } });
  } catch (error) {
    badRequest(res, error.message);
  }
});

app.post(
  "/api/auth/wechat-phone",
  requireUser,
  consentRequired,
  asyncRoute(async (req, res) => {
    if (!process.env.WECHAT_APPID || !process.env.WECHAT_SECRET)
      return badRequest(res, "微信手机号授权尚未配置", "WECHAT_NOT_CONFIGURED");
    const tokenUrl = new URL("https://api.weixin.qq.com/cgi-bin/token");
    tokenUrl.search = new URLSearchParams({
      grant_type: "client_credential",
      appid: process.env.WECHAT_APPID,
      secret: process.env.WECHAT_SECRET,
    });
    const tokenResult = await (await fetch(tokenUrl, {signal:AbortSignal.timeout(10000)})).json();
    if (!tokenResult.access_token)
      return badRequest(res, tokenResult.errmsg || "微信访问凭证获取失败");
    const response = await fetch(
      `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${tokenResult.access_token}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: req.body.code }),
      },
    );
    const result = await response.json();
    const phone = result.phone_info?.purePhoneNumber;
    if (!phone) return badRequest(res, result.errmsg || "手机号授权失败");
    try {
      bindUserContact(req.session.user.id, req.body.name || "微信用户", phone);
      db.prepare("UPDATE users SET phone_verified=1 WHERE id=?").run(req.session.user.id);
      const user = db
        .prepare("SELECT * FROM users WHERE id=?")
        .get(req.session.user.id);
      res.json({ data: { user: publicUser(user), phone } });
    } catch (error) {
      badRequest(res, error.message);
    }
  }),
);

app.post("/api/auth/staff", (req, res) => {
  const result = loginStaff(req.body.username, req.body.password);
  if (!result)
    return res.status(401).json({
      error: {
        code: "LOGIN_FAILED",
        message: "账号或密码错误，或账号已停用",
      },
    });
  res.json({ data: result });
});

app.get("/api/auth/me", (req, res) => {
  if (!req.session) return res.json({ data: null });
  if (req.session.type === "user")
    return res.json({
      data: { type: "user", user: publicUser(req.session.user) },
    });
  const { password_hash, ...account } = req.session.account;
  res.json({ data: { type: "staff", account } });
});

app.post("/api/auth/logout", (req, res) => {
  if (req.session)
    db.prepare("DELETE FROM sessions WHERE token_hash=?").run(
      hashToken(req.session.token),
    );
  res.json({ data: { success: true } });
});

app.get("/api/bootstrap", (_req, res) => {
  const stores = db
    .prepare("SELECT * FROM stores WHERE active=1 ORDER BY id")
    .all()
    .map(publicStore);
  const services = db
    .prepare("SELECT * FROM services WHERE active=1 ORDER BY sort_order,id")
    .all()
    .map(publicService);
  res.json({
    data: {
      stores,
      services,
      categories: ["全部", ...serviceCategories],
      products: publicProducts(),
      productSettings: publicProductSettings(),
      ...contentData(),
    },
  });
});

app.get("/api/stores/:id", (req, res) => {
  const store = db
    .prepare("SELECT * FROM stores WHERE id=? AND active=1")
    .get(req.params.id);
  if (!store)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "门店不存在" } });
  const services = db
    .prepare("SELECT * FROM services WHERE active=1 ORDER BY sort_order")
    .all()
    .map(publicService);
  res.json({ data: { store: publicStore(store), services } });
});

app.post("/api/leads", requireUser, consentRequired, (req, res) => {
  const {name,storeId,serviceId,activityId,contactTime='',notes='',source='direct'}=req.body;
  const phone=cleanPhone(req.body.phone);
  if(!String(name||'').trim()||String(name).length>80||!validPhone(phone)) return badRequest(res,'请填写称呼和正确的手机号');
  const store=db.prepare('SELECT id FROM stores WHERE id=? AND active=1').get(Number(storeId)||0);
  if(!store) return badRequest(res,'请选择有效门店');
  if(serviceId&&!db.prepare('SELECT id FROM services WHERE id=? AND active=1').get(Number(serviceId)||0)) return badRequest(res,'该项目已下架，请重新选择');
  if(activityId) {
    const activity=getActivity(String(activityId));
    if(!activity||activity.phase!=='available') return badRequest(res,'活动已结束、未开始或已下架');
    if(activity.storeIds.length&&!activity.storeIds.includes(Number(storeId))) return badRequest(res,'该门店不参与此活动');
  }
  const key=String(req.body.requestKey||'');
  if(key&&!/^[a-zA-Z0-9_-]{16,100}$/.test(key)) return badRequest(res,'提交标识无效');
  const fingerprint=crypto.createHash('sha256').update(JSON.stringify([String(name).trim(),phone,Number(storeId),Number(serviceId)||null,activityId||null,contactTime,String(notes).slice(0,300)])).digest('hex');
  const previous=key?db.prepare('SELECT id,request_fingerprint FROM leads WHERE user_id=? AND request_key=?').get(req.session.user.id,key):null;
  if(previous) {
    if(previous.request_fingerprint!==fingerprint) return res.status(409).json({error:{code:'DUPLICATE_KEY',message:'内容已变更，请重新提交'}});
    return res.json({data:{id:previous.id,message:'已收到你的咨询'}});
  }
  const id=db.transaction(()=>{
    const result=db.prepare('INSERT INTO leads(user_id,name,phone_enc,phone_hash,store_id,service_id,contact_time,notes,source,request_key,request_fingerprint,activity_id,consent_version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(req.session.user.id,String(name).trim(),encrypt(phone),hashPhone(phone),Number(storeId),Number(serviceId)||null,String(contactTime).slice(0,80),String(notes).slice(0,300),String(source).slice(0,150),key||null,fingerprint,activityId||null,PRIVACY_VERSION);
    db.prepare("INSERT INTO lead_followups(lead_id,status,notes) VALUES (?,'pending','用户提交咨询')").run(result.lastInsertRowid);
    return Number(result.lastInsertRowid);
  })();
  res.status(201).json({data:{id,message:'已收到你的咨询，门店将按营业安排联系你'}});
});

app.post("/api/events", (req, res) => {
  const allowed = [
    "home_view",
    "store_select",
    "service_view",
    "consult_start",
    "consult_submit",
    "member_view",
    "member_join",
    "benefit_claim",
    "coupon_verify",
    "coupon_redeem",
    "coupon_revoke",
  ];
  if (!allowed.includes(req.body.eventName))
    return badRequest(res, "未知埋点事件");
  db.prepare(
    "INSERT INTO events(event_name,user_id,store_id,service_id,source,properties) VALUES (?,?,?,?,?,?)",
  ).run(
    req.body.eventName,
    req.session?.user?.id || null,
    req.body.storeId || null,
    req.body.serviceId || null,
    req.body.source || "direct",
    JSON.stringify(req.body.properties || {}),
  );
  res.status(201).json({ data: { success: true } });
});

app.get("/api/member", requireUser, (req, res) => {
  const profile = getMemberProfile(req.session.user.id);
  res.json({ data: { ...profile, user: publicUser(profile.user) } });
});

app.post("/api/member/join", requireUser, (req, res) => {
  try {
    const user = joinMember(req.session.user.id);
    res.status(201).json({ data: { user: publicUser(user) } });
  } catch (error) {
    badRequest(res, error.message);
  }
});

app.patch("/api/member/profile", requireUser, consentRequired, (req, res) => {
  const user = db
    .prepare("SELECT * FROM users WHERE id=?")
    .get(req.session.user.id);
  if (user.birthday && req.body.birthday && user.birthday !== req.body.birthday)
    return badRequest(res, "为保障生日权益，生日修改请联系门店核验");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.body.birthday || ""))
    return badRequest(res, "请选择有效生日");
  const parsed=new Date(req.body.birthday+'T00:00:00Z');
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==req.body.birthday||req.body.birthday>new Date().toISOString().slice(0,10)||req.body.birthday<'1900-01-01') return badRequest(res,'请选择真实有效的生日');
  db.prepare("UPDATE users SET birthday=? WHERE id=?").run(
    req.body.birthday,
    user.id,
  );
  res.json({
    data: {
      user: publicUser(
        db.prepare("SELECT * FROM users WHERE id=?").get(user.id),
      ),
    },
  });
});

app.post("/api/member/benefits/:code/claim", requireUser, (req, res) => {
  try {
    res.status(201).json({
      data: claimBenefit(
        req.session.user.id,
        req.params.code,
        req.body.storeId,
      ),
    });
  } catch (error) {
    badRequest(res, error.message);
  }
});

app.get("/api/admin/dashboard", requireStaff, (req, res) => {
  const storeId = staffStoreId(req);
  const condition = storeId ? "WHERE store_id=?" : "";
  const params = storeId ? [storeId] : [];
  const leads = db
    .prepare(
      `SELECT COUNT(*) total,SUM(status='pending') pending,SUM(status='arrived') arrived FROM leads ${condition}`,
    )
    .get(...params);
  const coupons = db
    .prepare(
      `SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN status='redeemed' THEN amount ELSE 0 END),0) amount FROM redemptions ${condition}`,
    )
    .get(...params);
  const customerCondition = storeId ? "WHERE c.store_id=?" : "";
  const customers = db
    .prepare(
      `SELECT COUNT(*) total,SUM(c.visits>=2) repeat,SUM(c.visits) visits,COALESCE(SUM(c.total_spend),0) spend FROM customers c ${customerCondition}`,
    )
    .get(...params);
  const members = storeId
    ? db
        .prepare(
          "SELECT COUNT(DISTINCT u.id) total FROM users u JOIN customers c ON c.phone_hash=u.phone_hash WHERE c.store_id=? AND u.member_since IS NOT NULL",
        )
        .get(storeId)
    : db
        .prepare(
          "SELECT COUNT(*) total FROM users WHERE member_since IS NOT NULL",
        )
        .get();
  const visitCondition = storeId ? "WHERE store_id=? AND" : "WHERE";
  const todayVisits = db
    .prepare(
      `SELECT COUNT(*) total,COALESCE(SUM(amount),0) amount FROM visits ${visitCondition} visit_date=? AND reversed=0`,
    )
    .get(...params, today());
  const trend = db
    .prepare(
      `SELECT visit_date date,COUNT(*) total,COALESCE(SUM(amount),0) amount FROM visits ${visitCondition} reversed=0 GROUP BY visit_date ORDER BY visit_date DESC LIMIT 7`,
    )
    .all(...params)
    .reverse();
  const storeComparison = db
    .prepare(
      `SELECT s.id,s.name,COUNT(DISTINCT c.id) customers,COALESCE(SUM(c.total_spend),0) spend,COALESCE(SUM(c.visits),0) visits FROM stores s LEFT JOIN customers c ON c.store_id=s.id GROUP BY s.id ORDER BY s.id`,
    )
    .all();
  const levelDistribution = db
    .prepare(
      `SELECT c.phone_hash,COALESCE(SUM(CASE WHEN v.reversed=0 THEN v.amount ELSE 0 END),0) spend FROM customers c LEFT JOIN visits v ON v.customer_id=c.id ${storeId ? "WHERE c.store_id=?" : ""} GROUP BY c.phone_hash`,
    )
    .all(...params)
    .reduce((result, item) => {
      const name = levelForSpend(item.spend).name;
      result[name] = (result[name] || 0) + 1;
      return result;
    }, {});
  res.json({
    data: {
      leads,
      coupons,
      customers,
      members,
      todayVisits,
      trend,
      levelDistribution,
      storeComparison: storeId
        ? storeComparison.filter((item) => item.id === storeId)
        : storeComparison,
    },
  });
});

app.get("/api/admin/leads", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "l");
  const rows = db
    .prepare(
      `SELECT l.*,s.name store_name,v.name service_name FROM leads l JOIN stores s ON s.id=l.store_id LEFT JOIN services v ON v.id=l.service_id
    WHERE ${scope.sql} ORDER BY l.created_at DESC`,
    )
    .all(...scope.params);
  res.json({
    data: rows.map((row) => ({
      ...row,
      phone: maskPhone(decrypt(row.phone_enc)),
      phone_enc: undefined,
      phone_hash: undefined,
    })),
  });
});

app.get("/api/admin/leads/:id/followups", requireStaff, (req, res) => {
  const scope = scopeCondition(req);
  const lead = db
    .prepare(`SELECT * FROM leads WHERE id=? AND ${scope.sql}`)
    .get(req.params.id, ...scope.params);
  if (!lead)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "线索不存在" } });
  res.json({
    data: db
      .prepare(
        "SELECT f.*,a.name account_name FROM lead_followups f LEFT JOIN accounts a ON a.id=f.account_id WHERE lead_id=? ORDER BY f.id DESC",
      )
      .all(lead.id),
  });
});

app.post("/api/admin/leads/:id/followups", requireStaff, (req, res) => {
  const scope = scopeCondition(req);
  const lead = db
    .prepare(`SELECT * FROM leads WHERE id=? AND ${scope.sql}`)
    .get(req.params.id, ...scope.params);
  if (!lead)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "线索不存在" } });
  const { status, notes = "" } = req.body;
  if (!["pending", "contacted", "arrived", "invalid"].includes(status))
    return badRequest(res, "无效的线索状态");
  const transaction = db.transaction(() => {
    db.prepare(
      "UPDATE leads SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
    ).run(status, lead.id);
    db.prepare(
      "INSERT INTO lead_followups(lead_id,account_id,status,notes) VALUES (?,?,?,?)",
    ).run(lead.id, req.account.id, status, String(notes).slice(0, 500));
    if (status === "arrived")
      upsertCustomer({
        storeId: lead.store_id,
        name: lead.name,
        phone: decrypt(lead.phone_enc),
        serviceId: lead.service_id,
        visitDate: today(),
        source: lead.source,
        sourceType: "lead",
        sourceId: String(lead.id),
      });
  });
  transaction();
  res.json({ data: { success: true } });
});

app.get("/api/admin/customers", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "c");
  const search = String(req.query.search || "").replace(/\D/g, "");
  let rows = db
    .prepare(
      `SELECT c.*,s.name store_name FROM customers c JOIN stores s ON s.id=c.store_id WHERE ${scope.sql} ORDER BY c.last_visit DESC`,
    )
    .all(...scope.params);
  if (search)
    rows = rows.filter((row) => decrypt(row.phone_enc).includes(search));
  res.json({ data: rows.map((row) => publicCustomer(row)) });
});

app.get("/api/admin/customers/:id", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "c");
  const customer = db
    .prepare(
      `SELECT c.*,s.name store_name FROM customers c JOIN stores s ON s.id=c.store_id WHERE c.id=? AND ${scope.sql}`,
    )
    .get(req.params.id, ...scope.params);
  if (!customer)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "客户不存在" } });
  const visits = db
    .prepare(
      `SELECT v.*,s.name service_name FROM visits v LEFT JOIN services s ON s.id=v.service_id WHERE customer_id=? ORDER BY v.id DESC`,
    )
    .all(customer.id);
  res.json({ data: { customer: publicCustomer(customer, true), visits } });
});

app.post("/api/admin/customers/:id/visits", requireStaff, (req, res) => {
  const scope = scopeCondition(req);
  const customer = db
    .prepare(`SELECT * FROM customers WHERE id=? AND ${scope.sql}`)
    .get(req.params.id, ...scope.params);
  if (!customer)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "客户不存在" } });
  const amount = Number(req.body.amount);
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(req.body.visitDate || "")
  )
    return badRequest(res, "请输入有效金额和日期");
  const sourceId = randomId("VISIT");
  upsertCustomer({
    storeId: customer.store_id,
    name: req.body.name || customer.name,
    phone: decrypt(customer.phone_enc),
    serviceId: req.body.serviceId || null,
    amount,
    visitDate: req.body.visitDate,
    source: customer.source,
    sourceType: "manual",
    sourceId,
  });
  awardVisitPoints(customer.phone_hash, amount, "manual", sourceId);
  res.status(201).json({ data: { success: true } });
});

app.post(
  "/api/admin/coupons/verify",
  requireStaff,
  asyncRoute(async (req, res) => {
    const storeId = staffStoreId(req, req.body.storeId);
    if (!storeId) return badRequest(res, "请选择核销门店");
    const code = String(req.body.code || "")
      .trim()
      .toUpperCase();
    const local = db
      .prepare("SELECT * FROM redemptions WHERE coupon_code=?")
      .get(code);
    if (local)
      return badRequest(
        res,
        local.status === "redeemed"
          ? "该券已核销，请勿重复操作"
          : "该券已有核销记录，请在流水中查看",
        "DUPLICATE_COUPON",
      );
    const result = await callMeituan("verify", { code, storeId });
    if (!result.valid) return badRequest(res, "该券当前不可核销");
    res.json({ data: { ...result, storeId } });
  }),
);

app.post(
  "/api/admin/coupons/redeem",
  requireStaff,
  asyncRoute(async (req, res) => {
    const storeId = staffStoreId(req, req.body.storeId);
    const { name = "到店顾客", serviceId = null } = req.body;
    const phone = cleanPhone(req.body.phone);
    const code = String(req.body.code || "")
      .trim()
      .toUpperCase();
    if (!storeId || !validPhone(phone))
      return badRequest(res, "请选择门店并填写客户手机号");
    const existing = db
      .prepare("SELECT * FROM redemptions WHERE coupon_code=?")
      .get(code);
    if (existing)
      return res.json({
        data: { id: existing.id, status: existing.status, duplicated: true },
      });
    const verified = await callMeituan("verify", { code, storeId });
    if (!verified.valid) return badRequest(res, "验券未通过，请重新核验");
    const redeemed = await callMeituan("redeem", {
      code,
      orderNo: verified.orderNo,
      storeId,
      idempotencyKey: `${code}:${verified.orderNo}`,
    });
    if (!redeemed.success) return badRequest(res, "平台核销未成功");
    const transaction = db.transaction(() => {
      const result = db
        .prepare(
          `INSERT INTO redemptions(coupon_code,order_no,store_id,service_id,service_name,customer_name,phone_enc,phone_hash,operator_id,amount,status,demo,redeemed_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,'redeemed',?,CURRENT_TIMESTAMP)`,
        )
        .run(
          code,
          verified.orderNo,
          storeId,
          serviceId,
          verified.serviceName,
          name,
          encrypt(phone),
          hashPhone(phone),
          req.account.id,
          verified.amount,
          verified.demo ? 1 : 0,
        );
      upsertCustomer({
        storeId,
        name,
        phone,
        serviceId,
        amount: verified.amount,
        visitDate: today(),
        source: "meituan",
        sourceType: "redemption",
        sourceId: String(result.lastInsertRowid),
      });
      awardVisitPoints(
        hashPhone(phone),
        verified.amount,
        "redemption",
        String(result.lastInsertRowid),
      );
      return Number(result.lastInsertRowid);
    });
    res.status(201).json({
      data: { id: transaction(), status: "redeemed", demo: verified.demo },
    });
  }),
);

app.get("/api/admin/coupons", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "r");
  const rows = db
    .prepare(
      `SELECT r.*,s.name store_name,a.name operator_name FROM redemptions r JOIN stores s ON s.id=r.store_id LEFT JOIN accounts a ON a.id=r.operator_id
    WHERE ${scope.sql} ORDER BY r.id DESC`,
    )
    .all(...scope.params);
  res.json({
    data: rows.map((row) => ({
      ...row,
      phone: maskPhone(decrypt(row.phone_enc)),
      phone_enc: undefined,
      phone_hash: undefined,
    })),
  });
});

app.post(
  "/api/admin/coupons/:id/reverse",
  requireStaff,
  asyncRoute(async (req, res) => {
    const scope = scopeCondition(req);
    const coupon = db
      .prepare(`SELECT * FROM redemptions WHERE id=? AND ${scope.sql}`)
      .get(req.params.id, ...scope.params);
    if (!coupon)
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "核销流水不存在" } });
    if (coupon.status !== "redeemed")
      return badRequest(res, "该流水已撤销或尚未核销");
    if (
      Date.now() -
        new Date(coupon.redeemed_at.replace(" ", "T") + "Z").getTime() >
      10 * 60 * 1000
    )
      return badRequest(res, "已超过 10 分钟撤销时限，请前往美团商家端处理");
    const result = await callMeituan("reverse", {
      code: coupon.coupon_code,
      orderNo: coupon.order_no,
      storeId: coupon.store_id,
    });
    if (!result.success) return badRequest(res, "平台撤销失败");
    const transaction = db.transaction(() => {
      db.prepare(
        "UPDATE redemptions SET status='reversed',reversed_at=CURRENT_TIMESTAMP WHERE id=?",
      ).run(coupon.id);
      db.prepare(
        "UPDATE visits SET reversed=1 WHERE source_type='redemption' AND source_id=?",
      ).run(String(coupon.id));
      const visit = db
        .prepare(
          "SELECT customer_id FROM visits WHERE source_type='redemption' AND source_id=?",
        )
        .get(String(coupon.id));
      if (visit) resetCustomerStats(visit.customer_id);
      reverseVisitPoints("redemption", String(coupon.id));
    });
    transaction();
    res.json({ data: { success: true } });
  }),
);

app.get("/api/admin/coupons/export", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "r");
  const rows = db
    .prepare(
      `SELECT r.coupon_code,r.order_no,s.name store_name,r.service_name,r.amount,r.status,r.demo,r.redeemed_at,r.reversed_at FROM redemptions r JOIN stores s ON s.id=r.store_id WHERE ${scope.sql}`,
    )
    .all(...scope.params);
  const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv =
    "\ufeff" +
    [
      [
        "券码",
        "订单号",
        "门店",
        "项目",
        "金额",
        "状态",
        "演示",
        "核销时间",
        "撤销时间",
      ]
        .map(escape)
        .join(","),
      ...rows.map((row) => Object.values(row).map(escape).join(",")),
    ].join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="redemptions.csv"',
  );
  res.send(csv);
});

app.get("/api/admin/members", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "c");
  let rows = db
    .prepare(
      `SELECT u.phone_hash,u.name,u.phone_enc,COALESCE(SUM(c.visits),0) visits,
    COALESCE(SUM(c.total_spend),0) spend,u.id user_id,u.member_no,u.member_since,u.points
    FROM users u LEFT JOIN customers c ON c.phone_hash=u.phone_hash
    WHERE ${scope.sql} AND u.member_since IS NOT NULL GROUP BY u.id ORDER BY u.member_since DESC`,
    )
    .all(...scope.params);
  const search = String(req.query.search || "").replace(/\D/g, "");
  if (search)
    rows = rows.filter((row) => decrypt(row.phone_enc).includes(search));
  res.json({
    data: rows.map((row) => ({
      ...row,
      phone: maskPhone(decrypt(row.phone_enc)),
      phone_enc: undefined,
      phone_hash: undefined,
      level: getMemberProfile(row.user_id).level,
    })),
  });
});

app.post("/api/admin/members/:userId/points", requireStaff, (req, res) => {
  const user = db
    .prepare("SELECT * FROM users WHERE id=? AND member_since IS NOT NULL")
    .get(req.params.userId);
  if (!user)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "会员不存在" } });
  if (
    req.account.role !== "admin" &&
    !db
      .prepare("SELECT id FROM customers WHERE phone_hash=? AND store_id=?")
      .get(user.phone_hash, req.account.store_id)
  )
    return res
      .status(403)
      .json({ error: { code: "FORBIDDEN", message: "不能管理其他门店会员" } });
  const points = Number(req.body.points);
  if (
    !Number.isInteger(points) ||
    points === 0 ||
    Math.abs(points) > 10000 ||
    !String(req.body.note || "").trim()
  )
    return badRequest(res, "请输入非零整数积分（单次不超过 10000）和调整原因");
  try {
    const result = addPoints(user.id, points, {
      type: "adjustment",
      note: String(req.body.note).trim(),
      sourceType: "admin_adjustment",
      sourceId: randomId("POINT"),
      accountId: req.account.id,
    });
    res.status(201).json({ data: result });
  } catch (error) {
    badRequest(res, error.message);
  }
});

app.get("/api/admin/benefits", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "b");
  const rows = db
    .prepare(
      `SELECT b.*,u.name,u.phone_enc,s.name store_name,a.name operator_name FROM benefit_claims b
    JOIN users u ON u.id=b.user_id JOIN stores s ON s.id=b.store_id LEFT JOIN accounts a ON a.id=b.operator_id
    WHERE ${scope.sql} ORDER BY b.id DESC`,
    )
    .all(...scope.params);
  res.json({
    data: rows.map((row) => ({
      ...row,
      phone: maskPhone(decrypt(row.phone_enc)),
      phone_enc: undefined,
    })),
  });
});

app.post("/api/admin/benefits/:id/use", requireStaff, (req, res) => {
  const scope = scopeCondition(req, "b");
  const claim = db
    .prepare(`SELECT b.* FROM benefit_claims b WHERE b.id=? AND ${scope.sql}`)
    .get(req.params.id, ...scope.params);
  if (!claim)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "权益凭证不存在" } });
  if (claim.status !== "claimed") return badRequest(res, "该权益已使用");
  if (claim.expires_on < today()) return badRequest(res, "该权益已过期");
  db.prepare(
    "UPDATE benefit_claims SET status='used',used_at=CURRENT_TIMESTAMP,operator_id=? WHERE id=?",
  ).run(req.account.id, claim.id);
  res.json({ data: { success: true } });
});

app.get("/api/admin/services", requireStaff, (_req, res) => {
  res.json({
    data: db
      .prepare("SELECT * FROM services ORDER BY sort_order,id")
      .all()
      .map(publicService),
  });
});

app.get("/api/admin/stores", requireStaff, (req, res) => {
  let stores = db
    .prepare("SELECT * FROM stores ORDER BY id")
    .all()
    .map(publicStore);
  if (req.account.role !== "admin")
    stores = stores.filter((store) => store.id === req.account.store_id);
  const accounts =
    req.account.role === "admin"
      ? db
          .prepare(
            "SELECT id,username,name,role,store_id,active,created_at FROM accounts ORDER BY id",
          )
          .all()
      : [];
  res.json({
    data: { stores, accounts, meituanMode: process.env.MEITUAN_MODE || "demo" },
  });
});

app.post("/api/admin/stores", requireStaff, requireAdmin, (req, res) => {
  const {
    name,
    district,
    address,
    phone,
    hours = "",
    traffic = "",
    ranking = "",
    latitude = null,
    longitude = null,
    dianping_url = "",
  } = req.body;
  if (
    !String(name || "").trim() ||
    !String(address || "").trim()
  )
    return badRequest(res, "请填写门店名称和地址");
  if (hours && !/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(hours))
    return badRequest(res, "营业时间格式应为 10:00-21:00");
  if (!validDianpingUrl(dianping_url))
    return badRequest(res, "请填写有效的大众点评 HTTPS 链接");
  if (
    (latitude !== null && latitude !== "" && !Number.isFinite(Number(latitude))) ||
    (longitude !== null && longitude !== "" && !Number.isFinite(Number(longitude)))
  )
    return badRequest(res, "请填写正确的导航坐标");
  const result = db
    .prepare(
      `INSERT INTO stores(name,district,address,phone,hours,traffic,ranking,ranking_updated_at,image,latitude,longitude,dianping_url)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      String(name).trim(),
      district || "深圳",
      address,
      phone,
      hours,
      traffic,
      ranking,
      today(),
      "/static/images/store-reception.jpg",
      latitude === "" ? null : latitude,
      longitude === "" ? null : longitude,
      dianping_url,
    );
  res.status(201).json({ data: { id: Number(result.lastInsertRowid) } });
});

app.patch("/api/admin/stores/:id", requireStaff, (req, res) => {
  const storeId = Number(req.params.id);
  if (req.account.role !== "admin" && req.account.store_id !== storeId)
    return res
      .status(403)
      .json({ error: { code: "FORBIDDEN", message: "不能配置其他门店" } });
  const { closedDates } = req.body;
  if (req.body.hours && !/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(req.body.hours))
    return badRequest(res, "营业时间格式应为 10:00-21:00");
  if (!validDianpingUrl(req.body.dianping_url))
    return badRequest(res, "请填写有效的大众点评 HTTPS 链接");
  const store = db.prepare("SELECT * FROM stores WHERE id=?").get(storeId);
  if (!store)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "门店不存在" } });
  const allowed = [
    "name",
    "district",
    "address",
    "phone",
    "hours",
    "traffic",
    "ranking",
    "latitude",
    "longitude",
    "dianping_url",
  ];
  const fields = allowed.filter((field) => Object.hasOwn(req.body, field));
  if (
    fields.some((field) => ["name", "address"].includes(field) && !String(req.body[field]).trim()) ||
    ["latitude", "longitude"].some(
      (field) => req.body[field] !== undefined && req.body[field] !== "" && !Number.isFinite(Number(req.body[field])),
    )
  )
    return badRequest(res, "门店名称、地址或导航坐标格式不正确");
  if (!fields.length && !Array.isArray(closedDates))
    return badRequest(res, "没有需要保存的字段");
  const assignments = fields.map((field) => `${field}=?`);
  const values = fields.map((field) =>
    ["latitude", "longitude"].includes(field) && req.body[field] === ""
      ? null
      : req.body[field],
  );
  if (Array.isArray(closedDates)) {
    assignments.push("closed_dates=?");
    values.push(JSON.stringify(closedDates));
  }
  assignments.push("ranking_updated_at=?");
  values.push(today(), storeId);
  db.prepare(`UPDATE stores SET ${assignments.join(",")} WHERE id=?`).run(...values);
  res.json({ data: { success: true } });
});

app.delete("/api/admin/stores/:id", requireStaff, requireAdmin, (req, res) => {
  const storeId = Number(req.params.id);
  let outcome;
  try {
    outcome = db.transaction(() => {
      const store = db.prepare("SELECT * FROM stores WHERE id=?").get(storeId);
      if (!store)
        return { status: 404, code: "NOT_FOUND", message: "门店不存在" };

      const { count: total } = db
        .prepare("SELECT COUNT(*) AS count FROM stores")
        .get();
      if (total <= 1)
        return {
          status: 409,
          code: "STORE_LAST",
          message: "至少需保留一家门店，不能删除最后一家门店",
        };

      if (store.active) {
        const { count: activeCount } = db
          .prepare("SELECT COUNT(*) AS count FROM stores WHERE active=1")
          .get();
        if (activeCount <= 1)
          return {
            status: 409,
            code: "STORE_LAST_ACTIVE",
            message: "至少需保留一家启用门店，不能删除最后一家启用门店",
          };
      }

      const references = [
        ["appointments", "预约"],
        ["accounts", "工作账号"],
        ["customers", "会员档案"],
        ["visits", "消费记录"],
        ["redemptions", "核销记录"],
        ["benefit_claims", "权益记录"],
        ["leads", "线索"],
      ];
      for (const [table] of references) {
        const { count } = db
          .prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE store_id=?`)
          .get(storeId);
        if (count > 0)
          return {
            status: 409,
            code: "STORE_IN_USE",
            message: "有关联记录，不能删除，请停用门店",
          };
      }

      for (const row of db.prepare("SELECT payload FROM content_items").all()) {
        let payload;
        try {
          payload = JSON.parse(row.payload);
        } catch {
          continue;
        }
        const storeIds = payload?.storeIds;
        if (!Array.isArray(storeIds)) continue;
        if (storeIds.length === 0 || storeIds.includes(storeId))
          return {
            status: 409,
            code: "STORE_IN_USE",
            message: "有关联记录，不能删除，请停用门店",
          };
      }

      const { count: eventCount } = db
        .prepare("SELECT COUNT(*) AS count FROM events WHERE store_id=?")
        .get(storeId);
      if (eventCount > 0)
        return {
          status: 409,
          code: "STORE_HAS_HISTORY",
          message: "有关联记录，不能删除，请停用门店",
        };

      db.prepare("DELETE FROM stores WHERE id=?").run(storeId);
      return { ok: true };
    })();
  } catch (error) {
    return res
      .status(500)
      .json({ error: { code: "DELETE_FAILED", message: error.message } });
  }
  if (outcome?.ok) return res.json({ data: { success: true } });
  return res
    .status(outcome.status)
    .json({ error: { code: outcome.code, message: outcome.message } });
});

app.post("/api/admin/accounts", requireStaff, requireAdmin, (req, res) => {
  const { username, password, name, role, storeId } = req.body;
  if (
    !/^[A-Za-z0-9_]{4,20}$/.test(username || "") ||
    String(password || "").length < 8 ||
    !["admin", "manager", "staff"].includes(role)
  )
    return badRequest(
      res,
      "账号需为 4–20 位字母数字，密码至少 8 位，并指定角色",
    );
  if (
    role !== "admin" &&
    !db.prepare("SELECT id FROM stores WHERE id=?").get(storeId)
  )
    return badRequest(res, "门店账号必须关联有效门店");
  try {
    const result = db
      .prepare(
        "INSERT INTO accounts(username,password_hash,name,role,store_id) VALUES (?,?,?,?,?)",
      )
      .run(
        username,
        hashPassword(password),
        name || username,
        role,
        role === "admin" ? null : storeId,
      );
    res.status(201).json({ data: { id: Number(result.lastInsertRowid) } });
  } catch {
    badRequest(res, "账号名已存在");
  }
});

app.patch("/api/admin/accounts/:id", requireStaff, requireAdmin, (req, res) => {
  if (Number(req.params.id) === req.account.id && req.body.active === 0)
    return badRequest(res, "不能停用当前登录账号");
  db.prepare("UPDATE accounts SET active=? WHERE id=?").run(
    req.body.active ? 1 : 0,
    req.params.id,
  );
  res.json({ data: { success: true } });
});

app.get("/api/admin/providers", requireStaff, requireAdmin, (_req, res) => {
  const providers = db
    .prepare(
      "SELECT id,name,protocol,base_url,enabled,config,api_key_enc,created_at FROM providers ORDER BY id",
    )
    .all()
    .map((provider) => ({
      ...provider,
      hasKey: Boolean(provider.api_key_enc),
      keyHint: provider.api_key_enc ? "••••••••••••" : "",
      api_key_enc: undefined,
      config: parseJson(provider.config, {}),
    }));
  const models = db
    .prepare("SELECT * FROM models ORDER BY kind,id")
    .all()
    .map((model) => ({
      ...model,
      parameters: parseJson(model.parameters, {}),
    }));
  res.json({ data: { providers, models } });
});

app.post("/api/admin/providers", requireStaff, requireAdmin, (req, res) => {
  const { name, protocol = "openai", baseUrl, apiKey, enabled = 1 } = req.body;
  if (
    !String(name || "").trim() ||
    !["openai", "dashscope"].includes(protocol) ||
    !/^https?:\/\//.test(baseUrl || "")
  )
    return badRequest(res, "请填写服务商名称、协议和有效的接口地址");
  const result = db
    .prepare(
      "INSERT INTO providers(name,protocol,base_url,api_key_enc,enabled) VALUES (?,?,?,?,?)",
    )
    .run(
      String(name).trim(),
      protocol,
      baseUrl.replace(/\/$/, ""),
      apiKey ? encrypt(apiKey) : null,
      enabled ? 1 : 0,
    );
  res.status(201).json({ data: { id: Number(result.lastInsertRowid) } });
});

app.patch(
  "/api/admin/providers/:id",
  requireStaff,
  requireAdmin,
  (req, res) => {
    const provider = db
      .prepare("SELECT * FROM providers WHERE id=?")
      .get(req.params.id);
    if (!provider)
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "服务商不存在" } });
    const baseUrl = req.body.baseUrl ?? provider.base_url;
    if (baseUrl && !/^https?:\/\//.test(baseUrl))
      return badRequest(res, "接口地址必须以 http:// 或 https:// 开头");
    db.prepare(
      "UPDATE providers SET name=?,protocol=?,base_url=?,api_key_enc=?,enabled=?,config=? WHERE id=?",
    ).run(
      req.body.name || provider.name,
      req.body.protocol || provider.protocol,
      baseUrl.replace(/\/$/, ""),
      req.body.apiKey ? encrypt(req.body.apiKey) : provider.api_key_enc,
      req.body.enabled === undefined
        ? provider.enabled
        : req.body.enabled
          ? 1
          : 0,
      req.body.config ? JSON.stringify(req.body.config) : provider.config,
      provider.id,
    );
    res.json({ data: { success: true } });
  },
);

app.post(
  "/api/admin/providers/:id/test",
  requireStaff,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const models = await listRemoteModels(req.params.id);
    res.json({
      data: {
        success: true,
        count: models.length,
        models: models.slice(0, 100),
      },
    });
  }),
);

app.post("/api/admin/models", requireStaff, requireAdmin, (req, res) => {
  const {
    providerId,
    remoteModel,
    displayName,
    kind,
    isDefault = 0,
  } = req.body;
  if (
    !db.prepare("SELECT id FROM providers WHERE id=?").get(providerId) ||
    !String(remoteModel || "").trim() ||
    !["text", "image", "video"].includes(kind)
  )
    return badRequest(res, "请选择服务商并填写模型 ID、名称和类型");
  const transaction = db.transaction(() => {
    if (isDefault)
      db.prepare("UPDATE models SET is_default=0 WHERE kind=?").run(kind);
    const result = db
      .prepare(
        "INSERT INTO models(provider_id,remote_model,display_name,kind,is_default) VALUES (?,?,?,?,?)",
      )
      .run(
        providerId,
        String(remoteModel).trim(),
        displayName || remoteModel,
        kind,
        isDefault ? 1 : 0,
      );
    return Number(result.lastInsertRowid);
  });
  try {
    res.status(201).json({ data: { id: transaction() } });
  } catch {
    badRequest(res, "相同服务商下该模型与类型已存在");
  }
});

app.patch("/api/admin/models/:id", requireStaff, requireAdmin, (req, res) => {
  const model = db
    .prepare("SELECT * FROM models WHERE id=?")
    .get(req.params.id);
  if (!model)
    return res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "模型不存在" } });
  const transaction = db.transaction(() => {
    if (req.body.isDefault)
      db.prepare("UPDATE models SET is_default=0 WHERE kind=?").run(model.kind);
    db.prepare(
      "UPDATE models SET display_name=?,enabled=?,is_default=? WHERE id=?",
    ).run(
      req.body.displayName || model.display_name,
      req.body.enabled === undefined ? model.enabled : req.body.enabled ? 1 : 0,
      req.body.isDefault ? 1 : model.is_default,
      model.id,
    );
  });
  transaction();
  res.json({ data: { success: true } });
});

app.delete("/api/admin/models/:id", requireStaff, requireAdmin, (req, res) => {
  if (
    db
      .prepare("SELECT id FROM ai_tasks WHERE model_id=? LIMIT 1")
      .get(req.params.id)
  )
    return badRequest(res, "该模型已有生成记录，请停用而不是删除");
  db.prepare("DELETE FROM models WHERE id=?").run(req.params.id);
  res.json({ data: { success: true } });
});

app.use("/api", (_req, res) =>
  res.status(404).json({
    error: { code: "NOT_FOUND", message: "接口不存在或已从当前版本移除" },
  }),
);

app.use((error, _req, res, _next) => {
  console.error(error.message);
  const status =
    error.status || (error instanceof AiError ? error.status : 500);
  res.status(status).json({
    error: {
      code: error.code || "SERVER_ERROR",
      message: production && status>=500 ? "服务暂时不可用，请稍后重试" : error.message || "服务暂时不可用",
    },
  });
});

const h5Directory = path.resolve(directory, "..", "dist", "build", "h5");
if (fs.existsSync(h5Directory)) {
  app.use(express.static(h5Directory));
  app.get("/{*path}", (_req, res) =>
    res.sendFile(path.join(h5Directory, "index.html")),
  );
}

export default app;
