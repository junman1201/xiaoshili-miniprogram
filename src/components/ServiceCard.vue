<script setup>
import CareImage from "./CareImage.vue";
import AppIcon from "./AppIcon.vue";
import { serviceDuration, servicePrice } from "../store.js";
const props = defineProps({ service: Object });
function open() {
  uni.navigateTo({ url: `/pages/service-detail/index?id=${props.service.id}` });
}
</script>
<template>
  <view class="service-card interactive" hover-class="card-hover" @click="open">
    <CareImage
      class="service-image"
      :src="service.image"
      mode="aspectFill"
      lazy-load
    />
    <view class="service-content">
      <view class="service-topline"
        ><text class="service-category">{{ service.category }}</text
        ><text class="service-duration">{{ serviceDuration(service) }}</text></view
      >
      <text class="service-name">{{ service.name }}</text>
      <text class="service-subtitle">{{ service.subtitle }}</text>
      <view class="service-footer">
        <text class="price"
          >{{ servicePrice(service) }}<text class="price-unit"> 会员价 / 次</text></text
        >
        <view class="round-arrow"
          ><AppIcon name="ArrowRight" :size="17"
        /></view>
      </view>
    </view>
  </view>
</template>
<style scoped lang="scss">

.service-card { overflow:hidden; background:var(--cream); border:1px solid var(--line); border-radius:2px; }
.service-image { display:block; width:100%; height:218px; background:var(--color-bg-warm); }
.service-content { padding:22px; display:flex; flex-direction:column; }
.service-topline { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:11px; color:var(--muted); }
.service-category { color:var(--brand); letter-spacing:1.5px; }
.service-name { font-family:var(--font-display); font-size:24px; color:var(--ink); margin-top:14px; line-height:1.55; letter-spacing:1px; }
.service-subtitle { font-size:12px; color:var(--muted); margin-top:10px; line-height:1.9; }
.service-footer { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:22px; padding-top:16px; border-top:1px solid var(--line); }
.price { color:var(--ink); font:22px/1.5 Georgia,serif; }
.price-unit { color:var(--muted); font:10px/1.8 var(--font-body); white-space:nowrap; }
.round-arrow { flex-shrink:0; width:36px; height:36px; border:1px solid var(--line); border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--brand); }
@media(min-width:760px) { .service-image { height:260px; } }

</style>
