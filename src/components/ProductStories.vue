<script setup>
import MotionDisclosure from "./MotionDisclosure.vue";
import { computed, onMounted, onUnmounted, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import { appState, loadProducts, productImage } from '../store.js';
import { products as fallbackProducts } from '../data/product-stories.js';
const expanded = ref('');
// 优先使用后台维护的数据；接口无数据或请求失败时回落到本地兜底内容。
const products = computed(() =>
  appState.products.length ? appState.products : fallbackProducts,
);
let timer = null;
onMounted(() => {
  loadProducts(true);
  // 运营后台保存后，顾客端约 5 秒内同步
  timer = setInterval(() => loadProducts(true), 5000);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
  timer = null;
});
function openConsult() { uni.navigateTo({ url: '/pages/consult/index' }); }
</script>

<template>
  <view class="product-stories">
    <view class="stories-heading"><text class="stories-kicker">产品与护理 · 精选档案</text><text class="stories-title">好护理，从了解开始</text><text class="stories-subtitle">看懂产品特点，找到适合自己的护理方向</text></view>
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
    <view class="stories-footer"><text>产品特点供了解参考，具体护理组合与适用情况请咨询门店。</text><button @click="openConsult">聊聊你的护理需求 <AppIcon name="ArrowRight" :size="16" /></button></view>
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
.product-visual { position:relative; overflow:hidden; background:var(--ds-bg-warm); }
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
