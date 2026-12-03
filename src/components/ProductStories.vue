<script setup>
import MotionDisclosure from "./MotionDisclosure.vue";
import { computed, onMounted, onUnmounted, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import { appState, startProductsPolling, productImage } from '../store.js';
import { products as fallbackProducts, productStorySettings } from '../data/product-stories.js';

const expanded = ref('');

// 尚未成功加载过（首屏 / 接口异常）才用本地兜底；一旦接口成功返回，哪怕是空数组也以接口为准。
const products = computed(() =>
  appState.productsLoaded ? appState.products : fallbackProducts,
);

// 栏目文案：后台设置优先，空值回落到默认文案。
const settings = computed(() => {
  const merged = { ...productStorySettings };
  const remote = appState.productSettings || {};
  for (const key of Object.keys(merged))
    if (typeof remote[key] === 'string' && remote[key].trim()) merged[key] = remote[key];
  return merged;
});

let stopPolling = null;
onMounted(() => {
  // 页面可见时每 5 秒同步一次，隐藏/切后台自动停止，回到前台立即刷新
  stopPolling = startProductsPolling(5000);
});
onUnmounted(() => {
  if (stopPolling) stopPolling();
  stopPolling = null;
});
function openConsult() { uni.navigateTo({ url: '/pages/consult/index' }); }
</script>

<template>
  <view v-if="products.length" class="product-stories">
    <view class="stories-heading"><text class="stories-kicker">{{ settings.kicker }}</text><text class="stories-title">{{ settings.title }}</text><text class="stories-subtitle">{{ settings.subtitle }}</text></view>
    <view class="stories-list">
      <view v-for="(product,index) in products" :key="product.id" class="product-story">
        <view class="product-visual" :class="{ equipment: index < 2 }"><image v-if="product.image" :src="productImage(product.image)" mode="aspectFill" /><text class="product-number">0{{ index + 1 }}</text></view>
        <view class="product-copy"><text class="product-label">{{ product.subtitle }}</text><text class="product-name">{{ product.name }}</text><text class="product-intro">{{ product.intro }}</text>
          <view class="product-tags"><text v-for="(tag, ti) in product.tags || []" :key="ti">{{ tag }}</text></view>
          <button v-if="(product.blocks || []).length" class="product-toggle" :aria-expanded="expanded === product.id" @click="expanded = expanded === product.id ? '' : product.id"><text>{{ expanded === product.id ? '收起产品特点' : '了解产品特点' }}</text><AppIcon :name="expanded === product.id ? 'Minus' : 'Plus'" :size="18" /></button>
          <MotionDisclosure :open="expanded === product.id"><view class="product-details"><view v-for="(block, bi) in product.blocks || []" :key="bi" class="product-feature"><image v-if="block.image" class="product-feature-image" :src="productImage(block.image)" mode="widthFix" /><text v-if="block.title" class="product-feature-title">{{ block.title }}</text><text v-if="block.text" class="product-feature-text">{{ block.text }}</text></view><text v-if="product.source" class="product-source">资料来源：{{ product.source }}</text></view></MotionDisclosure>
        </view>
      </view>
    </view>
    <view class="stories-footer"><text v-if="settings.footer">{{ settings.footer }}</text><button @click="openConsult">{{ settings.cta }} <AppIcon name="ArrowRight" :size="16" /></button></view>
  </view>
</template>
<style scoped lang="scss">

.product-stories { margin:48px auto 0; padding:44px 24px 36px; max-width:1100px; background:var(--cream); color:var(--ink); }
.stories-heading { display:flex; flex-direction:column; gap:12px; margin-bottom:30px; }
.stories-kicker { font-size:10px; letter-spacing:2px; color:var(--brand); }
.stories-title { font-family:var(--font-display); font-size:28px; letter-spacing:1.5px; line-height:1.5; }
.stories-subtitle { font-size:12px; color:var(--muted); line-height:1.8; }
.stories-list { display:flex; flex-direction:column; gap:36px; }
.product-story { border-bottom:1px solid var(--line); }
.product-visual { position:relative; overflow:hidden; background:var(--color-bg-warm); }
.product-visual image { display:block; width:100%; height:240px; }
.product-visual.equipment { padding:0; }
.product-visual.equipment image { height:280px; }
.product-number { position:absolute; left:14px; top:12px; font:italic 22px/1.3 Georgia,serif; color:var(--brand); }
.product-copy { padding:24px 0 4px; }
.product-label,.product-name,.product-intro { display:block; }
.product-label { font-size:11px; color:var(--brand); letter-spacing:1px; margin-bottom:10px; }
.product-name { font-family:var(--font-display); font-size:29px; line-height:1.4; margin-bottom:12px; }
.product-intro { font-size:13px; line-height:1.95; color:var(--muted); }
.product-tags { display:flex; flex-wrap:wrap; gap:8px 10px; margin-top:20px; }
.product-tags text { font-size:11px; padding:4px 0; color:var(--muted); border-bottom:1px solid var(--line); }
.product-toggle { display:flex; justify-content:space-between; align-items:center; width:100%; min-height:58px; margin-top:12px; font-size:12px; text-align:left; color:var(--brand-dark); }
.product-details { padding:12px 0 24px; }
.product-feature { display:flex; flex-direction:column; gap:6px; margin-bottom:20px; }
.product-feature-image { display:block; width:100%; margin-bottom:4px; border-radius:2px; }
.product-feature-title { font-size:14px; font-family:var(--font-display); }
.product-feature-text { font-size:12px; color:var(--muted); line-height:1.9; }
.product-source { display:block; font-size:11px; color:var(--muted); line-height:1.9; border-top:1px solid var(--line); padding-top:14px; }
.stories-footer { margin-top:28px; text-align:center; }
.stories-footer > text { font-size:11px; line-height:1.9; color:var(--muted); }
.stories-footer button { display:flex; justify-content:center; align-items:center; gap:24px; min-height:50px; margin:22px auto 0; padding:0 20px; max-width:300px; border:1px solid var(--brand); color:var(--brand-dark); font-size:13px; }
@media(min-width:760px) { .product-stories { padding:48px; } .stories-heading { margin-bottom:40px; } .product-story { display:grid; grid-template-columns:1fr 1fr; gap:44px; align-items:center; padding-bottom:36px; } .product-story:nth-child(even) .product-visual { order:2; } .product-visual image,.product-visual.equipment image { height:320px; } .product-copy { padding:18px 0; } .product-name { font-size:34px; } }

</style>
