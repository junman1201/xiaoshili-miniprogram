export const serviceCategories = [
  "减重",
  "塑形",
  "调理",
  "女性专属",
  "中医芳疗",
  "全身项目",
  "面部护理",
  "面部抗衰",
];

const dianpingSearch = (name) =>
  `https://www.dianping.com/search/keyword/7/0_${encodeURIComponent(name)}`;

const store = ({
  branch,
  district,
  address,
  phone = "",
  latitude,
  longitude,
  rating = null,
  mapUid,
  image,
  legacyId,
  legacyName,
}) => ({
  name: `小室里 · ${branch}`,
  district,
  address,
  phone,
  latitude,
  longitude,
  rating,
  review_count: 0,
  ranking: "",
  ranking_updated_at: "2026-11-30",
  hours: "",
  closed_dates: "[]",
  image,
  traffic: "",
  map_uid: mapUid,
  dianping_url: dianpingSearch(`小室里BeautéHouse美塑中心 ${branch}`),
  source_note: "地址与导航坐标来自公开地图 POI，门店点评来源标识为大众点评。资料核对于 2026-11-30。",
  active: 1,
  legacyId,
  legacyName,
});

export const officialStores = [
  store({
    branch: "南山店",
    district: "南山区 · 中洲控股中心",
    address: "深圳市南山区粤海街道中洲控股中心 B 座 6 楼 E",
    latitude: 22.517285,
    longitude: 113.932818,
    rating: 5,
    mapUid: "3db6b855c59f2e7fbb17e7ab",
    image: "/static/images/store-hallway.jpg",
    legacyId: 1,
    legacyName: "小室里 · 南山海岸城店",
  }),
  store({
    branch: "福田店",
    district: "福田区 · 岗厦汇",
    address: "深圳市福田区福华路岗厦汇 C1 栋 2501 号",
    latitude: 22.533673,
    longitude: 114.066208,
    rating: 4.7,
    mapUid: "ac8a5ceaf333999ecac3db2e",
    image: "/static/images/store-lounge.jpg",
    legacyId: 2,
    legacyName: "小室里 · 福田卓悦中心店",
  }),
  store({
    branch: "莲花北店",
    district: "福田区 · 莲花北",
    address: "深圳市福田区莲花街道莲花路 1116 号莲花北富莲大厦 2 栋 002A1-2B",
    phone: "13714048579",
    latitude: 22.56053,
    longitude: 114.054487,
    mapUid: "d18de03d99fd4ef06f4760dd",
    image: "/static/images/store-archway.jpg",
  }),
  store({
    branch: "罗湖店",
    district: "罗湖区 · 兆鑫汇金广场",
    address: "深圳市罗湖区南湖街道深南东路 3085 号兆鑫汇金广场 A 座 507",
    phone: "15323811395",
    latitude: 22.542587,
    longitude: 114.117074,
    rating: 5,
    mapUid: "202f1ee095ae5e04d7851fea",
    image: "/static/images/store-reception.jpg",
  }),
  store({
    branch: "中洲店",
    district: "宝安区 · 中洲中央公寓",
    address: "深圳市宝安区新安街道中洲中央公寓 1305",
    phone: "18138878635",
    latitude: 22.572453,
    longitude: 113.906901,
    rating: 4.7,
    mapUid: "eada120196e26f63c356ac1b",
    image: "/static/images/store-flowers.jpg",
  }),
  store({
    branch: "前海店",
    district: "南山区 · 前海卓越金融中心",
    address: "深圳市南山区梦海大道前海卓越金融中心",
    latitude: 22.530092,
    longitude: 113.900446,
    mapUid: "14480e4161d732759d82ea7a",
    image: "/static/images/store-interior.jpg",
  }),
  store({
    branch: "万象天地店",
    district: "南山区 · 万象天地",
    address: "深圳市南山区粤海街道大冲商务中心 C 座 2177",
    latitude: 22.540883,
    longitude: 113.953073,
    rating: 4.5,
    mapUid: "0e68b9717ec56f1d9c09f732",
    image: "/static/images/store-lounge-wide.jpg",
  }),
];

