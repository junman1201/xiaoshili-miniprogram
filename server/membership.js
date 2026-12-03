import { db } from "./db.js";
import { randomId } from "./security.js";

export const MEMBER_LEVELS = [
  {
    code: "new",
    name: "新朋友",
    english: "NEW FRIEND",
    threshold: 0,
    multiplier: 1,
    summary: "入会礼、状态评估、积分累计",
  },
  {
    code: "joy",
    name: "心悦会员",
    english: "JOY MEMBER",
    threshold: 2000,
    multiplier: 1.2,
    summary: "1.2 倍积分、生日月关怀、专属活动",
  },
  {
    code: "premium",
    name: "臻享会员",
    english: "PREMIUM MEMBER",
    threshold: 6000,
    multiplier: 1.5,
    summary: "1.5 倍积分、季度护理复盘、优先服务",
  },
  {
    code: "private",
    name: "私享会员",
    english: "PRIVATE MEMBER",
    threshold: 12000,
    multiplier: 2,
    summary: "双倍积分、年度专属礼遇、私享活动",
  },
];

export const MEMBER_BENEFITS = [
  {
    code: "welcome",
    title: "新友入会礼",
    description: "首次到店可领取品牌花草茶与一份护理体验装。",
    minLevel: 0,
    claimable: true,
  },
  {
    code: "birthday",
    title: "生日月关怀",
    description: "完善生日后，可在生日月领取会员专属护理小礼。",
    minLevel: 1,
    claimable: true,
    birthday: true,
  },
  {
    code: "care-review",
    title: "季度护理复盘",
    description: "与门店顾问回顾护理记录，调整后续护理节奏。",
    minLevel: 2,
    claimable: false,
  },
  {
    code: "private-event",
    title: "私享主题活动",
    description: "优先参与品牌植物护理与身心放松主题活动。",
    minLevel: 3,
    claimable: false,
  },
];

function cutoffDate() {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 1);
  return date.toLocaleDateString("en-CA");
}

export function levelForSpend(spend) {
  return (
    [...MEMBER_LEVELS].reverse().find((level) => spend >= level.threshold) ||
    MEMBER_LEVELS[0]
  );
}

export function addPoints(
  userId,
  change,
  { type, note, sourceType, sourceId, accountId = null },
) {
  const transaction = db.transaction(() => {
    const existing = db
      .prepare(
        "SELECT * FROM point_transactions WHERE source_type=? AND source_id=?",
      )
      .get(sourceType, sourceId);
    if (existing) return existing;
    const user = db.prepare("SELECT * FROM users WHERE id=?").get(userId);
    if (!user) throw new Error("会员账号不存在");
    const balance = user.points + change;
    if (balance < 0) throw new Error("积分余额不足");
    const result = db
      .prepare(
        `INSERT INTO point_transactions(user_id,points_change,balance_after,type,note,source_type,source_id,account_id)
      VALUES (?,?,?,?,?,?,?,?)`,
      )
      .run(
        userId,
        change,
        balance,
        type,
        note,
        sourceType,
        sourceId,
        accountId,
      );
    db.prepare("UPDATE users SET points=? WHERE id=?").run(balance, userId);
    return db
      .prepare("SELECT * FROM point_transactions WHERE id=?")
      .get(result.lastInsertRowid);
  });
  return transaction();
}

export function joinMember(userId) {
  const user = db.prepare("SELECT * FROM users WHERE id=?").get(userId);
  if (!user?.phone_hash) throw new Error("请先在“我的”完善称呼与手机号");
  if (user.member_since) return user;
  const memberNo = `XSL${String(userId).padStart(7, "0")}`;
  const transaction = db.transaction(() => {
    db.prepare(
      "UPDATE users SET member_since=CURRENT_TIMESTAMP,member_no=? WHERE id=? AND member_since IS NULL",
    ).run(memberNo, userId);
    addPoints(userId, 50, {
      type: "welcome",
      note: "新会员入会赠积分",
      sourceType: "member_join",
      sourceId: String(userId),
    });
  });
  transaction();
  return db.prepare("SELECT * FROM users WHERE id=?").get(userId);
}

