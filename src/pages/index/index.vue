<script setup>
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppIcon from "../../components/AppIcon.vue";
import LoadState from "../../components/LoadState.vue";
import ProductStories from "../../components/ProductStories.vue";
import { appState, loadBootstrap, currentStore, refreshCatalog } from "../../store.js";
import { ensureUser, track, recordConsent, toast, PRIVACY_VERSION } from "../../api.js";
import { CARE_COLLECTIONS } from "../../data/service-collections.js";

let statusStyle={};
// #ifdef MP-WEIXIN
const info=uni.getSystemInfoSync();const capsule=uni.getMenuButtonBoundingClientRect();
statusStyle={height:Math.max(capsule.bottom+8,(info.statusBarHeight || 0)+40)+'px'};
// #endif
const privacyVisible = ref(false);
const store = computed(currentStore);
const categories = CARE_COLLECTIONS.map(item => ({ ...item, category: item.name }));

onLoad(async () => {
  privacyVisible.value = Boolean(uni.getStorageSync("showPrivacy"));
  await refreshCatalog();
  track("home_view", { storeId: appState.currentStoreId });
});
async function privacy(agreed) {
  if(agreed) {try {await recordConsent();}catch(error){toast(error.message);return;}}
  uni.setStorageSync("privacyVersion", PRIVACY_VERSION);
  uni.setStorageSync("privacyAgreed", agreed);
  uni.removeStorageSync("showPrivacy");
  privacyVisible.value = false;
}
function go(url) {
  uni.navigateTo({ url });
}
function category(value) {
  uni.setStorageSync("serviceCategory", value);
  uni.switchTab({ url: "/pages/services/index" });
}
</script>

<template>
  <view class="page botanical-page" ref="motionRoot" :class="motionClass">
    <view class="home-header">
      <view class="status-space" :style="statusStyle"></view>
      <view class="home-header-inner">
        <view class="wordmark" @click="refreshCatalog(true)"><image src="/static/images/logo-mark-ink.png" mode="aspectFit" /><view class="wordmark-copy"><text>小室里</text><text>BEAUTÉ HOUSE</text></view></view>
        <button
          class="store-switch"
          hover-class="store-switch-pressed"
          :aria-label="store.name ? `选择门店，当前门店：${store.name}` : '选择门店'"
          @click="go('/pages/stores/index')"
        >
          <view class="store-switch-pin"><AppIcon name="MapPin" :size="18" /></view>
          <view class="store-switch-copy">
            <text class="store-switch-label">选择门店</text>
            <text class="store-switch-name">{{ store.name || '查看附近门店' }}</text>
          </view>
          <AppIcon name="ChevronRight" :size="14" />
        </button>
      </view>
    </view>

    <view class="botanical-hero">
      <image src="/static/images/store-lounge.jpg" mode="aspectFill" />
      <view class="botanical-overlay"></view>
      <text class="hero-edition">THE ART OF SLOW LIVING</text>
      <view class="botanical-title"
        ><text>A Room of Your Own</text><text>在小室里，慢下来</text
        ><view></view><text>WARM WOOD · SOFT LIGHT · QUIET CARE</text></view
      >
    </view>

    <view class="brand-intro"><text class="brand-intro-kicker">A LITTLE SPACE, JUST FOR YOU</text>
      <text
        >木色、柔光与细致护理，共同构成小室里。让每一次到来，都成为忙碌生活中的安静留白</text
      >
      <text
        >Thoughtful care in a warm and quiet space, created for your body and
        state of mind.</text
      >
    </view>

    <view class="series-list"><view class="series-heading"><text>CARE RITUALS</text><text>从一份温柔的照顾开始</text></view>
      <button
        v-for="(item, index) in categories"
        :key="item.name"
        class="series-row"
        hover-class="series-hover"
        @click="category(item.category)"
      >
        <image class="series-photo" :src="item.image" :alt="item.name" mode="aspectFill" />
        <view class="series-symbol"
          ><text>0{{ index + 1 }}</text
          ><view></view
        ></view>
        <view class="series-copy"
          ><text>{{ item.name }}</text
          ><text>{{ item.english }}</text
          ><text>{{ item.note }}</text></view
        >
        <AppIcon name="ChevronRight" :size="18" />
      </button>
    </view>

    <ProductStories />

    <LoadState v-if="appState.loadError || !appState.loaded" />
    <button v-else-if="store.id"
      class="store-editorial"
      @click="go(`/pages/store-detail/index?id=${store.id}`)"
    >
      <view
        ><text>YOUR NEIGHBOURHOOD STUDIO</text><text>{{ store.name }}</text
        ><text>{{ store.address }}</text
        ><text>{{ store.hours || "营业时间请咨询门店" }}</text></view
      ><AppIcon name="ArrowRight" :size="20" />
    </button>
    <view class="brand-colophon"
      ><image src="/static/images/logo-warm.png" mode="aspectFit" /><text
        >空间有度 · 护理有温 · 安静时刻</text
      ></view
    >

    <view v-if="privacyVisible" class="modal-mask">
      <view class="privacy-dialog">
        <view class="privacy-icon"
          ><AppIcon name="ShieldCheck" :size="27"
        /></view>
        <text class="privacy-title">你的隐私，我们认真对待</text>
        <text class="privacy-copy"
          >请阅读并同意《用户协议》和《隐私政策》。我们仅在咨询、入会与到店服务时收集必要信息。</text
        >
        <button class="legal-link" @click="go('/pages/legal/index')">
          查看协议与隐私政策<AppIcon name="ChevronRight" :size="14" />
        </button>
        <button class="primary-button full-button" @click="privacy(true)">
          同意并继续
        </button>
        <button class="privacy-refuse" @click="privacy(false)">
          暂不同意，仅浏览公开内容
        </button>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">

