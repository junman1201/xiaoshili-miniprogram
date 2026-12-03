<script setup>
import LoadState from "../../components/LoadState.vue";
import { refreshCatalog } from "../../store.js";
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import { appState, loadBootstrap, selectStore, openStoreNavigation } from "../../store.js";
import { track } from "../../api.js";
onLoad(() => refreshCatalog());
function choose(store) {
  selectStore(store.id);
  track("store_select", { storeId: store.id });
  uni.showToast({ title: "已切换门店", icon: "success" });
  setTimeout(() => getCurrentPages().length>1 ? uni.navigateBack() : uni.switchTab({url:'/pages/index/index'}), 400);
}
function detail(id) {
  uni.navigateTo({ url: `/pages/store-detail/index?id=${id}` });
}
</script>
<template>
  <view class="page" ref="motionRoot" :class="motionClass">
    <AppHeader title="选择门店" subtitle="OUR STUDIOS" back />
    <LoadState v-if="appState.loadError || !appState.loaded" />
    <view v-else class="content">
      <text class="store-intro"
        >选择常去门店，了解护理项目、会员活动与联系信息。</text
      >
      <view class="store-list">
        <view
          v-for="store in appState.stores"
          :key="store.id"
          class="store-option card"
          :class="{ selected: appState.currentStoreId === store.id }"
        >
          <image
            class="store-cover"
            :src="store.image"
            mode="aspectFill"
            @click="detail(store.id)"
          />
          <view class="store-option-body">
            <view class="store-option-heading"
              ><text>{{ store.name }}</text
              ><text
                v-if="appState.currentStoreId === store.id"
                class="selected-mark"
                ><AppIcon name="Check" :size="13" />当前</text
              ></view
            >
            <text v-if="store.ranking" class="store-ranking">{{ store.ranking }}</text>
            <text class="store-address">{{ store.address }}</text>
            <view class="store-detail-line"
              ><text>{{ store.rating ? `大众点评 ${store.rating}` : "公开门店资料" }}</text
              ><text>{{ store.hours || "时间请咨询" }}</text></view
            >
            <view class="store-buttons"
              ><button class="secondary-button" @click="detail(store.id)">
                门店详情</button
              ><button class="secondary-button" @click="openStoreNavigation(store)">
                导航到店</button
              ><button class="primary-button" @click="choose(store)">
                选这家店
              </button></view
            >
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
<style scoped lang="scss">
.store-intro {
  display: block;
  color: var(--muted);
  font-size: 12px;
  margin: 4px 0 20px;
}
.store-list {
  display: grid;
  gap: 18px;
}
.store-option {
  overflow: hidden;
}
.store-option.selected {
  border-color: var(--ds-olive-light);
}
.store-cover {
  width: 100%;
  height: 180px;
}
.store-option-body {
  padding: 18px;
  display: flex;
  flex-direction: column;
}
.store-option-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 17px;
  font-weight: 600;
}
.selected-mark {
  display: flex;
  align-items: center;
  gap: 3px;
  color: var(--ink);
  font-size: 11px;
  font-weight: 400;
}
.store-ranking {
  font-size: 11px;
  color: var(--ds-amber-deep);
  margin-top: 8px;
}
.store-address {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.7;
  margin-top: 12px;
}
.store-detail-line {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--muted);
  margin-top: 12px;
}
.store-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-top: 18px;
}
.store-buttons button {
  min-width: 0;
  padding: 0 6px;
  font-size: 11px;
  white-space: nowrap;
}
@media (min-width: 760px) {
  .store-list {
    grid-template-columns: 1fr 1fr;
  }
}

.store-intro { font-size:13px; line-height:1.95; margin:4px 0 28px; }
.store-list { gap:28px; }
.store-option { overflow:hidden; }
.store-option-body { padding:24px 20px; }
.store-option-heading > text:first-child { font-family:var(--font-display); font-size:24px; font-weight:400; }
.store-address { line-height:1.95; }
.store-buttons { gap:8px; margin-top:24px; }
.store-buttons button { min-height:46px; padding:0 8px; font-size:12px; }

</style>
