import { db, publicUser } from "./db.js";
import { createToken, hashToken, verifyPassword } from "./security.js";

export function createSession(subjectType, subjectId) {
  const token = createToken();
  db.prepare(
    "INSERT INTO sessions(token_hash,subject_type,subject_id,expires_at) VALUES (?,?,?,?)",
  ).run(
    hashToken(token),
    subjectType,
    subjectId,
    Date.now() + 30 * 24 * 3600 * 1000,
  );
  return token;
}

export function getSession(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const session = db
    .prepare("SELECT * FROM sessions WHERE token_hash=? AND expires_at>?")
    .get(hashToken(token), Date.now());
  if (!session) return null;
  if (session.subject_type === "user") {
    const user = db
      .prepare("SELECT * FROM users WHERE id=?")
      .get(session.subject_id);
    return user ? { type: "user", user, token } : null;
  }
  const account = db
    .prepare("SELECT * FROM accounts WHERE id=? AND active=1")
    .get(session.subject_id);
  return account ? { type: "staff", account, token } : null;
}

export function optionalAuth(req, _res, next) {
  req.session = getSession(req);
  next();
}

export function requireUser(req, res, next) {
  if (req.session?.type !== "user")
    return res
      .status(401)
      .json({ error: { code: "UNAUTHORIZED", message: "请先完成用户登录" } });
  next();
}

export function requireStaff(req, res, next) {
  if (req.session?.type !== "staff")
    return res
      .status(401)
      .json({ error: { code: "UNAUTHORIZED", message: "请先登录运营工作台" } });
  req.account = req.session.account;
  next();
}

export function requireAdmin(req, res, next) {
  if (req.account?.role !== "admin")
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "此操作仅限总部运营账号" },
    });
  next();
}

export function staffStoreId(req, requested) {
  return req.account.role === "admin"
    ? Number(requested || req.query.storeId || 0) || null
    : req.account.store_id;
}

export function loginStaff(username, password) {
  const account = db
    .prepare("SELECT * FROM accounts WHERE username=? AND active=1")
    .get(String(username).trim());
  if (!account || !verifyPassword(password, account.password_hash)) return null;
  const { password_hash, ...safe } = account;
  return { token: createSession("staff", account.id), account: safe };
}

export function loginGuest(openid = null) {
  let user = openid
    ? db.prepare("SELECT * FROM users WHERE openid=?").get(openid)
    : null;
  if (!user) {
    const result = db
      .prepare("INSERT INTO users(openid,name) VALUES (?,?)")
      .run(openid, "访客");
    user = db
      .prepare("SELECT * FROM users WHERE id=?")
      .get(result.lastInsertRowid);
  }
  return { token: createSession("user", user.id), user: publicUser(user) };
}
