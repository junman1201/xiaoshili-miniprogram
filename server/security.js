import crypto from "node:crypto";

const algorithm = "aes-256-gcm";

function key() {
  const configured = process.env.DATA_KEY;
  if (configured) {
    const decoded = Buffer.from(configured, "base64");
    if (decoded.length === 32) return decoded;
  }
  return crypto
    .createHash("sha256")
    .update(process.env.SESSION_SECRET || "xiaoshili-local-development-secret")
    .digest();
}

export function encrypt(value) {
  if (!value) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(algorithm, key(), iv);
  const encrypted = Buffer.concat([
    cipher.update(String(value), "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString("base64url"))
    .join(".");
}

export function decrypt(value) {
  if (!value) return "";
  try {
    const [iv, tag, encrypted] = value
      .split(".")
      .map((part) => Buffer.from(part, "base64url"));
    const decipher = crypto.createDecipheriv(algorithm, key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return "";
  }
}

export const hashPhone = (phone) =>
  crypto
    .createHash("sha256")
    .update(String(phone).replace(/\s/g, ""))
    .digest("hex");
export const maskPhone = (phone) =>
  phone ? String(phone).replace(/^(\d{3})\d{4}(\d{4})$/, "$1****$2") : "未授权";
export const createToken = () => crypto.randomBytes(32).toString("base64url");
export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `${salt.toString("base64url")}.${hash.toString("base64url")}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(".");
  if (!salt || !hash) return false;
  const actual = crypto.scryptSync(
    password,
    Buffer.from(salt, "base64url"),
    64,
  );
  const expected = Buffer.from(hash, "base64url");
  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
}

export const randomId = (prefix) =>
  `${prefix}${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