.botanical-page { background:var(--paper); color:var(--ink); padding-bottom:32px; }
.home-header { background:var(--paper); }
.status-space { height:var(--status-bar-height,0px); }
.home-header-inner { max-width:1100px; height:84px; padding:0 22px; margin:auto; display:flex; align-items:center; justify-content:space-between; gap:16px; }
.wordmark { display:flex; align-items:center; gap:11px; margin-right:auto; flex-shrink:0; cursor:pointer; }
.wordmark image { width:32px; height:40px; }
.wordmark-copy { display:flex; flex-direction:column; gap:3px; }
.wordmark-copy text:first-child { font-family:var(--font-display); font-size:24px; letter-spacing:5px; line-height:1.2; }
.wordmark-copy text:last-child { color:var(--muted); font-size:8px; letter-spacing:2px; }
.store-switch { display:flex; align-items:center; gap:9px; min-width:0; max-width:190px; min-height:52px; margin:0; padding:9px 12px; border:1px solid var(--line); border-radius:14px; background:var(--color-bg-warm); color:var(--brand-dark); text-align:left; line-height:1.4; transition:background .18s ease,border-color .18s ease; }
.store-switch::after { border:0; }
.store-switch-pin { display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.store-switch-copy { min-width:0; display:flex; flex-direction:column; gap:3px; }
.store-switch-label { font-size:12px; font-weight:600; letter-spacing:1px; white-space:nowrap; }
.store-switch-name { display:block; max-width:112px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:10px; color:var(--muted); }
.store-switch-pressed { background:var(--line); }
.store-switch:focus-visible { outline:2px solid var(--brand); outline-offset:3px; }
@media (hover:hover) { .store-switch:hover { border-color:var(--brand); } }
@media (max-width:374px) { .home-header-inner { padding:0 16px; gap:10px; } .wordmark { gap:8px; } .store-switch { gap:6px; padding:9px; } .store-switch-name { max-width:82px; } }
@media (prefers-reduced-motion:reduce) { .store-switch { transition:none; } }
.botanical-hero { position:relative; height:440px; margin:0 12px; max-width:1076px; overflow:hidden; background:var(--color-bg-warm); }
.botanical-hero > image { width:100%; height:100%; display:block; }
.botanical-overlay { position:absolute; inset:0; background:linear-gradient(180deg,rgba(35,27,17,.15),transparent 38%,rgba(35,27,17,.65)); }
.hero-edition { position:absolute; top:24px; left:24px; color:var(--cream); font-size:9px; letter-spacing:2.3px; opacity:.9; }
.botanical-title { position:absolute; bottom:32px; left:24px; right:20px; color:var(--cream); display:flex; flex-direction:column; align-items:flex-start; }
.botanical-title text:first-child { font:italic 26px/1.4 Georgia,serif; order:1; margin-top:7px; }
.botanical-title text:nth-child(2) { font-family:var(--font-display); font-size:30px; letter-spacing:3px; line-height:1.5; order:0; }
.botanical-title > view { order:2; width:36px; height:1px; background:rgba(255,253,248,.55); margin:21px 0 13px; }
.botanical-title text:last-child { order:3; font-size:8px; letter-spacing:1.4px; line-height:1.8; }
.brand-intro { max-width:580px; margin:auto; padding:38px 30px 44px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:16px; }
.brand-intro .brand-intro-kicker { font-size:8px; letter-spacing:2px; color:var(--brand); }
.brand-intro text:nth-child(2) { font-size:13px; line-height:2.1; color:var(--muted); }
.brand-intro text:last-child { font:italic 12px/1.9 Georgia,serif; color:var(--faint); max-width:280px; }
.series-list { max-width:1000px; margin:auto; padding:0 24px; }
.series-heading { padding-bottom:24px; display:flex; flex-direction:column; gap:8px; }
.series-heading text:first-child { font-size:9px; letter-spacing:2.3px; color:var(--brand); }
.series-heading text:last-child { font-family:var(--font-display); font-size:23px; letter-spacing:1px; }
.series-row { display:flex; align-items:center; width:100%; min-height:118px; padding:16px 0; gap:16px; border-top:1px solid var(--line); text-align:left; color:var(--brand); }
.series-row:last-child { border-bottom:1px solid var(--line); }
.series-photo { width:72px; height:84px; flex-shrink:0; display:block; }
.series-symbol { display:none; }
.series-copy { flex:1; min-width:0; display:flex; flex-direction:column; gap:6px; }
.series-copy text:first-child { color:var(--ink); font-family:var(--font-display); font-size:21px; letter-spacing:2px; }
.series-copy text:nth-child(2) { color:var(--brand); font:9px/1.4 Georgia,serif; letter-spacing:1.2px; }
.series-copy text:last-child { color:var(--muted); font-size:11px; line-height:1.7; }
.store-editorial { display:flex; align-items:center; gap:28px; width:calc(100% - 48px); max-width:1000px; padding:32px 0; margin:24px auto 0; text-align:left; border-top:1px solid var(--line); border-bottom:1px solid var(--line); color:var(--brand); }
.store-editorial > view { flex:1; display:flex; flex-direction:column; gap:9px; }
.store-editorial text:first-child { font-size:8px; letter-spacing:1.5px; }
.store-editorial text:nth-child(2) { font-family:var(--font-display); color:var(--ink); font-size:22px; margin:4px 0; }
.store-editorial text:nth-child(3),.store-editorial text:last-child { font-size:12px; color:var(--muted); line-height:1.8; }
.brand-colophon { display:flex; flex-direction:column; align-items:center; gap:16px; padding:40px 24px 18px; }
.brand-colophon image { width:80px; height:66px; opacity:.8; }
.brand-colophon text { font-size:10px; letter-spacing:2px; color:var(--muted); }
.modal-mask { position:fixed; z-index:100; inset:0; background:rgba(34,34,30,.55); display:flex; align-items:center; justify-content:center; padding:24px; }
.privacy-dialog { width:100%; max-width:380px; padding:28px 24px 18px; background:var(--cream); display:flex; flex-direction:column; align-items:center; border-radius:4px; }
.privacy-icon { width:54px; height:54px; border-radius:50%; border:1px solid var(--line); color:var(--brand); display:flex; align-items:center; justify-content:center; }
.privacy-title { font-family:var(--font-display); font-size:21px; margin-top:20px; }
.privacy-copy { font-size:13px; line-height:1.9; color:var(--muted); margin:16px 0; }
.legal-link { min-height:44px; display:flex; align-items:center; color:var(--brand); font-size:12px; margin-bottom:16px; }
.privacy-refuse { min-height:44px; font-size:12px; color:var(--muted); margin-top:8px; }
@media(min-width:760px) { .botanical-hero { margin:0 auto; height:560px; } .home-header-inner { height:94px; } .botanical-title { left:48px; bottom:44px; } .hero-edition { left:48px; top:32px; } .botanical-title text:nth-child(2) { font-size:42px; } .botanical-title text:first-child { font-size:32px; } .series-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 26px; } .series-heading { grid-column:1/-1; } .series-row { gap:12px; border-bottom:1px solid var(--line); } .series-photo { width:64px; height:90px; } .series-copy text:first-child { font-size:20px; } .series-copy text:last-child { font-size:11px; } }
@media(max-width:374px) { .botanical-hero { height:414px; } .botanical-title text:nth-child(2) { font-size:27px; letter-spacing:2px; } .series-photo { width:60px; } .series-copy text:last-child { font-size:11px; } }

</style>
