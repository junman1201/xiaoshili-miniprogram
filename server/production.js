export const production = process.env.NODE_ENV === 'production';
export function validateProduction() {
  if (!production) return;
  const required = ['DATA_KEY','WECHAT_APPID','WECHAT_SECRET','PUBLIC_ORIGIN'];
  const missing = required.filter(k => !process.env[k]);
  if (missing.length) throw new Error('正式环境缺少配置：' + missing.join(', '));
  if (Buffer.from(process.env.DATA_KEY, 'base64').length !== 32) throw new Error('DATA_KEY 必须为 Base64 编码的 32 字节密钥');
  if (!/^https:\/\//.test(process.env.PUBLIC_ORIGIN)) throw new Error('PUBLIC_ORIGIN 必须为 HTTPS 地址');
  if (process.env.SEED_LEGACY_DEMO === '1') throw new Error('正式环境禁止演示数据初始化');
}
validateProduction();
