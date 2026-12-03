<script setup>
import LoadState from "../../components/LoadState.vue";
import { refreshCatalog } from "../../store.js";
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import ServiceCard from "../../components/ServiceCard.vue";
import EmptyState from "../../components/EmptyState.vue";
import { appState, loadBootstrap } from "../../store.js";
import { CARE_COLLECTIONS, matchesServiceCategory } from "../../data/service-collections.js";

const category = ref("全部");
const search = ref("");
const categories = computed(() => [
  "全部",
  ...CARE_COLLECTIONS.map(item => item.name),
  ...appState.categories.filter(item => item !== "全部" && !CARE_COLLECTIONS.some(group => group.name === item)),
]);
const filtered = computed(() =>
  appState.services.filter(
    (item) =>
      matchesServiceCategory(item, category.value) &&
      (!search.value || `${item.name}${item.subtitle}`.includes(search.value)),
  ),
);
onLoad(() => refreshCatalog());
onShow(() => {
  refreshCatalog();
  const saved = uni.getStorageSync("serviceCategory");
  if (saved) {
    category.value = saved;
    search.value = "";
    uni.removeStorageSync("serviceCategory");
  }
});
</script>
<template>
  <view class="page catalog-page" ref="motionRoot" :class="motionClass">
    <AppHeader title="护理分类" subtitle="CARE COLLECTION" />
    <LoadState v-if="appState.loadError || !appState.loaded" />
    <view v-else class="content catalog-content">
      <view class="catalog-intro"
        ><text class="section-kicker">FIND YOUR RHYTHM</text
        ><text class="catalog-title">照顾身体，也照顾感受</text
        ><text class="catalog-description"
          >每项护理都从状态沟通开始，不追求统一答案。</text
        ></view
      >
      <view class="search-box"
        ><AppIcon name="Search" :size="18" /><input
          v-model="search"
          placeholder="搜索项目名称"
          placeholder-class="placeholder"
      /></view>
      <scroll-view
        scroll-x
        class="category-scroll"
        :show-scrollbar="false"
        enhanced
        :scroll-into-view="'service-category-' + categories.indexOf(category)"
      >
        <view class="category-row">
          <button
            v-for="(item, index) in categories"
            :key="item"
            :id="'service-category-' + index"
            class="category-chip"
            :class="{ active: category === item }"
            @click="category = item"
          >
            {{ item }}
          </button>
        </view>
      </scroll-view>
      <view class="result-meta"
        ><text>{{ filtered.length }} 项护理</text
        ><text>疗程单会员价</text></view
      >
      <view v-if="filtered.length" class="mobile-grid service-grid"
        ><ServiceCard v-for="item in filtered" :key="item.id" :service="item"
      /></view>
      <EmptyState
        v-else
        icon="Search"
        title="没有找到相关项目"
        description="试试其他关键词，或切换护理分类。"
      />
    </view>
  </view>
</template>
<style scoped lang="scss">

.catalog-content { padding:28px 24px; }
.catalog-intro { display:flex; flex-direction:column; padding:0 0 28px; }
.catalog-title { font-family:var(--font-display); font-size:27px; line-height:1.6; letter-spacing:1px; color:var(--ink); }
.catalog-description { color:var(--muted); font-size:12px; margin-top:12px; line-height:1.9; }
.search-box { height:50px; display:flex; align-items:center; gap:12px; border-bottom:1px solid var(--line); background:var(--cream); padding:0 16px; color:var(--brand); }
.search-box input { flex:1; min-width:0; height:100%; font-size:13px; }
.placeholder { color:var(--muted); }
.category-scroll { margin-top:20px; width:100%; white-space:nowrap; border-bottom:1px solid var(--line); }
.category-row { display:inline-flex; gap:24px; }
.category-chip { height:48px; min-width:40px; font-size:12px; display:flex; align-items:center; justify-content:center; color:var(--muted); border-bottom:2px solid transparent; }
.category-chip.active { color:var(--brand-dark); border-bottom-color:var(--brand); font-weight:600; }
.result-meta { display:flex; justify-content:space-between; font-size:11px; color:var(--muted); margin:24px 0 18px; }
.service-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:24px; }
@media(min-width:760px) { .catalog-content { padding:40px 32px; } .catalog-title { font-size:34px; } .service-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:28px; } .search-box { max-width:520px; } }

</style>
