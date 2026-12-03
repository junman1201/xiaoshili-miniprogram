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
  productsAt: 0,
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
      if (Array.isArray(data.products)) {
        appState.products = data.products;
        appState.productsAt = Date.now();
      }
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

// 产品封面既支持后台上传的 /uploads、/static 路径，也兼容原有的 editorial 图片键（如 cavizero）。
export function productImage(image) {
  if (!image) return "";
  if (/^[a-z0-9][a-z0-9-]{0,40}$/i.test(image))
    return `/static/images/editorial/v1/product-${image}.jpg`;
  return assetUrl(image);
}

export function loadProducts(force = false) {
  if (!force && Date.now() - appState.productsAt < 5000)
    return Promise.resolve(appState.products);
  if (appState.productsLoading && !force) return appState.productsLoading;
  appState.productsLoading = request("/products")
    .then((data) => {
      appState.products = Array.isArray(data) ? data : [];
      appState.productsAt = Date.now();
      return appState.products;
    })
    .catch(() => appState.products)
    .finally(() => {
      appState.productsLoading = null;
    });
  return appState.productsLoading;
}
