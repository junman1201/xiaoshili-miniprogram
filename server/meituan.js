import crypto from "node:crypto";

const mode = () => process.env.MEITUAN_MODE || "demo";

export async function callMeituan(action, payload) {
  if (mode() === "demo") {
    if (!/^[A-Za-z0-9]{8,24}$/.test(payload.code || ""))
      throw new Error("演示券码应为 8–24 位字母或数字");
    const suffix = crypto
      .createHash("md5")
      .update(payload.code)
      .digest("hex")
      .slice(0, 10)
      .toUpperCase();
    if (action === "verify") {
      return {
        code: payload.code,
        orderNo: `MT${suffix}`,
        serviceName: "轻氧紧致塑形单次体验",
        amount: 398,
        valid: true,
        demo: true,
        message: "演示验券成功，未向美团发起真实请求",
      };
    }
    if (action === "redeem")
      return {
        success: true,
        redeemedAt: new Date().toISOString(),
        demo: true,
      };
    if (action === "reverse")
      return {
        success: true,
        reversedAt: new Date().toISOString(),
        demo: true,
      };
  }
  const base = process.env.MEITUAN_BASE_URL;
  if (!base || !process.env.MEITUAN_AUTH_TOKEN)
    throw new Error("美团服务商尚未配置，不能执行真实核销");
  const paths = {
    verify: "/coupon/verify",
    redeem: "/coupon/redeem",
    reverse: "/coupon/reverse",
  };
  const response = await fetch(`${base.replace(/\/$/, "")}${paths[action]}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.MEITUAN_AUTH_TOKEN}`,
    },
    body: JSON.stringify({ ...payload, appKey: process.env.MEITUAN_APP_KEY }),
  });
  const data = await response.json();
  if (!response.ok || data.success === false)
    throw new Error(data.message || `美团接口请求失败 (${response.status})`);
  return data;
}
