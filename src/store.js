import { reactive } from "vue";
import { request, assetUrl } from "./api.js";

export const appState = reactive({
  stores: [],
  services: [],
  categories: ["全部"],
  currentStoreId: Number(uni.getStorageSync("storeId")) || 1,
  loaded: false,
  loadedAt: 0,
  loadError: "",
  activities: [],
  activitySettings: {},
  products: [],
  productSettings: {},
  productsLoaded: false,
  productsAt: 0,
  productsError: "",
  productsLoading: null,
  loading: null,
});

export function currentStore() {
  return (
    appState.stores.find((store) => store.id === appState.currentStoreId) ||
    appState.stores[0] ||
    {}
  );
}

export function selectStore(id) {
  appState.currentStoreId = Number(id);
  uni.setStorageSync("storeId", appState.currentStoreId);
}

export function loadBootstrap(force = false) {
  if (appState.loaded && Date.now()-appState.loadedAt<15000 && !force) return Promise.resolve(appState);
  if (appState.loading && !force) return appState.loading;
  appState.loadError = "";
  appState.loading = request("/bootstrap")
    .then((data) => {
      appState.stores = data.stores.map(item => ({...item,image:assetUrl(item.image)}));
      appState.services = data.services.map(item => ({...item,image:assetUrl(item.image)}));
      appState.activities = (data.activities || []).map(item => ({...item,poster:assetUrl(item.poster)}));
      appState.activitySettings = data.activitySettings || {};
      if (Array.isArray(data.products))
        applyProductPayload({ products: data.products, settings: data.productSettings });
      appState.loadedAt = Date.now();
      appState.categories = data.categories;
      appState.loaded = true;
      if (!data.stores.some((store) => store.id === appState.currentStoreId))
        selectStore(data.stores[0]?.id);
      return appState;
    })
    .catch(error => { appState.loadError = error.message; throw error; })
    .finally(() => {
      appState.loading = null;
    });
  return appState.loading;
}

export const statusMap = {
  pending: "待到店",
  arrived: "已到店",
  cancelled: "已取消",
  missed: "未到店",
  contacted: "已联系",
  invalid: "无效",
  redeemed: "已核销",
  reversed: "已撤销",
  queued: "排队中",
  processing: "生成中",
  succeeded: "已完成",
  failed: "失败",
};

export const money = (value) =>
  `¥${Number(value || 0).toFixed(Number(value) % 1 ? 1 : 0)}`;

export const serviceCategoryOptions = [
  "减重",
  "塑形",
  "调理",
  "女性专属",
  "中医芳疗",
  "全身项目",
  "面部护理",
  "面部抗衰",
];

export function serviceDuration(service) {
  const options = service.duration_options?.length
    ? service.duration_options
    : [service.duration];
  return `${options.filter(Boolean).join(" / ")} 分钟`;
}

export function servicePrice(service) {
  const options = service.price_options?.length
    ? service.price_options
    : [service.price];
  return options.filter((value) => value !== null).map(money).join(" / ");
}

export function coursePrice(service) {
  if (!service.course_price) return "";
  if (service.course_price === "咨询客服") return service.course_price;
  const prices = String(service.course_price)
    .split("/")
    .map((value) => money(Number(value.trim())))
    .join(" / ");
  return `${prices}${service.course_sessions ? ` / ${service.course_sessions} 次` : ""}`;
}

export function openStoreNavigation(store) {
  const latitude = Number(store.latitude);
  const longitude = Number(store.longitude);
  if (
    store.latitude === null ||
    store.longitude === null ||
    store.latitude === "" ||
    store.longitude === "" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    uni.showToast({ title: "该门店导航坐标待补充", icon: "none" });
    return;
  }
  // #ifdef H5
  window.location.href = `https://uri.amap.com/navigation?to=${longitude},${latitude},${encodeURIComponent(store.name)}&mode=car&policy=1&src=xiaoshili&coordinate=gaode&callnative=1`;
  return;
  // #endif
  uni.openLocation({
    latitude,
    longitude,
    name: store.name,
    address: store.address,
    fail: () => uni.showToast({ title: "无法打开地图，请复制地址导航", icon: "none" }),
  });
}