const categoryContent = {
  减重: "围绕日常身体管理与状态记录开展护理，具体流程以到店评估为准。",
  塑形: "围绕局部线条与身体感受开展护理，具体部位和强度以到店沟通为准。",
  调理: "结合品牌护理流程进行身体放松与状态调理，具体安排以到店评估为准。",
  女性专属: "为女性顾客提供专项护理，服务前请主动告知健康状况与特殊生理时期。",
  中医芳疗: "结合芳香护理与品牌手法进行放松体验，不替代医疗诊断或治疗。",
  全身项目: "以全身放松与舒缓体验为主，时长与对应价格按所选方案确定。",
  面部护理: "根据当下肤况进行清洁、补水与护理，具体步骤以到店沟通为准。",
  面部抗衰: "围绕面部紧致、滋润与放松开展日常护理，个体体验存在差异。",
};

const categoryImages = {
  减重: "/static/images/body-care.jpg",
  塑形: "/static/images/treatment.jpg",
  调理: "/static/images/hero-spa.jpg",
  女性专属: "/static/images/body-care.jpg",
  中医芳疗: "/static/images/hero-spa.jpg",
  全身项目: "/static/images/hero-spa.jpg",
  面部护理: "/static/images/facial.jpg",
  面部抗衰: "/static/images/facial.jpg",
};

// 字段顺序：标识、分类、项目名、英文名、时长、会员价、疗程价、疗程次数。
const menuRows = [
  ["weight-endocrine", "减重", "汉方内分泌减重调理", "Traditional Endocrine Conditioning", 60, 498, "咨询客服", null],
  ["weight-easy", "减重", "易瘦体质调理", "EASY SLIMMING", 60, 498, "3980", 10],
  ["weight-indiba", "减重", "INDIBA 热能代谢调理", "INDIBA Thermal Metabolism Care", 60, 1680, "9800", 10],
  ["shaping-robolex", "塑形", "入门款 · ROBOLEX 局部塑形纤体", "SLIMMING BODY", 60, 628, "6800", 15],
  ["shaping-indiba", "塑形", "西班牙 INDIBA 减脂塑形", "INDIBA BODY CARE", 45, 880, "6800", 10],
  ["shaping-naris", "塑形", "日本 NARIS CAVI 3S PRO【黑金版】", "JAPAN NARIS CAVI 3S PRO", 30, 1280, "8800", 10],
  ["shaping-cavitzero", "塑形", "日本 CAVITZERO【基础版】", "JAPAN CAVIZERO", 30, 880, "5980", 10],
  ["conditioning-local", "调理", "韵姿 VAGHEGGI · 局部淋巴引流排毒", "LOCAL LYMPHATIC CARE", 60, 780, "5680", 10],
  ["conditioning-full", "调理", "韵姿 VAGHEGGI · 全身淋巴引流排毒", "FULL BODY LYMPHATIC CARE", 90, 1480, "9800", 10],
  ["conditioning-lean", "调理", "汉方美养 · 易瘦体质调理", "EASY LEAN BODY", 60, 598, "3980", 10],
  ["conditioning-qi", "调理", "汉方美养 · 全身熨烫气血调理", "QI-BLOOD CONDITIONING", 90, 980, "6800", 10],
  ["women-kncipp-care", "女性专属", "德国 KNCIPP 胸部疏通护理", "CHESTCARE", 60, 780, "3980", 10],
  ["women-kncipp-detox", "女性专属", "德国 KNCIPP 胸部排毒护理", "CHESTCARE", 80, 980, "7800", 10],
  ["women-swiss-small", "女性专属", "瑞士柏瑞诗莱小疏通净化护理", "CHESTCARE", 60, 980, "6800", 10],
  ["women-swiss-full", "女性专属", "瑞士柏瑞诗莱大净化排毒护理", "CHESTCARE", 90, 1280, "12800", 10],
  ["women-hip", "女性专属", "38C 蜜桃臀疗胶原护理", "HIPCARE", 45, 980, "6800", 10],
  ["tcm-spleen", "中医芳疗", "[后天之本 · 气血之源] 脾胃暖暖调理", "AROMATHERAPY OF CHINESE MEDICINE", 45, 680, "5680", 10],
  ["tcm-seabuckthorn", "中医芳疗", "[轻盈纤细 · 湿胖拜拜] 沙棘祛湿调理", "AROMATHERAPY OF CHINESE MEDICINE", 45, 680, "3980", 10],
  ["tcm-digestion", "中医芳疗", "[脾胃佳 · 湿不再] 肠胃通畅调理", "AROMATHERAPY OF CHINESE MEDICINE", 45, 598, "4680", 10],
  ["tcm-shoulder", "中医芳疗", "[酸痛僵硬 · 瞬间舒畅] 肩颈肌群深度按摩", "AROMATHERAPY OF CHINESE MEDICINE", 60, 680, "6800", 10],
  ["tcm-head", "中医芳疗", "[头昏脑胀 · 补觉充电] 精油醒脑安眠头疗", "AROMATHERAPY OF CHINESE MEDICINE", 60, 598, "3980", 10],
  ["tcm-balance", "中医芳疗", "[气血双调 · 平衡内养] 颐养平衡", "BALANCE & DECOMPRESS", 90, 880, "5680", 10],
  ["tcm-zen", "中医芳疗", "[强体质 · 守护生命之源] ZEN 特色疗法 · 14 条经络大通关", "AROMATHERAPY OF CHINESE MEDICINE", 120, 2880, "19800", 10],
  ["body-balance", "全身项目", "平衡舒压放松护理", "Balancing Stress-Relief Relaxing Treatment", [70, 100], [498, 698], "3680 / 5680", null],
  ["body-hot-stone", "全身项目", "暖暖热石 · 东方特色之旅", "ORIENTAL COUPLES RETREAT", 90, 798, "5700", 10],
  ["facial-simone", "面部护理", "法国 SIMONE MAHLER 水漾年华护理", "SIMONE MAHLER FACIAL CARE", 60, 798, "4980", 10],
  ["facial-super-three", "面部护理", "SUPERFACIAL 超清秀净颜三部曲", "SUPERFACIAL", 60, 798, "3980", 10],
  ["facial-super-five", "面部护理", "SUPERFACIAL 超清秀光耀五部曲", "SUPERFACIAL", 70, 980, "5980", 10],
  ["facial-super-diamond", "面部护理", "SUPERFACIAL 超清秀钻石焕颜", "SUPERFACIAL", 70, 1280, "8800", 10],
  ["antiage-spa", "面部抗衰", "面部提升活肌再生拨筋 SPA", "FACIAL CARE", 60, 468, "2980", 10],
  ["antiage-biodroga", "面部抗衰", "德国宝迪佳 BIODROGA 水漾面部保湿护理", "BIODROGA FACIAL CARE", 60, 598, "4680", 10],
  ["antiage-eye", "面部抗衰", "眼部胶原护理", "EYE COLLAGEN CARE", 45, 880, "3980", 10],
  ["antiage-firming", "面部抗衰", "面部紧致护理", "FACIAL FIRMING CARE", 60, 980, "7800", 10],
  ["antiage-magic-hand", "面部抗衰", "MAGIC HAND 小颜提升", "MAGIC HAND", [45, 90], [1080], "7800", 10],
];