export function getMemberProfile(userId) {
  const user = db.prepare("SELECT * FROM users WHERE id=?").get(userId);
  if (!user) throw new Error("用户不存在");
  const summary = user.phone_hash
    ? db
        .prepare(
          `SELECT COUNT(DISTINCT c.id) customer_records,
    COALESCE(SUM(CASE WHEN v.reversed=0 AND v.visit_date>=? THEN v.amount ELSE 0 END),0) annual_spend,
    COUNT(DISTINCT CASE WHEN v.reversed=0 THEN v.id END) visits
    FROM customers c LEFT JOIN visits v ON v.customer_id=c.id WHERE c.phone_hash=?`,
        )
        .get(cutoffDate(), user.phone_hash)
    : { annual_spend: 0, visits: 0 };
  const level = levelForSpend(summary.annual_spend);
  const levelIndex = MEMBER_LEVELS.findIndex(
    (item) => item.code === level.code,
  );
  const nextLevel = MEMBER_LEVELS[levelIndex + 1] || null;
  const claims = db
    .prepare(
      `SELECT b.*,s.name store_name FROM benefit_claims b JOIN stores s ON s.id=b.store_id WHERE user_id=? ORDER BY b.id DESC`,
    )
    .all(userId);
  const benefits = MEMBER_BENEFITS.map((benefit) => {
    const period = benefit.birthday ? String(new Date().getFullYear()) : "once";
    const claim = claims.find(
      (item) => item.benefit_code === benefit.code && item.period === period,
    );
    let status = levelIndex < benefit.minLevel ? "locked" : "available";
    if (
      levelIndex >= benefit.minLevel &&
      benefit.birthday &&
      (!user.birthday ||
        Number(user.birthday.slice(5, 7)) !== new Date().getMonth() + 1)
    )
      status = "unavailable";
    if (claim) status = claim.status;
    return { ...benefit, status, claim };
  });
  const points = db
    .prepare(
      "SELECT * FROM point_transactions WHERE user_id=? ORDER BY id DESC LIMIT 50",
    )
    .all(userId);
  const visits = user.phone_hash
    ? db
        .prepare(
          `SELECT v.id,v.amount,v.visit_date,v.reversed,s.name service_name,st.name store_name
    FROM visits v JOIN customers c ON c.id=v.customer_id JOIN stores st ON st.id=v.store_id LEFT JOIN services s ON s.id=v.service_id
    WHERE c.phone_hash=? ORDER BY v.visit_date DESC,v.id DESC LIMIT 30`,
        )
        .all(user.phone_hash)
    : [];
  return {
    user,
    annual_spend: summary.annual_spend,
    visitCount: summary.visits,
    level,
    nextLevel,
    levelIndex,
    remaining: nextLevel
      ? Math.max(0, nextLevel.threshold - summary.annual_spend)
      : 0,
    progress: nextLevel
      ? Math.min(100, (summary.annual_spend / nextLevel.threshold) * 100)
      : 100,
    benefits,
    points,
    visits,
    claims,
  };
}

export function claimBenefit(userId, benefitCode, storeId) {
  const profile = getMemberProfile(userId);
  if (!profile.user.member_since) throw new Error("请先免费加入会员");
  const benefit = profile.benefits.find((item) => item.code === benefitCode);
  if (!benefit?.claimable)
    throw new Error("该权益无需领取，到店向顾问出示会员身份即可");
  if (benefit.status === "locked") throw new Error("达到相应会员等级后可领取");
  if (benefit.status === "unavailable")
    throw new Error("请在生日月领取，或先在我的页面完善生日");
  if (benefit.claim) throw new Error("该权益已领取，请查看权益凭证");
  if (!db.prepare("SELECT id FROM stores WHERE id=? AND active=1").get(storeId))
    throw new Error("请选择有效门店");
  const expires = new Date();
  expires.setDate(expires.getDate() + (benefit.birthday ? 31 : 90));
  const result = db
    .prepare(
      `INSERT INTO benefit_claims(user_id,store_id,benefit_code,claim_code,period,expires_on)
    VALUES (?,?,?,?,?,?)`,
    )
    .run(
      userId,
      storeId,
      benefitCode,
      randomId("GIFT"),
      benefit.birthday ? String(new Date().getFullYear()) : "once",
      expires.toLocaleDateString("en-CA"),
    );
  return db
    .prepare("SELECT * FROM benefit_claims WHERE id=?")
    .get(result.lastInsertRowid);
}

export function awardVisitPoints(phoneHash, amount, sourceType, sourceId) {
  if (!amount || amount <= 0) return;
  const user = db
    .prepare(
      "SELECT * FROM users WHERE phone_hash=? AND member_since IS NOT NULL",
    )
    .get(phoneHash);
  if (!user) return;
  const profile = getMemberProfile(user.id);
  const points = Math.round(amount * profile.level.multiplier);
  addPoints(user.id, points, {
    type: "visit",
    note: `到店消费累积 · ${profile.level.multiplier} 倍`,
    sourceType,
    sourceId,
  });
}

export function reverseVisitPoints(sourceType, sourceId) {
  const original = db
    .prepare(
      "SELECT * FROM point_transactions WHERE source_type=? AND source_id=?",
    )
    .get(sourceType, sourceId);
  if (!original || original.points_change <= 0) return;
  addPoints(original.user_id, -original.points_change, {
    type: "reversal",
    note: `冲正：${original.note}`,
    sourceType: `${sourceType}_reversal`,
    sourceId,
  });
}
