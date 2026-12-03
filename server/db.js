import { production } from "./production.js";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  encrypt,
  hashPhone,
  hashPassword,
  verifyPassword,
  maskPhone,
  decrypt,
} from "./security.js";
import { applyOfficialCatalog } from "./catalog.js";

const directory = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = path.join(directory, "data");
fs.mkdirSync(dataDirectory, { recursive: true });

const database = new DatabaseSync(
  process.env.DB_PATH || path.join(dataDirectory, "xiaoshili.db"),
);
database.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
export const db = {
  prepare: (...args) => database.prepare(...args),
  exec: (...args) => database.exec(...args),
  transaction(callback) {
    return (...args) => {
      if (database.isTransaction) return callback(...args);
      database.exec("BEGIN IMMEDIATE");
      try {
        const result = callback(...args);
        database.exec("COMMIT");
        return result;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    };
  },
};

// 测试与脚本用：显式关闭数据库连接，Windows 上未关闭的连接会锁住 .db/.db-wal，
// 导致临时目录删除时报 EBUSY。
export function closeDatabase() {
  try {
    database.close();
  } catch {
    /* 已关闭或连接已失效时忽略 */
  }
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  openid TEXT UNIQUE,
  name TEXT DEFAULT '',
  phone_enc TEXT,
  phone_hash TEXT UNIQUE,
  points INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','manager','staff')),
  store_id INTEGER,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT UNIQUE NOT NULL,
  subject_type TEXT NOT NULL,
  subject_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS stores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  district TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  rating REAL DEFAULT 5,
  review_count INTEGER DEFAULT 0,
  ranking TEXT DEFAULT '',
  ranking_updated_at TEXT,
  hours TEXT DEFAULT '10:00-21:00',
  closed_dates TEXT DEFAULT '[]',
  image TEXT,
  traffic TEXT DEFAULT '',
  active INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  price REAL NOT NULL,
  duration INTEGER NOT NULL,
  image TEXT,
  highlights TEXT DEFAULT '[]',
  description TEXT DEFAULT '',
  technology TEXT DEFAULT '',
  suitable TEXT DEFAULT '',
  contraindications TEXT DEFAULT '',
  course TEXT DEFAULT '',
  faqs TEXT DEFAULT '[]',
  featured INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_no TEXT UNIQUE NOT NULL,
  user_id INTEGER,
  customer_name TEXT NOT NULL,
  phone_enc TEXT NOT NULL,
  phone_hash TEXT NOT NULL,
  store_id INTEGER NOT NULL,
  service_id INTEGER NOT NULL,
  booking_date TEXT NOT NULL,
  booking_time TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  change_count INTEGER DEFAULT 0,
  notes TEXT DEFAULT '',
  source TEXT DEFAULT 'direct',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(store_id) REFERENCES stores(id),
  FOREIGN KEY(service_id) REFERENCES services(id)
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  name TEXT NOT NULL,
  phone_enc TEXT NOT NULL,
  phone_hash TEXT NOT NULL,
  store_id INTEGER NOT NULL,
  service_id INTEGER,
  contact_time TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status TEXT DEFAULT 'pending',
  source TEXT DEFAULT 'direct',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lead_followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL,
  account_id INTEGER,
  status TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  phone_enc TEXT NOT NULL,
  phone_hash TEXT NOT NULL,
  visits INTEGER DEFAULT 0,
  total_spend REAL DEFAULT 0,
  last_visit TEXT,
  source TEXT DEFAULT 'direct',
  notes TEXT DEFAULT '',
  points INTEGER DEFAULT 0,
  UNIQUE(store_id, phone_hash)
);
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  store_id INTEGER NOT NULL,
  service_id INTEGER,
  amount REAL DEFAULT 0,
  visit_date TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id TEXT,
  reversed INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(source_type, source_id)
);
-- 团购核销功能已下线（2026-12）。redemptions 表与 visits / point_transactions / benefit_claims
-- 一律保留，只作为历史数据留存与门店删除的历史关联校验，不再写入任何演示或业务数据。
CREATE TABLE IF NOT EXISTS redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coupon_code TEXT NOT NULL,
  order_no TEXT NOT NULL,
  platform TEXT DEFAULT 'meituan',
  store_id INTEGER NOT NULL,
  service_id INTEGER,
  service_name TEXT DEFAULT '',
  customer_name TEXT DEFAULT '',
  phone_enc TEXT,
  phone_hash TEXT,
  operator_id INTEGER,
  amount REAL DEFAULT 0,
  status TEXT DEFAULT 'verified',
  demo INTEGER DEFAULT 0,
  redeemed_at TEXT,
  reversed_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(coupon_code, order_no)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_name TEXT NOT NULL,
  user_id INTEGER,
  store_id INTEGER,
  service_id INTEGER,
  source TEXT DEFAULT 'direct',
  properties TEXT DEFAULT '{}',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS providers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  protocol TEXT DEFAULT 'openai',
  base_url TEXT DEFAULT '',
  api_key_enc TEXT,
  enabled INTEGER DEFAULT 1,
  config TEXT DEFAULT '{}',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS models (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL,
  remote_model TEXT NOT NULL,
  display_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('text','image','video')),
  enabled INTEGER DEFAULT 1,
  is_default INTEGER DEFAULT 0,
  parameters TEXT DEFAULT '{}',
  UNIQUE(provider_id, remote_model, kind)
);
CREATE TABLE IF NOT EXISTS ai_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_no TEXT UNIQUE NOT NULL,
  user_id INTEGER,
  model_id INTEGER,
  kind TEXT NOT NULL,
  prompt TEXT NOT NULL,
  options TEXT DEFAULT '{}',
  status TEXT DEFAULT 'queued',
  result TEXT,
  error TEXT,
  remote_task_id TEXT,
  elapsed_ms INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS point_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  points_change INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  type TEXT NOT NULL,
  note TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  account_id INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(source_type,source_id)
);
CREATE TABLE IF NOT EXISTS benefit_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  store_id INTEGER NOT NULL,
  benefit_code TEXT NOT NULL,
  claim_code TEXT UNIQUE NOT NULL,
  period TEXT NOT NULL,
  status TEXT DEFAULT 'claimed',
  expires_on TEXT NOT NULL,
  claimed_at TEXT DEFAULT CURRENT_TIMESTAMP,
  used_at TEXT,
  operator_id INTEGER,
  UNIQUE(user_id,benefit_code,period)
);
CREATE INDEX IF NOT EXISTS idx_appointments_store_date ON appointments(store_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_leads_store ON leads(store_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone_hash);
CREATE INDEX IF NOT EXISTS idx_tasks_user ON ai_tasks(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_points_user ON point_transactions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_benefits_store ON benefit_claims(store_id, status);
CREATE TABLE IF NOT EXISTS content_migrations (
  name TEXT PRIMARY KEY,
  applied_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

function ensureColumn(table, column, definition) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((item) => item.name === column))
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
ensureColumn("users", "member_since", "TEXT");
ensureColumn("users", "member_no", "TEXT");
ensureColumn("users", "birthday", "TEXT");
ensureColumn("stores", "map_uid", "TEXT");
ensureColumn("stores", "dianping_url", "TEXT");
ensureColumn("stores", "source_note", "TEXT DEFAULT ''");
ensureColumn("services", "menu_key", "TEXT");
ensureColumn("services", "duration_options", "TEXT DEFAULT '[]'");
ensureColumn("services", "price_options", "TEXT DEFAULT '[]'");
ensureColumn("services", "course_price", "TEXT DEFAULT ''");
ensureColumn("services", "course_sessions", "INTEGER");
database.exec(`
CREATE UNIQUE INDEX IF NOT EXISTS idx_stores_map_uid ON stores(map_uid) WHERE map_uid IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_services_menu_key ON services(menu_key) WHERE menu_key IS NOT NULL;
`);

const json = (value) => JSON.stringify(value);

function seed() {
  if (
    process.env.SEED_LEGACY_DEMO === "1" &&
    db.prepare("SELECT COUNT(*) count FROM stores").get().count === 0
  ) {
    const insertStore = db.prepare(`INSERT INTO stores
      (name,district,address,phone,latitude,longitude,rating,review_count,ranking,ranking_updated_at,hours,closed_dates,image,traffic)
      VALUES (@name,@district,@address,@phone,@latitude,@longitude,@rating,@review_count,@ranking,@ranking_updated_at,@hours,@closed_dates,@image,@traffic)`);
    insertStore.run({
      name: "小室里 · 南山海岸城店",
      district: "南山区 · 海岸城",
      address: "深圳市南山区文心五路 33 号海岸城购物中心东座 2 层",
      phone: "0755-86561218",
      latitude: 22.5175,
      longitude: 113.9363,
      rating: 4.9,
      review_count: 326,
      ranking: "南山区塑形热门榜 TOP 3",
      ranking_updated_at: "2026-11-30",
      hours: "10:00-21:00",
      closed_dates: "[]",
      image: "/static/images/store-hallway.jpg",
      traffic: "地铁 2/11 号线后海站 D1 口，步行约 6 分钟",
    });
    insertStore.run({
      name: "小室里 · 福田卓悦中心店",
      district: "福田区 · 卓悦中心",
      address: "深圳市福田区福华一路 348 号卓悦中心西区 L3",
      phone: "0755-83269026",
      latitude: 22.5356,
      longitude: 114.0557,
      rating: 4.8,
      review_count: 218,
      ranking: "福田区身体护理人气榜 TOP 5",
      ranking_updated_at: "2026-11-30",
      hours: "10:00-22:00",
      closed_dates: "[]",
      image: "/static/images/store-lounge-wide.jpg",
      traffic: "地铁 1/4 号线会展中心站 A 口，步行约 8 分钟",
    });
  }

  db.prepare(
    "UPDATE stores SET image='/static/images/store-hallway.jpg' WHERE id=1 AND image='/static/images/studio.jpg'",
  ).run();
  db.prepare(
    "UPDATE stores SET image='/static/images/store-lounge-wide.jpg' WHERE id=2 AND image='/static/images/interior.jpg'",
  ).run();

  if (
    process.env.SEED_LEGACY_DEMO === "1" &&
    db.prepare("SELECT COUNT(*) count FROM services").get().count === 0
  ) {
    const insert = db.prepare(`INSERT INTO services
      (category,name,subtitle,price,duration,image,highlights,description,technology,suitable,contraindications,course,faqs,featured,sort_order)
      VALUES (@category,@name,@subtitle,@price,@duration,@image,@highlights,@description,@technology,@suitable,@contraindications,@course,@faqs,@featured,@sort_order)`);
    const services = [
      {
        category: "塑形",
        name: "轻氧紧致塑形",
        subtitle: "放松紧绷，让线条回到轻盈状态",
        price: 398,
        duration: 60,
        image: "/static/images/treatment.jpg",
        highlights: ["分区评估", "紧致护理", "独立房间"],
        description:
          "从身体状态评估开始，结合温和仪器与手法护理，关注腰腹、腿部等容易紧绷的部位。每次护理均记录感受，按个人节奏调整方案。",
        technology:
          "分区温热护理配合专业手法，强度按耐受度逐档调整，不使用夸张功效承诺。",
        suitable: "久坐、运动后紧绷，希望进行日常身体管理与线条护理的人群。",
        contraindications:
          "孕期、皮肤破损、急性炎症或身体不适期间请暂缓。特殊健康状况请先咨询医生。",
        course: "建议先体验单次护理，再由顾问根据状态和作息讨论后续频率。",
        faqs: [
          {
            q: "护理过程会不会不舒服？",
            a: "强度会逐步调整，过程中可随时告诉护理师你的感受。",
          },
          {
            q: "需要提前准备什么？",
            a: "正常饮食即可，建议穿着方便更换的衣物并提前 10 分钟到店。",
          },
        ],
        featured: 1,
        sort_order: 1,
      },
      {
        category: "减脂",
        name: "轻体循环管理",
        subtitle: "从一次专业的身体状态记录开始",
        price: 298,
        duration: 45,
        image: "/static/images/body-care.jpg",
        highlights: ["状态记录", "温和护理", "方案建议"],
        description:
          "记录基础状态与生活习惯，以舒缓循环和放松护理为主，为后续身体管理提供参考。",
        technology:
          "采用非医疗场景下的日常身体护理流程，重视体验感与持续记录。",
        suitable: "生活节奏快、缺少运动、希望建立身体管理习惯的人群。",
        contraindications: "发热、急性疾病、孕期或医嘱需要休息时不建议体验。",
        course: "可先从每周一次的轻护理开始，根据实际感受调整。",
        faqs: [
          {
            q: "一次能看到变化吗？",
            a: "个体感受存在差异，本项目以日常护理和状态管理为目标，不承诺即时减脂效果。",
          },
        ],
        featured: 1,
        sort_order: 2,
      },
      {
        category: "面部",
        name: "云感净透面部护理",
        subtitle: "给忙碌生活留一段安静时间",
        price: 268,
        duration: 50,
        image: "/static/images/facial.jpg",
        highlights: ["温和清洁", "补水舒缓", "肤况记录"],
        description:
          "针对干燥与城市环境带来的紧绷感，进行温和清洁、补水与放松护理。",
        technology: "根据当下肤况选择护理步骤，减少不必要的叠加项目。",
        suitable: "肌肤干燥、清洁需求明显或希望享受放松护理的人群。",
        contraindications:
          "皮肤破损、过敏发作期或正在接受治疗时请先咨询专业人士。",
        course: "日常可按肤况每 2–4 周进行一次，敏感期请适当延长间隔。",
        faqs: [
          {
            q: "护理后可以化妆吗？",
            a: "通常可以，若当下肤况敏感，护理师会给出更具体的建议。",
          },
        ],
        featured: 1,
        sort_order: 3,
      },
      {
        category: "身体护理",
        name: "深眠肩背舒缓",
        subtitle: "释放久坐积累的肩背压力",
        price: 328,
        duration: 60,
        image: "/static/images/hero-spa.jpg",
        highlights: ["肩背放松", "呼吸引导", "轻音空间"],
        description: "结合呼吸节奏与舒缓手法，照顾肩背和颈侧的紧绷区域。",
        technology: "以人工手法为主，按个人承受能力调整力度。",
        suitable: "长期伏案、肩背紧张、希望放松休息的人群。",
        contraindications: "急性损伤、骨关节疾病或疼痛原因不明时请先就医。",
        course: "根据工作强度安排，护理后适当补水并避免立即剧烈运动。",
        faqs: [],
        featured: 0,
        sort_order: 4,
      },
      {
        category: "塑形",
        name: "腿部轻盈护理",
        subtitle: "照顾每一步的轻松感",
        price: 358,
        duration: 55,
        image: "/static/images/studio.jpg",
        highlights: ["腿部护理", "舒缓放松", "独立空间"],
        description:
          "面向日常久站与久坐人群的腿部放松护理，关注舒适度和护理节奏。",
        technology: "温热放松配合轻柔手法，避开不适部位。",
        suitable: "久站、久坐及运动后需要腿部放松的人群。",
        contraindications: "静脉曲张急性期、皮肤损伤或不明原因肿胀时请先就医。",
        course: "根据日常活动量灵活安排。",
        faqs: [],
        featured: 0,
        sort_order: 5,
      },
      {
        category: "面部",
        name: "润泽舒颜护理",
        subtitle: "简洁步骤，回应干燥紧绷",
        price: 368,
        duration: 65,
        image: "/static/images/facial.jpg",
        highlights: ["润泽护理", "肤况评估", "安静体验"],
        description: "以补水和舒缓为主的完整面部护理。",
        technology: "按肤况减少步骤，避免过度护理。",
        suitable: "干燥、缺水与换季紧绷人群。",
        contraindications: "过敏发作期与皮肤破损时暂缓。",
        course: "结合肤况和季节调整。",
        faqs: [],
        featured: 0,
        sort_order: 6,
      },
    ];
    for (const service of services)
      insert.run({
        ...service,
        highlights: json(service.highlights),
        faqs: json(service.faqs),
      });
  }

  applyOfficialCatalog(db);

  if (db.prepare("SELECT COUNT(*) count FROM accounts").get().count === 0) {
    const insert = db.prepare(
      "INSERT INTO accounts(username,password_hash,name,role,store_id) VALUES (?,?,?,?,?)",
    );
    if (production) {
      const password = process.env.INITIAL_ADMIN_PASSWORD;
      if (!password || password.length < 16) throw new Error('首次生产初始化需设置至少 16 位 INITIAL_ADMIN_PASSWORD');
      insert.run(process.env.INITIAL_ADMIN_USER || 'admin', hashPassword(password), '总部运营', 'admin', null);
    } else {
      insert.run("admin", hashPassword("Xsl@2026"), "总部运营", "admin", null);
      insert.run("store1", hashPassword("Store@2026"), "南山店长", "manager", 1);
      insert.run("staff2", hashPassword("Staff@2026"), "福田店员", "staff", 2);
    }
  }

  if (db.prepare("SELECT COUNT(*) count FROM appointments").get().count === 0) {
    const insert =
      db.prepare(`INSERT INTO appointments(booking_no,customer_name,phone_enc,phone_hash,store_id,service_id,booking_date,booking_time,status,source)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    const today = new Date().toLocaleDateString("en-CA");
    const rows = [
      [
        "XSL-DEMO01",
        "林女士",
        "13800138001",
        1,
        1,
        today,
        "14:00",
        "pending",
        "scan",
      ],
      [
        "XSL-DEMO02",
        "周女士",
        "13800138002",
        1,
        2,
        today,
        "16:30",
        "arrived",
        "share",
      ],
      [
        "XSL-DEMO03",
        "陈女士",
        "13800138003",
        2,
        3,
        today,
        "18:00",
        "pending",
        "search",
      ],
    ];
    for (const [
      no,
      name,
      phone,
      store,
      service,
      date,
      time,
      status,
      source,
    ] of rows)
      insert.run(
        no,
        name,
        encrypt(phone),
        hashPhone(phone),
        store,
        service,
        date,
        time,
        status,
        source,
      );
  }
}

export function seedProviders() {
  const provider = db.prepare("SELECT id FROM providers WHERE name = ?");
  const insertProvider = db.prepare(
    "INSERT INTO providers(name,protocol,base_url,api_key_enc,enabled) VALUES (?,?,?,?,?)",
  );
  const insertModel = db.prepare(
    "INSERT OR IGNORE INTO models(provider_id,remote_model,display_name,kind,is_default) VALUES (?,?,?,?,?)",
  );
  if (!provider.get("BOLI")) {
    const result = insertProvider.run(
      "BOLI",
      "openai",
      process.env.BOLI_BASE_URL || "",
      process.env.BOLI_API_KEY ? encrypt(process.env.BOLI_API_KEY) : null,
      process.env.BOLI_BASE_URL && process.env.BOLI_API_KEY ? 1 : 0,
    );
    const id = Number(result.lastInsertRowid);
    insertModel.run(
      id,
      "boli-default-chat",
      "BOLI 推理模型（待配置）",
      "text",
      0,
    );
    insertModel.run(
      id,
      "boli-default-image",
      "BOLI 图片模型（待配置）",
      "image",
      0,
    );
    insertModel.run(
      id,
      "boli-default-video",
      "BOLI 视频模型（待配置）",
      "video",
      0,
    );
  }
  if (process.env.MOONSHOT_API_KEY && !provider.get("Moonshot AI")) {
    const result = insertProvider.run(
      "Moonshot AI",
      "openai",
      "https://api.moonshot.cn/v1",
      encrypt(process.env.MOONSHOT_API_KEY),
      1,
    );
    const id = Number(result.lastInsertRowid);
    insertModel.run(id, "kimi-k3", "Kimi K3", "text", 1);
    insertModel.run(id, "kimi-k3.1-pro", "Kimi K3.1 Pro", "text", 0);
    insertModel.run(
      id,
      "kimi-k3.1-pro-highspeed",
      "Kimi K3.1 Pro 高速版",
      "text",
      0,
    );
  }
  const moonshot = provider.get("Moonshot AI");
  if (moonshot) {
    insertModel.run(moonshot.id, "kimi-k3", "Kimi K3", "text", 1);
    insertModel.run(moonshot.id, "kimi-k3.1-pro", "Kimi K3.1 Pro", "text", 0);
    insertModel.run(
      moonshot.id,
      "kimi-k3.1-pro-highspeed",
      "Kimi K3.1 Pro 高速版",
      "text",
      0,
    );
    db.prepare(
      "UPDATE models SET enabled=0,is_default=0 WHERE remote_model='moonshot-v1-8k'",
    ).run();
    db.prepare(
      "UPDATE models SET is_default=CASE WHEN remote_model='kimi-k3' THEN 1 ELSE 0 END WHERE kind='text'",
    ).run();
  }
  if (process.env.DASHSCOPE_API_KEY && !provider.get("阿里云百炼")) {
    const result = insertProvider.run(
      "阿里云百炼",
      "dashscope",
      "https://dashscope.aliyuncs.com",
      encrypt(process.env.DASHSCOPE_API_KEY),
      1,
    );
    const id = Number(result.lastInsertRowid);
    insertModel.run(id, "qwen-plus", "通义千问 Plus", "text", 1);
    insertModel.run(id, "wanx2.1-t2i-plus", "万相 2.1 图片增强版", "image", 1);
    insertModel.run(id, "wanx2.1-t2v-turbo", "万相 2.1 视频极速版", "video", 1);
  }
}

seed();
if (production) {
  const defaults = ['Xsl@2026','Store@2026','Staff@2026'];
  if (db.prepare('SELECT password_hash FROM accounts WHERE active=1').all().some(a => defaults.some(p => verifyPassword(p, a.password_hash)))) throw new Error('正式环境检测到演示密码，请在部署前更换账号密码');
}

export function parseJson(value, fallback = []) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function publicStore(store) {
  return store
    ? { ...store, closed_dates: parseJson(store.closed_dates) }
    : null;
}

export function publicService(service) {
  return service
    ? {
        ...service,
        highlights: parseJson(service.highlights),
        faqs: parseJson(service.faqs),
        duration_options: parseJson(service.duration_options),
        price_options: parseJson(service.price_options),
      }
    : null;
}

export function publicUser(user) {
  if (!user) return null;
  const phone = decrypt(user.phone_enc);
  return {
    id: user.id,
    name: user.name,
    phone: maskPhone(phone),
    hasPhone: Boolean(phone),
    points: user.points,
    memberSince: user.member_since,
    memberNo: user.member_no,
    birthday: user.birthday,
  };
}

export function publicAppointment(row, revealPhone = false) {
  if (!row) return null;
  const phone = decrypt(row.phone_enc);
  return {
    ...row,
    phone: revealPhone ? phone : maskPhone(phone),
    phone_enc: undefined,
    phone_hash: undefined,
  };
}

export function publicCustomer(row, revealPhone = false) {
  if (!row) return null;
  const phone = decrypt(row.phone_enc);
  return {
    ...row,
    phone: revealPhone ? phone : maskPhone(phone),
    phone_enc: undefined,
    phone_hash: undefined,
  };
}

export function upsertCustomer({
  storeId,
  name,
  phone,
  serviceId = null,
  amount = 0,
  visitDate,
  source = "direct",
  sourceType = "manual",
  sourceId = null,
}) {
  const transaction = db.transaction(() => {
    const phoneHash = hashPhone(phone);
    db.prepare(
      `INSERT INTO customers(store_id,name,phone_enc,phone_hash,source) VALUES (?,?,?,?,?)
      ON CONFLICT(store_id,phone_hash) DO UPDATE SET name=excluded.name`,
    ).run(storeId, name, encrypt(phone), phoneHash, source);
    const customer = db
      .prepare("SELECT * FROM customers WHERE store_id=? AND phone_hash=?")
      .get(storeId, phoneHash);
    const visit = db
      .prepare(
        `INSERT INTO visits(customer_id,store_id,service_id,amount,visit_date,source_type,source_id)
      VALUES (?,?,?,?,?,?,?) ON CONFLICT(source_type,source_id) DO NOTHING`,
      )
      .run(
        customer.id,
        storeId,
        serviceId,
        amount,
        visitDate,
        sourceType,
        sourceId,
      );
    if (visit.changes) {
      db.prepare(
        `UPDATE customers SET visits=(SELECT COUNT(*) FROM visits WHERE customer_id=? AND reversed=0),
        total_spend=(SELECT COALESCE(SUM(amount),0) FROM visits WHERE customer_id=? AND reversed=0),
        last_visit=? WHERE id=?`,
      ).run(customer.id, customer.id, visitDate, customer.id);
    }
    return customer;
  });
  return transaction();
}

export function resetCustomerStats(customerId) {
  db.prepare(
    `UPDATE customers SET visits=(SELECT COUNT(*) FROM visits WHERE customer_id=? AND reversed=0),
    total_spend=(SELECT COALESCE(SUM(amount),0) FROM visits WHERE customer_id=? AND reversed=0),
    last_visit=(SELECT MAX(visit_date) FROM visits WHERE customer_id=? AND reversed=0) WHERE id=?`,
  ).run(customerId, customerId, customerId, customerId);
}