const featuredKeys = new Set(["shaping-indiba", "body-balance", "facial-simone"]);

export const officialServices = menuRows.map(
  ([key, category, name, subtitle, duration, price, coursePrice, sessions], index) => ({
    menu_key: key,
    category,
    name,
    subtitle,
    price: Array.isArray(price) ? price[0] : price,
    duration: Array.isArray(duration) ? duration[0] : duration,
    duration_options: JSON.stringify(Array.isArray(duration) ? duration : [duration]),
    price_options: JSON.stringify(Array.isArray(price) ? price : [price]),
    course_price: coursePrice,
    course_sessions: sessions,
    image: `/static/images/editorial/v1/service-${key}.jpg`,
    highlights: JSON.stringify([category, "到店沟通", "会员价"]),
    description: categoryContent[category],
    technology: "使用疗程单所列品牌或护理方式，实际操作以门店当期项目与个人状态沟通为准。",
    suitable: "希望体验该类日常护理的成年顾客，体验前请与护理师充分沟通。",
    contraindications: "患有高血压、心脏病，处于孕期或存在其他并发症的顾客，请在体验任何护理项目前先咨询医生，并确保护理师知悉您的身体情况。",
    course: "疗程购买前请确认适用门店、有效期、预约与退改规则。",
    faqs: "[]",
    featured: featuredKeys.has(key) ? 1 : 0,
    sort_order: index + 1,
    active: 1,
  }),
);

