<script setup>
import LoadState from "../../components/LoadState.vue";
import { refreshCatalog } from "../../store.js";
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import {
  appState,
  loadBootstrap,
  selectStore,
  openStoreNavigation,
  openStoreDianping,
} from "../../store.js";
const id = ref(0);
const store = computed(
  () => appState.stores.find((item) => item.id === id.value) || {},
);
const gallery = computed(() => [
  ...new Set(
    [
      store.value.image,
      "/static/images/store-hallway.jpg",
      "/static/images/store-archway.jpg",
      "/static/images/store-reception.jpg",
      "/static/images/store-flowers.jpg",
      "/static/images/store-lounge-wide.jpg",
    ].filter(Boolean),
  ),
]);
onLoad(async (options) => {
  id.value = Number(options.id);
  await refreshCatalog();

});
function call() {
  if (!store.value.phone) {
    uni.navigateTo({ url: "/pages/consult/index" });
    return;
  }
  uni.makePhoneCall({ phoneNumber: store.value.phone });
}
function navigate() {
  openStoreNavigation(store.value);
}
function dianping() {
  openStoreDianping(store.value);
}
function preview(image) {
  uni.previewImage({ current: image, urls: gallery.value });
}
</script>
<template>
  <view class="page" ref="motionRoot" :class="motionClass">
    <AppHeader :title="store.district || '门店详情'" back transparent />
    <LoadState v-if="appState.loadError || !appState.loaded || !store.id" :missing="!store.id" message="门店已停业或不存在" />
    <template v-else>
    <swiper
      class="store-hero"
      indicator-dots
      indicator-color="rgba(255,255,255,.45)"
      indicator-active-color="#ffffff"
      circular
      autoplay
      interval="4500"
    >
      <swiper-item v-for="image in gallery" :key="image"
        ><image
          class="store-hero-image"
          :src="image"
          mode="aspectFill"
          @click="preview(image)"
      /></swiper-item>
    </swiper>
    <view class="store-photo-label">REAL SPACE · 品牌空间实景</view>
    <view class="content store-content">
      <text class="section-kicker">BEAUTÉHOUSE STUDIO</text>
      <text class="store-title">{{ store.name }}</text>
      <view class="rating-row">
        <text v-if="store.rating">大众点评 {{ store.rating }}</text>
        <text>{{ store.hours || "营业时间请咨询门店" }}</text>
      </view>
      <view v-if="store.ranking" class="store-rank"
        ><AppIcon name="ShieldCheck" :size="19" /><view
          ><text>{{ store.ranking }}</text
          ><text>更新于 {{ store.ranking_updated_at }}</text></view
        ></view
      >
      <view class="store-rank source-card">
        <AppIcon name="ShieldCheck" :size="19" />
        <view><text>门店公开资料</text><text>{{ store.source_note }}</text></view>
      </view>
      <view class="contact-card card">
        <button class="contact-row" @click="navigate">
          <AppIcon name="MapPin" :size="21" /><view
            ><text>{{ store.address }}</text
            ><text class="muted small">{{ store.traffic || "点击直接打开地图导航" }}</text></view
          ><AppIcon name="ChevronRight" :size="18" />
        </button>
        <view class="contact-row"
          ><AppIcon name="Clock3" :size="21" /><view
            ><text>{{ store.hours ? `营业时间 ${store.hours}` : "营业时间请咨询门店" }}</text
            ><text class="muted small">以门店当日安排为准</text></view
          ></view
        >
        <button class="contact-row" @click="dianping">
          <AppIcon name="ExternalLink" :size="21" /><view
            ><text>大众点评</text
            ><text class="muted small">查看门店公开点评与最新信息</text></view
          ><AppIcon name="ChevronRight" :size="18" />
        </button>
        <button class="contact-row" @click="call">
          <AppIcon name="Phone" :size="21" /><view
            ><text>{{ store.phone || "联系电话待补充" }}</text
            ><text class="muted small">{{ store.phone ? "咨询、会员与到店协助" : "点击提交咨询，由门店与您联系" }}</text></view
          ><AppIcon name="ChevronRight" :size="18" />
        </button>
      </view>
    </view>
    <view class="bottom-actions"
      ><button class="secondary-button" @click="call">
        <AppIcon name="Phone" :size="18" />{{ store.phone ? "电话咨询" : "提交咨询" }}</button
      ><button class="primary-button" @click="navigate">
        导航到店<AppIcon name="MapPin" :size="17" /></button
    ></view>
    </template>
  </view>
</template>
<style scoped lang="scss">
.store-hero {
  width: 100%;
  height: 390px;
}
.store-hero-image {
  width: 100%;
  height: 100%;
}
.store-photo-label {
  position: absolute;
  top: calc(var(--status-bar-height, 24px) + 330px);
  left: 20px;
  color: white;
  font-size: 9px;
  letter-spacing: 2px;
  text-shadow: 0 1px 8px #493b2b;
}
.store-content {
  padding-top: 25px;
}
.store-title {
  display: block;
  font-family: "Songti SC", serif;
  font-size: 27px;
  color: var(--brand-dark);
}
.rating-row {
  display: flex;
  gap: 14px;
  font-size: 11px;
  color: var(--muted);
  margin-top: 12px;
}
.rating-row text:first-child {
  color: var(--accent-strong);
}
.rating-row text:last-child {
  color: var(--brand);
}
.store-rank {
  margin-top: 20px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--color-bg-warm);
  color: var(--color-accent-strong);
  border-radius: 0;
}
.store-rank view {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
}
.store-rank view text:last-child {
  font-size: 9px;
  opacity: 0.65;
}
.source-card {
  align-items: flex-start;
  line-height: 1.6;
}
.contact-card {
  margin-top: 16px;
  padding: 0 16px;
}
.contact-row {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) 18px;
  width: 100%;
  align-items: center;
  gap: 13px;
  padding: 17px 0;
  border-bottom: 1px solid var(--line);
  text-align: left;
  color: var(--brand);
}
.contact-row:last-child {
  border-bottom: 0;
}
.contact-row > view {
  width: auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  line-height: 1.6;
  text-align: left;
}
.contact-row > view text {
  width: 100%;
  overflow-wrap: anywhere;
}
.contact-row > :nth-child(3):last-child {
  justify-self: end;
}

.store-title { font-family:var(--font-display); font-size:30px; letter-spacing:1px; }
.store-content { padding:30px 24px; }
.contact-row { min-height:72px; padding:20px 0; }
.store-rank { padding:18px; }

</style>
