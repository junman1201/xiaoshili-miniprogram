<script setup>
import MotionDisclosure from "./MotionDisclosure.vue";
import { ref } from 'vue';
import AppIcon from './AppIcon.vue';
const expanded = ref('');
function openConsult() { uni.navigateTo({ url: '/pages/consult/index' }); }
const products = [
  {
    "id": "cavizero",
    "name": "caviZERO",
    "label": "双探头复合护理",
    "intro": "双探头空化、超声波、EMS 与离子导入结合在一台仪器中，特点在于多种护理模式的协同。",
    "tags": [
      "双探头设计",
      "四种功能组合",
      "专用凝胶配合"
    ],
    "features": [
      [
        "双探头协同",
        "资料介绍 W Cavi 双探头同时工作，采用 36 kHz 特殊超声波。"
      ],
      [
        "四种模式组合",
        "W Cavi 为双空化，Sonic 为超声波，EMS 为肌肉电刺激，ION 为离子导入。"
      ],
      [
        "配合专用凝胶",
        "离子导入模式配合专用凝胶使用，具体模式与护理部位由工作人员评估。"
      ]
    ],
    "source": "caviZERO 介绍资料，第 5–10 页",
    "image": "cavizero"
  },
  {
    "id": "jordi",
    "name": "Jordi Shape",
    "label": "多技术组合的身体护理",
    "intro": "射频、机械旋转、真空负压与红蓝双光组成复合护理系统，并配置实时温度反馈。",
    "tags": [
      "40.68 MHz 射频",
      "实时温度反馈",
      "双手具设计"
    ],
    "features": [
      [
        "复合技术设计",
        "手册列出 40.68 MHz 高频射频、机械旋转、红蓝双光与真空负压。"
      ],
      [
        "实时温度反馈",
        "ITS 温度反馈与人体阻抗自适应设计，辅助工作人员调整护理参数。"
      ],
      [
        "双手具操作",
        "双界面、双手具及符合人体工程学的握柄，是手册中列出的操作特点。"
      ]
    ],
    "source": "意大利纤体仪项目手册，第 19–20 页",
    "image": "jordi"
  },
  {
    "id": "pola",
    "name": "POLA 面部护理",
    "label": "从肤况出发，选择面膜与精华",
    "intro": "日文资料强调个性化护理：结合肤况选择护理组合，将面部、颈肩与面膜护理衔接起来。",
    "tags": [
      "按肤况搭配",
      "面膜质地选择",
      "面部与颈肩衔接"
    ],
    "features": [
      [
        "个性化搭配",
        "日文「パーソナルプログラム」意为个性化护理。资料介绍按分析结果，从 8 种打底乳霜与 4 种面膜中搭配。"
      ],
      [
        "温感与海藻面膜",
        "「温感石こうマスク」译为温感石膏面膜；「アルゲマスク」译为海藻面膜，体现不同的质地与护理感受。"
      ],
      [
        "弹润、光泽与润泽感",
        "「ハリ感」「ツヤ感」「しっとり感」分别指弹润感、光泽感和润泽感，描述肤感，具体体验因肤况而异。"
      ]
    ],
    "source": "POLA 日文护理咨询手册（2021.11），第 5、7–9 页；中文节译",
    "image": "pola"
  },
  {
    "id": "spa",
    "name": "植物香气与温热触感",
    "label": "SPA 护理灵感",
    "intro": "从香气、温热与手法认识身体护理。了解不同体验的特点，也更容易表达自己偏好的力度与节奏。",
    "tags": [
      "芳香体验",
      "温热触感",
      "节奏与力度"
    ],
    "features": [
      [
        "香气与护理氛围",
        "资料介绍绿茶护理及精油搭配，香气、触感与环境共同构成体验。"
      ],
      [
        "热石护理的特点",
        "Hot Stone Massage 译为热石按摩，以加热后的天然石材配合按摩手法，突出温热与放松感。"
      ],
      [
        "按偏好沟通",
        "Bespoke Spa Experience 译为定制 SPA 体验，围绕关注部位、力度偏好与精油选择沟通。"
      ]
    ],
    "source": "安纳塔拉 SPA 宣传册，第 4–5 页；护理方式参考，不代表品牌合作或本店完整服务清单",
    "image": "spa"
  }
];
</script>

<template>
  <view class="product-stories">
    <view class="stories-heading"><text class="stories-kicker">产品与护理 · 精选档案</text><text class="stories-title">好护理，从了解开始</text><text class="stories-subtitle">看懂产品特点，找到适合自己的护理方向</text></view>
    <view class="stories-list">
      <view v-for="(product,index) in products" :key="product.id" class="product-story">
        <view class="product-visual" :class="{ equipment: index < 2 }"><image :src="'/static/images/editorial/v1/product-'+product.image+'.jpg'" mode="aspectFill" /><text class="product-number">0{{ index + 1 }}</text></view>
        <view class="product-copy"><text class="product-label">{{ product.label }}</text><text class="product-name">{{ product.name }}</text><text class="product-intro">{{ product.intro }}</text>
          <view class="product-tags"><text v-for="tag in product.tags" :key="tag">{{ tag }}</text></view>
          <button class="product-toggle" :aria-expanded="expanded === product.id" @click="expanded = expanded === product.id ? '' : product.id"><text>{{ expanded === product.id ? '收起产品特点' : '了解产品特点' }}</text><AppIcon :name="expanded === product.id ? 'Minus' : 'Plus'" :size="18" /></button>
          <MotionDisclosure :open="expanded === product.id"><view class="product-details"><view v-for="feature in product.features" :key="feature[0]" class="product-feature"><text>{{ feature[0] }}</text><text>{{ feature[1] }}</text></view><text class="product-source">资料来源：{{ product.source }}</text></view></MotionDisclosure>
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
.product-feature text:first-child { font-size:14px; font-family:var(--font-display); }
.product-feature text:last-child { font-size:12px; color:var(--muted); line-height:1.9; }
.product-source { display:block; font-size:11px; color:var(--muted); line-height:1.9; border-top:1px solid var(--line); padding-top:14px; }
.stories-footer { margin-top:28px; text-align:center; }
.stories-footer > text { font-size:11px; line-height:1.9; color:var(--muted); }
.stories-footer button { display:flex; justify-content:center; align-items:center; gap:24px; min-height:50px; margin:22px auto 0; padding:0 20px; max-width:300px; border:1px solid var(--brand); color:var(--brand-dark); font-size:13px; }
@media(min-width:760px) { .product-stories { padding:48px; } .stories-heading { margin-bottom:40px; } .product-story { display:grid; grid-template-columns:1fr 1fr; gap:44px; align-items:center; padding-bottom:36px; } .product-story:nth-child(even) .product-visual { order:2; } .product-visual image,.product-visual.equipment image { height:320px; } .product-copy { padding:18px 0; } .product-name { font-size:34px; } }

</style>