function migrated(db, name) {
  return db.prepare("SELECT name FROM content_migrations WHERE name=?").get(name);
}

function markMigrated(db, name) {
  db.prepare("INSERT INTO content_migrations(name) VALUES (?)").run(name);
}

export function applyOfficialCatalog(db) {
  db.transaction(() => {
    if (!migrated(db, "official-stores-2026-11-30")) {
      const update = db.prepare(`UPDATE stores SET
        name=@name,district=@district,address=@address,phone=@phone,
        latitude=@latitude,longitude=@longitude,rating=@rating,
        review_count=@review_count,ranking=@ranking,
        ranking_updated_at=@ranking_updated_at,hours=@hours,closed_dates=@closed_dates,
        image=@image,traffic=@traffic,map_uid=@map_uid,
        dianping_url=@dianping_url,source_note=@source_note,active=@active
        WHERE id=@id`);
      const insert = db.prepare(`INSERT INTO stores(
        name,district,address,phone,latitude,longitude,rating,review_count,
        ranking,ranking_updated_at,hours,closed_dates,image,traffic,map_uid,
        dianping_url,source_note,active
      ) VALUES (
        @name,@district,@address,@phone,@latitude,@longitude,@rating,@review_count,
        @ranking,@ranking_updated_at,@hours,@closed_dates,@image,@traffic,@map_uid,
        @dianping_url,@source_note,@active
      )`);
      for (const item of officialStores) {
        const { legacyId, legacyName, ...record } = item;
        const existing = db.prepare("SELECT id FROM stores WHERE map_uid=?").get(item.map_uid);
        if (existing) {
          update.run({ ...record, id: existing.id });
          continue;
        }
        const legacy = legacyId
          ? db.prepare("SELECT id,name FROM stores WHERE id=?").get(legacyId)
          : null;
        if (legacy && legacy.name === legacyName) {
          update.run({ ...record, id: legacy.id });
        } else {
          insert.run(record);
        }
      }
      db.prepare("UPDATE accounts SET name='南山店长' WHERE username='store1'").run();
      db.prepare("UPDATE accounts SET name='福田店员' WHERE username='staff2'").run();
      markMigrated(db, "official-stores-2026-11-30");
    }

    if (!migrated(db, "official-menu-2026-11-30")) {
      db.prepare("UPDATE services SET active=0 WHERE menu_key IS NULL").run();
      const upsert = db.prepare(`INSERT INTO services(
        menu_key,category,name,subtitle,price,duration,duration_options,
        price_options,course_price,course_sessions,image,highlights,description,
        technology,suitable,contraindications,course,faqs,featured,sort_order,active
      ) VALUES (
        @menu_key,@category,@name,@subtitle,@price,@duration,@duration_options,
        @price_options,@course_price,@course_sessions,@image,@highlights,@description,
        @technology,@suitable,@contraindications,@course,@faqs,@featured,@sort_order,@active
      ) ON CONFLICT(menu_key) WHERE menu_key IS NOT NULL DO UPDATE SET
        category=excluded.category,name=excluded.name,subtitle=excluded.subtitle,
        price=excluded.price,duration=excluded.duration,
        duration_options=excluded.duration_options,price_options=excluded.price_options,
        course_price=excluded.course_price,course_sessions=excluded.course_sessions,
        image=excluded.image,highlights=excluded.highlights,description=excluded.description,
        technology=excluded.technology,suitable=excluded.suitable,
        contraindications=excluded.contraindications,course=excluded.course,
        faqs=excluded.faqs,featured=excluded.featured,sort_order=excluded.sort_order,active=1`);
      for (const item of officialServices) upsert.run(item);
      markMigrated(db, "official-menu-2026-11-30");
    }

    // Replace the original shared photographs once; preserve later operator image edits.
    if (!migrated(db, "editorial-imagery-2026-12-02")) {
      const updateImage = db.prepare(
        "UPDATE services SET image=? WHERE menu_key=? AND image=?",
      );
      for (const item of officialServices) {
        updateImage.run(item.image, item.menu_key, categoryImages[item.category]);
      }
      markMigrated(db, "editorial-imagery-2026-12-02");
    }
  })();
}
