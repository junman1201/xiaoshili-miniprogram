import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, publicService } from './db.js';
import { requireStaff, requireAdmin } from './auth.js';
import { serviceCategories } from './catalog.js';
import { CARE_COLLECTIONS } from '../src/data/service-collections.js';
import { anniversaryOffers } from '../src/data/activities.js';
import { products as productSeeds } from '../src/data/product-stories.js';

const groups = CARE_COLLECTIONS.map(g => g.name);
const addColumn = (table, name, type) => {
  if (!db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
};
addColumn('services', 'collection', "TEXT DEFAULT ''");
addColumn('services', 'revision', 'INTEGER DEFAULT 1');
addColumn('leads', 'request_key', 'TEXT');
addColumn('leads', 'request_fingerprint', 'TEXT');
addColumn('leads', 'activity_id', 'TEXT');
addColumn('leads', 'consent_version', 'TEXT');
addColumn('users', 'phone_verified', 'INTEGER DEFAULT 0');
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS lead_request_key ON leads(user_id,request_key) WHERE request_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS content_items(id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL, active INTEGER DEFAULT 0, revision INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS content_history(id INTEGER PRIMARY KEY, entity TEXT NOT NULL, entity_id TEXT NOT NULL, payload TEXT NOT NULL, account_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS privacy_consents(user_id INTEGER PRIMARY KEY, version TEXT NOT NULL, accepted_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS data_requests(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL, notes TEXT DEFAULT '', status TEXT DEFAULT 'pending', resolution TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
if (!db.prepare('SELECT name FROM content_migrations WHERE name=?').get('editable-content-v1')) {
  db.transaction(() => {
    for (const g of CARE_COLLECTIONS) for (const key of g.keys) db.prepare('UPDATE services SET collection=? WHERE menu_key=?').run(g.name,key);
    const insert = db.prepare('INSERT INTO content_items(id,kind,payload,active) VALUES (?,?,?,1)');
    insert.run('activity-page','settings',JSON.stringify({title:'十二周年，谢你同行',subtitle:'把相伴的心意，藏进每一份礼遇',yearLabel:'12',memberBenefits:['会员期限内生日护理','终生会员折扣'],extraTitle:'10 月份充值专享',dateNote:'海报中的「10 月份充值专享」适用时间及具体参与条件，请向门店确认。'}));
    for (const offer of anniversaryOffers) insert.run(offer.id,'anniversary',JSON.stringify({...offer,startsAt:'',endsAt:'',storeIds:[],rules:'',sortOrder:offer.amount}));
    db.prepare('INSERT INTO content_migrations(name) VALUES (?)').run('editable-content-v1');
  })();
}
db.exec(`CREATE TABLE IF NOT EXISTS product_stories(
  id TEXT PRIMARY KEY,
  sort_order INTEGER DEFAULT 99,
  active INTEGER DEFAULT 1,
  revision INTEGER DEFAULT 1,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  payload TEXT NOT NULL DEFAULT '{}'
);`);
if (!db.prepare('SELECT name FROM content_migrations WHERE name=?').get('product-stories-v1')) {
  db.transaction(() => {
    const insert = db.prepare('INSERT OR IGNORE INTO product_stories(id,sort_order,active,payload) VALUES (?,?,1,?)');
    productSeeds.forEach((item, index) => insert.run(
      item.id,
      index + 1,
      JSON.stringify({
        name: item.name,
        subtitle: item.subtitle || item.label || '',
        intro: item.intro,
        tags: item.tags,
        blocks: (item.blocks || item.features || []).map((block) => Array.isArray(block)
          ? { title: block[0], text: block[1], image: '' }
          : { title: block.title, text: block.text, image: block.image || '' }),
        source: item.source,
        image: item.image,
      }),
    ));
    db.prepare('INSERT INTO content_migrations(name) VALUES (?)').run('product-stories-v1');
  })();
}
db.exec(`CREATE TABLE IF NOT EXISTS product_settings(
  id INTEGER PRIMARY KEY CHECK(id=1),
  payload TEXT NOT NULL DEFAULT '{}',
  revision INTEGER DEFAULT 1,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);`);
export const PRODUCT_SETTINGS_DEFAULTS = {
  kicker: '产品与护理 · 精选档案',
  title: '好护理，从了解开始',
  subtitle: '看懂产品特点，找到适合自己的护理方向',
  footer: '产品特点供了解参考，具体护理组合与适用情况请咨询门店。',
  cta: '聊聊你的护理需求',
};
db.transaction(() => {
  db.prepare('INSERT OR IGNORE INTO product_settings(id,payload) VALUES (1,?)').run(JSON.stringify(PRODUCT_SETTINGS_DEFAULTS));
})();
export const PRIVACY_VERSION = '2026-12-04';
export function publicProduct(row) {
  const payload = JSON.parse(row.payload || '{}');
  return {
    id: row.id,
    name: payload.name || '',
    subtitle: payload.subtitle || '',
    intro: payload.intro || '',
    tags: Array.isArray(payload.tags) ? payload.tags : [],
    blocks: Array.isArray(payload.blocks) ? payload.blocks : [],
    source: payload.source || '',
    image: payload.image || '',
    sortOrder: row.sort_order,
    active: row.active,
    revision: row.revision,
    updatedAt: row.updated_at,
  };
}
export function publicProducts() {
  return db.prepare('SELECT * FROM product_stories WHERE active=1 ORDER BY sort_order,rowid').all().map(publicProduct);
}
export function publicProductSettings() {
  const row = db.prepare('SELECT * FROM product_settings WHERE id=1').get();
  const payload = JSON.parse(row?.payload || '{}');
  const settings = {};
  for (const key of Object.keys(PRODUCT_SETTINGS_DEFAULTS))
    settings[key] = typeof payload[key] === 'string' && payload[key].trim() ? payload[key] : PRODUCT_SETTINGS_DEFAULTS[key];
  return settings;
}
export function publicActivity(row) {
  const item = {...JSON.parse(row.payload),id:row.id,kind:row.kind,active:row.active,revision:row.revision};
  const now=Date.now();
  item.phase=item.startsAt && Date.parse(item.startsAt)>now?'upcoming':item.endsAt && Date.parse(item.endsAt)<=now?'ended':'available';
  return item;
}
export function contentData() {
  const rows=db.prepare('SELECT * FROM content_items WHERE active=1').all().map(publicActivity);
  return {activitySettings:rows.find(i=>i.kind==='settings')||{},activities:rows.filter(i=>i.kind!=='settings').sort((a,b)=>a.kind==='anniversary'&&b.kind==='anniversary'?a.amount-b.amount:(a.sortOrder||0)-(b.sortOrder||0))};
}
export function getActivity(id) {
  const row=db.prepare("SELECT * FROM content_items WHERE id=? AND kind<>'settings' AND active=1").get(id);
  return row?publicActivity(row):null;
}
const fail = (message,status=400) => {const e=new Error(message);e.status=status;throw e;};
export function imagePath(value) {
  if(typeof value!=='string'||value.length>1000) fail('请选择有效图片');
  if(/^\/(static|uploads)\/[\w\-./]+\.(jpg|jpeg|png|webp)$/i.test(value)&&!value.includes('..')) return value;
  fail('请使用上传后的图片或项目现有图片');
}
function textValue(v,max=5000) {
  if(typeof v!=='string'||v.length>max) fail(`文字长度不能超过 ${max} 字`);
  return v.trim();
}
function validCopy(value) {
  const word=['治疗','疗效','根治','无痛无创'].find(w=>JSON.stringify(value).replaceAll('不替代医疗诊断或治疗','').includes(w));
  if(word) {const e=new Error(`文案包含禁用词“${word}”，请调整后再保存`);e.status=400;e.code='PROHIBITED_COPY';throw e;}
}
function audit(entity,id,payload,account) { db.prepare('INSERT INTO content_history(entity,entity_id,payload,account_id) VALUES (?,?,?,?)').run(entity,String(id),JSON.stringify(payload),account); }
function validateService(input, existing) {
  const data={...existing,...input};
  validCopy(input);
  if(!serviceCategories.includes(data.category)||!groups.includes(data.collection)) fail('请选择项目分类和四大护理归属');
  const out={};
  for(const k of ['name','subtitle','description','technology','suitable','contraindications','course']) out[k]=textValue(data[k]??'',k==='name'?100:5000);
  if(!out.name) fail('项目名称不能为空');
  out.category=data.category;out.collection=data.collection;out.image=imagePath(data.image||'/static/images/treatment.jpg');
  for(const [key,fallback,min] of [['duration_options','duration',15],['price_options','price',0]]) {
    const a=Array.isArray(data[key])&&data[key].length?data[key]:[data[fallback]];
    if(a.length>10||!a.every(n=>Number.isFinite(Number(n))&&Number(n)>=min)) fail('价格或时长档位无效');
    out[key]=JSON.stringify(a.map(Number));out[fallback]=Number(a[0]);
  }
  if(![1,JSON.parse(out.duration_options).length].includes(JSON.parse(out.price_options).length)) fail('价格档位必须与时长对应');
  out.course_price=textValue(String(data.course_price||''),60);
  if(out.course_price && out.course_price!=='咨询客服' && !/^\d+(\.\d{1,2})?(\s*\/\s*\d+(\.\d{1,2})?)*$/.test(out.course_price)) fail('疗程价格请填数字、斜杠分隔的价格或“咨询客服”');
  out.course_sessions=data.course_sessions?Number(data.course_sessions):null;
  if(out.course_sessions!==null&&(!Number.isInteger(out.course_sessions)||out.course_sessions<1)) fail('疗程次数必须为正整数');
  for(const k of ['active','featured']) {out[k]=Number(data[k]??(k==='active'?0:0));if(![0,1].includes(out[k])) fail('状态无效');}
  out.sort_order=Number(data.sort_order??99);if(!Number.isInteger(out.sort_order)||Math.abs(out.sort_order)>1000000) fail('排序无效');
  if(!Array.isArray(data.highlights??[])||(data.highlights??[]).length>12) fail('特点最多 12 条');
  out.highlights=JSON.stringify((data.highlights||[]).map(t=>textValue(t,120)));
  if(!Array.isArray(data.faqs??[])||(data.faqs??[]).length>20) fail('常见问题最多 20 条');
  out.faqs=JSON.stringify((data.faqs||[]).map(f=>({q:textValue(f.q,200),a:textValue(f.a,2000)})));
  return out;
}
function validateContent(input, existing) {
  const v={...existing,...input};
  validCopy(input);
  const kind=existing?.kind||v.kind;
  if(!['settings','anniversary','event'].includes(kind)) fail('活动类型无效');
  const out={};
  for(const key of ['title','subtitle','rules','description','startsAt','endsAt','extraCare','dateNote','extraTitle','yearLabel']) out[key]=textValue(v[key]??'',key==='title'?150:5000);
  if(!out.title) fail('请填写标题');
  for(const k of ['startsAt','endsAt']) if(out[k]&&!Number.isFinite(Date.parse(out[k]))) fail('请填写有效起止时间');
  if(out.startsAt&&out.endsAt&&Date.parse(out.endsAt)<=Date.parse(out.startsAt)) fail('结束时间必须晚于开始时间');
  out.storeIds=v.storeIds??[];
  if(!Array.isArray(out.storeIds)||out.storeIds.some(id=>!Number.isInteger(id)||!db.prepare('SELECT id FROM stores WHERE id=? AND active=1').get(id))) fail('适用门店无效');
  out.sortOrder=Number(v.sortOrder||0);if(!Number.isFinite(out.sortOrder)) fail('排序无效');
  if(kind!=='settings') out.poster=imagePath(v.poster||'/static/images/store-flowers.jpg');
  if(kind==='anniversary') {
    for(const k of ['amount','bonus','experiences','facialValue']) {out[k]=Number(v[k]);if(!Number.isFinite(out[k])||out[k]<0) fail('金额和次数不能为负数');}
    if(out.amount<=0||!Number.isInteger(out.experiences)) fail('充值金额或体验次数无效');
    out.tone=v.tone||'champagne';if(!['champagne','sage','umber','ink'].includes(out.tone)) fail('封面色调无效');
    if(!Array.isArray(v.gifts)||v.gifts.length>20) fail('礼品列表无效');
    out.gifts=v.gifts.map(g=>{const value=Number(g.value);if(!Number.isFinite(value)||value<0) fail('礼品价值无效');return {name:textValue(g.name,200),value};});
  }
  if(kind==='settings') {if(!Array.isArray(v.memberBenefits)||v.memberBenefits.length>10) fail('会员权益无效');out.memberBenefits=v.memberBenefits.map(t=>textValue(t,200));}
  const active=Number(v.active??0);if(![0,1].includes(active)) fail('发布状态无效');
  return {kind,active,payload:JSON.stringify(out)};
}
function productImage(value) {
  if(typeof value!=='string'||value.length>1000) fail('请选择有效图片');
  if(/^[a-z0-9][a-z0-9-]{0,40}$/i.test(value)) return value;
  if(/^\/(static|uploads)\/[\w\-./]+\.(jpg|jpeg|png|webp)$/i.test(value)&&!value.includes('..')) return value;
  fail('请使用上传后的图片或项目现有图片');
}
function validateProductSettings(input) {
  validCopy(input);
  const out = {};
  const limits = { kicker: 40, title: 80, subtitle: 200, footer: 300, cta: 40 };
  for (const [key, max] of Object.entries(limits)) out[key] = textValue(input?.[key] ?? '', max);
  if (!out.title) fail('请填写产品栏目标题');
  return JSON.stringify(out);
}
function validateProduct(input, existing) {
  const v={...existing,...input};
  validCopy(input);
  const out={};
  out.name=textValue(v.name??'',100);
  if(!out.name) fail('请填写产品名称');
  out.subtitle=textValue(v.subtitle??'',200);
  out.intro=textValue(v.intro??'',2000);
  const tags=Array.isArray(v.tags)?v.tags:[];
  if(tags.length>12) fail('标签最多 12 个');
  out.tags=tags.map(t=>textValue(String(t??''),40)).filter(Boolean);
  const blocks=Array.isArray(v.blocks)?v.blocks:[];
  if(blocks.length>20) fail('详细图文最多 20 段');
  out.blocks=blocks.map(b=>({title:textValue(String(b?.title??''),120),text:textValue(String(b?.text??''),3000),image:b?.image?productImage(b.image):''}));
  out.source=textValue(v.source??'',300);
  out.image=v.image?productImage(v.image):'';
  const order=Number(v.sortOrder??99);
  if(!Number.isInteger(order)||Math.abs(order)>1000000) fail('排序无效');
  out.sortOrder=order;
  const active=Number(v.active??0);
  if(![0,1].includes(active)) fail('发布状态无效');
  return {active,payload:JSON.stringify(out)};
}
export function installContent(app,uploadDirectory) {
  const route=fn=>(req,res,next)=>{try{fn(req,res);}catch(e){if(e.status) return res.status(e.status).json({error:{code:e.code||'CONTENT_ERROR',message:e.message}});next(e);}};
  app.post('/api/admin/uploads',requireStaff,requireAdmin,route((req,res)=>{
    const raw=req.body.data;
    if(typeof raw!=='string'||raw.length>1900000||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) fail('图片过大或编码无效，请上传 1.3 MB 以内的图片');
    const buffer=Buffer.from(raw,'base64');
    let ext;
    if(buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) ext='png';
    else if(buffer[0]===255&&buffer[1]===216&&buffer[2]===255) ext='jpg';
    else if(buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP') ext='webp';
    else fail('仅支持 JPG、PNG、WebP 图片，不支持 SVG 或其他文件');
    if(buffer.length<32||buffer.length>1400000) fail('图片大小无效');
    fs.mkdirSync(uploadDirectory,{recursive:true});
    const name=crypto.randomUUID()+'.'+ext;
    fs.writeFileSync(path.join(uploadDirectory,name),buffer,{flag:'wx'});
    audit('upload',name,{bytes:buffer.length},req.account.id);
    res.status(201).json({data:{url:'/uploads/'+name}});
  }));
  app.get('/api/admin/content',requireStaff,requireAdmin,(_req,res)=>res.json({data:db.prepare('SELECT * FROM content_items').all().map(publicActivity)}));
  app.post('/api/admin/content',requireStaff,requireAdmin,route((req,res)=>{
    if(req.body.kind==='settings') fail('页面设置不能重复创建');
    const v=validateContent(req.body);const id=crypto.randomUUID();
    db.prepare('INSERT INTO content_items(id,kind,payload,active) VALUES (?,?,?,?)').run(id,v.kind,v.payload,v.active);
    audit('content',id,{created:JSON.parse(v.payload)},req.account.id);
    res.status(201).json({data:{id}});
  }));
  app.patch('/api/admin/content/:id',requireStaff,requireAdmin,route((req,res)=>{
    const row=db.prepare('SELECT * FROM content_items WHERE id=?').get(req.params.id);if(!row) fail('内容不存在',404);
    if(Number(req.body.revision)!==row.revision) fail('内容已被其他人修改，请重新打开编辑',409);
    const v=validateContent(req.body,publicActivity(row));
    if(row.kind==='settings'&&!v.active) fail('页面设置不能下架');
    db.transaction(()=>{audit('content',row.id,row,req.account.id);db.prepare('UPDATE content_items SET payload=?,active=?,revision=revision+1 WHERE id=?').run(v.payload,v.active,row.id);})();
    res.json({data:{success:true}});
  }));
  app.get('/api/admin/content-history',requireStaff,requireAdmin,(_req,res)=>res.json({data:db.prepare('SELECT id,entity,entity_id,account_id,created_at FROM content_history ORDER BY id DESC LIMIT 100').all()}));
  app.get('/api/products',(_req,res)=>res.json({data:{products:publicProducts(),settings:publicProductSettings()}}));
  app.get('/api/admin/products',requireStaff,requireAdmin,(_req,res)=>res.json({data:db.prepare('SELECT * FROM product_stories ORDER BY sort_order,rowid').all().map(publicProduct)}));
  app.get('/api/admin/product-settings',requireStaff,requireAdmin,(_req,res)=>{
    const row=db.prepare('SELECT * FROM product_settings WHERE id=1').get();
    res.json({data:{...publicProductSettings(),revision:row?.revision??1}});
  });
  app.patch('/api/admin/product-settings',requireStaff,requireAdmin,route((req,res)=>{
    const row=db.prepare('SELECT * FROM product_settings WHERE id=1').get();
    const revision=Number(req.body.revision);
    if(!Number.isInteger(revision)) fail('缺少内容版本号，请刷新后重试',400);
    if(revision!==row.revision) fail('内容已被其他人修改，请重新打开编辑',409);
    const payload=validateProductSettings(req.body);
    db.transaction(()=>{
      const result=db.prepare('UPDATE product_settings SET payload=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=1 AND revision=?').run(payload,revision);
      if(result.changes===0) fail('内容已被其他人修改，请重新打开编辑',409);
      audit('product-settings',1,JSON.parse(payload),req.account.id);
    })();
    res.json({data:{success:true}});
  }));
  app.post('/api/admin/products',requireStaff,requireAdmin,route((req,res)=>{
    const v=validateProduct(req.body);const id=crypto.randomUUID();
    db.prepare('INSERT INTO product_stories(id,payload,active,sort_order) VALUES (?,?,?,?)').run(id,v.payload,v.active,JSON.parse(v.payload).sortOrder);
    audit('product',id,{created:JSON.parse(v.payload)},req.account.id);
    res.status(201).json({data:{id}});
  }));
  app.patch('/api/admin/products/:id',requireStaff,requireAdmin,route((req,res)=>{
    const row=db.prepare('SELECT * FROM product_stories WHERE id=?').get(req.params.id);if(!row) fail('产品不存在',404);
    const revision=Number(req.body.revision);
    if(!Number.isInteger(revision)) fail('缺少内容版本号，请刷新后重试',400);
    if(revision!==row.revision) fail('内容已被其他人修改，请重新打开编辑',409);
    const v=validateProduct(req.body,publicProduct(row));
    db.transaction(()=>{
      const result=db.prepare('UPDATE product_stories SET payload=?,active=?,sort_order=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?').run(v.payload,v.active,JSON.parse(v.payload).sortOrder,row.id,revision);
      if(result.changes===0) fail('内容已被其他人修改，请重新打开编辑',409);
      audit('product',row.id,publicProduct(row),req.account.id);
    })();
    res.json({data:{success:true}});
  }));
  app.post('/api/admin/services',requireStaff,requireAdmin,route((req,res)=>{
    const values=validateService(req.body);const fields=Object.keys(values);
    const result=db.prepare(`INSERT INTO services(${fields.join(',')}) VALUES (${fields.map(()=>'?').join(',')})`).run(...Object.values(values));
    audit('service',result.lastInsertRowid,{created:values},req.account.id);
    res.status(201).json({data:{id:Number(result.lastInsertRowid)}});
  }));
  app.patch('/api/admin/services/:id',requireStaff,requireAdmin,route((req,res)=>{
    const row=db.prepare('SELECT * FROM services WHERE id=?').get(req.params.id);if(!row) fail('项目不存在',404);
    if(req.body.revision!==undefined&&Number(req.body.revision)!==row.revision) fail('项目已被修改，请重新打开编辑',409);
    const values=validateService(req.body,publicService(row));
    db.transaction(()=>{audit('service',row.id,row,req.account.id);db.prepare(`UPDATE services SET ${Object.keys(values).map(k=>k+'=?').join(',')},revision=revision+1 WHERE id=?`).run(...Object.values(values),row.id);})();
    res.json({data:{success:true}});
  }));
}
