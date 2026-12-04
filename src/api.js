import { MP_API_BASE } from "./config.js";

export let baseUrl = "";
// #ifdef MP-WEIXIN
baseUrl = MP_API_BASE;
// #endif

export function assetUrl(url) {
  if (!url) return url;
  if (url.startsWith("/static/")) return `${baseUrl}${url}`;
  if (url.startsWith("/uploads/")) return `${baseUrl}${url}`;
  return url;
}

export function request(path, options = {}) {
  const staff = options.staff || path.startsWith("/admin/");
  const token = uni.getStorageSync(staff ? "staffToken" : "userToken");
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${baseUrl}/api${path}`,
      method: options.method || "GET",
      timeout: 15000,
      data: options.data,
      header: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.header || {}),
      },
      success: (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300)
          resolve(response.data.data);
        else {
          const error = new Error(
            response.data?.error?.message ||
              `请求失败 (${response.statusCode})`,
          );
          error.code = response.data?.error?.code;
          error.status = response.statusCode;
          if (response.statusCode === 401) {
            uni.removeStorageSync(staff ? 'staffToken' : 'userToken');
            if (staff) { uni.removeStorageSync('staffAccount'); uni.navigateTo({url:'/pages/admin/login'}); }
            error.message = staff ? '登录已过期，请重新登录' : '登录已过期，请再次提交，已填写内容会保留';
          }
          reject(error);
        }
      },
      fail: (error) =>
        reject(
          new Error(
            "网络暂时不可用，请检查网络后重试",
          ),
        ),
    });
  });
}

let userLogin;
let checkedToken = '';
let checkedAt = 0;
export function ensureUser() {
  if (userLogin) return userLogin;
  userLogin = loginUser().finally(() => { userLogin = null; });
  return userLogin;
}
async function loginUser() {
  const existing=uni.getStorageSync('userToken');
  if (existing && checkedToken===existing && Date.now()-checkedAt<60000) return existing;
  if (existing) {
    let me;
    try {me=await request('/auth/me');} catch(error) {if(error.status!==401)throw error;}
    if(me?.type==='user') {checkedToken=existing;checkedAt=Date.now();uni.setStorageSync('user',me.user);return existing;}
    uni.removeStorageSync('userToken');uni.removeStorageSync('user');
  }
  let result;
  // #ifdef MP-WEIXIN
  try {
    const login=await new Promise((resolve,reject)=>uni.login({provider:'weixin',success:resolve,fail:reject}));
    result=await request('/auth/wechat',{method:'POST',data:{code:login.code}});
  } catch(error) {
    if(error.code!=='WECHAT_NOT_CONFIGURED') throw error;
    const runtime=await request('/runtime');
    if(runtime.production) throw error;
    result=await request('/auth/guest',{method:'POST',data:{}});
  }
  // #endif
  // #ifndef MP-WEIXIN
  result=await request('/auth/guest',{method:'POST',data:{}});
  // #endif
  uni.setStorageSync('userToken',result.token);uni.setStorageSync('user',result.user);
  checkedToken=result.token;checkedAt=Date.now();
  return result.token;
}
export const PRIVACY_VERSION='2026-12-04';
export async function recordConsent() {
  await ensureUser();
  await request('/privacy/consent',{method:'POST',data:{version:PRIVACY_VERSION}});
  uni.setStorageSync('privacyAgreed',true);uni.setStorageSync('privacyVersion',PRIVACY_VERSION);
}

export async function track(eventName, data = {}) {
  try {
    if (!uni.getStorageSync("privacyAgreed")) return;
    await ensureUser();
    await request("/events", {
      method: "POST",
      data: {
        eventName,
        source: uni.getStorageSync("source") || "direct",
        ...data,
      },
    });
  } catch {
    /* 埋点失败不阻断业务 */
  }
}

export function toast(message, icon = "none") {
  uni.showToast({ title: String(message).slice(0, 40), icon, duration: 2400 });
}