export function openStoreDianping(store) {
  if (!store.dianping_url) {
    uni.showToast({ title: "点评链接待补充", icon: "none" });
    return;
  }
  // #ifdef H5
  window.open(store.dianping_url, "_blank", "noopener");
  return;
  // #endif
  uni.setClipboardData({
    data: store.dianping_url,
    success: () => uni.showToast({ title: "点评链接已复制", icon: "none" }),
  });
}

export function refreshCatalog(force=false) { return loadBootstrap(force).catch(() => null); }

// —— 产品介绍：统一状态写入 + 请求顺序校验 + 页面可见性轮询 ——

// 站内图片路径（不带域名，可直接保存回后台）。兼容早期 editorial 短名称（如 cavizero）。
export function productImagePath(image) {
  if (!image) return "";
  if (/^[a-z0-9][a-z0-9-]{0,40}$/i.test(image))
    return `/static/images/editorial/v1/product-${image}.jpg`;
  return image;
}

// 用于 <image src>：站内路径补全小程序域名。
export function productImage(image) {
  return assetUrl(productImagePath(image));
}

let productRequestSeq = 0;

// 唯一写入入口：产品列表、栏目设置、加载成功标记一次性更新，避免状态互相覆盖。
function applyProductPayload(payload) {
  const data = Array.isArray(payload) ? { products: payload } : (payload || {});
  if (Array.isArray(data.products)) appState.products = data.products;
  if (data.settings && typeof data.settings === "object")
    appState.productSettings = { ...appState.productSettings, ...data.settings };
  appState.productsLoaded = true;
  appState.productsError = "";
  appState.productsAt = Date.now();
}

export function loadProducts(force = false) {
  // 在途请求直接复用，强制刷新也不会并发发出第二个请求。
  if (appState.productsLoading) return appState.productsLoading;
  if (!force && appState.productsLoaded && Date.now() - appState.productsAt < 5000)
    return Promise.resolve(appState.products);
  const seq = ++productRequestSeq;
  const pending = request("/products")
    .then((data) => {
      // 只允许最新一次请求写入，晚到的旧响应直接丢弃。
      if (seq === productRequestSeq) applyProductPayload(data);
      return appState.products;
    })
    .catch((error) => {
      if (seq === productRequestSeq) appState.productsError = error.message;
      return appState.products;
    })
    .finally(() => {
      if (appState.productsLoading === pending) appState.productsLoading = null;
    });
  appState.productsLoading = pending;
  return pending;
}

// 轮询只在页面可见时发请求，回到前台立即刷新一次。
let productPollTimer = null;
let productPollRefs = 0;
let productVisibilityBound = false;

function productPageVisible() {
  // #ifdef H5
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  // #endif
  try {
    const pages = getCurrentPages();
    const route = pages[pages.length - 1]?.route;
    if (route && route !== "pages/index/index") return false;
  } catch {
    /* 取不到页面栈时按可见处理 */
  }
  return true;
}

function bindProductVisibility() {
  if (productVisibilityBound) return;
  productVisibilityBound = true;
  // #ifdef H5
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") loadProducts(true);
    });
  // #endif
  if (typeof uni !== "undefined" && typeof uni.onAppShow === "function")
    uni.onAppShow(() => loadProducts(true));
}

export function startProductsPolling(interval = 5000) {
  bindProductVisibility();
  productPollRefs += 1;
  if (!productPollTimer)
    productPollTimer = setInterval(() => {
      if (productPageVisible()) loadProducts(true);
    }, interval);
  if (productPageVisible()) loadProducts(true);
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    productPollRefs -= 1;
    if (productPollRefs <= 0) {
      productPollRefs = 0;
      clearInterval(productPollTimer);
      productPollTimer = null;
    }
  };
}
