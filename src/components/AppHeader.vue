<script setup>
import AppIcon from "./AppIcon.vue";
let capsuleStyle={};
// #ifdef MP-WEIXIN
const info=uni.getSystemInfoSync();
const capsule=uni.getMenuButtonBoundingClientRect();
capsuleStyle={paddingRight:Math.max(24,info.windowWidth-capsule.left+12)+'px',minHeight:Math.max(56,capsule.bottom-info.statusBarHeight+12)+'px'};
// #endif
const props = defineProps({
  title: String,
  subtitle: String,
  back: { type: Boolean, default: false },
  transparent: { type: Boolean, default: false },
});
function goBack() {
  if (getCurrentPages().length > 1) uni.navigateBack();
  else uni.switchTab({ url: "/pages/index/index" });
}
</script>

<template>
  <view class="header-wrap" :class="{ transparent }">
    <view class="status-space"></view>
    <view class="header-inner" :style="capsuleStyle">
      <button
        v-if="back"
        class="icon-button"
        hover-class="icon-hover"
        @click="goBack"
        aria-label="返回"
      >
        <AppIcon name="ArrowLeft" :size="22" />
      </button>
      <view v-else class="brand-mark"
        ><image src="/static/images/logo-mark-ink.png" mode="aspectFit"
      /></view>
      <view class="header-title">
        <text class="title">{{ title }}</text>
        <text v-if="subtitle" class="subtitle">{{ subtitle }}</text>
      </view>
      <view class="header-slot"><slot></slot></view>
    </view>
  </view>
</template>

<style scoped lang="scss">

.header-wrap { position:relative; z-index:20; background:var(--paper); border-bottom:1px solid var(--line); }
.status-space { height:var(--status-bar-height,0px); }
.header-inner { min-height:78px; display:flex; align-items:center; gap:12px; padding:14px 24px; max-width:1100px; margin:auto; }
.brand-mark { width:28px; height:34px; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.brand-mark image { width:100%; height:100%; }
.header-title { display:flex; flex-direction:column; gap:5px; min-width:0; flex:1; }
.title { font-family:var(--font-display); font-size:21px; font-weight:400; letter-spacing:2px; line-height:1.4; }
.subtitle { font-size:8px; letter-spacing:1.7px; color:var(--muted); text-transform:uppercase; }
.header-slot { display:flex; align-items:center; }
.header-wrap.transparent { position:absolute; inset:0 0 auto; background:linear-gradient(180deg,rgba(34,34,30,.55),transparent); border:0; color:var(--cream); }
.transparent .brand-mark { filter:brightness(0) invert(1); }
.transparent .subtitle { color:var(--cream); }
.transparent .icon-button { border-color:rgba(255,253,248,.4); }
.transparent .title { font-size:18px; letter-spacing:1px; }

</style>
