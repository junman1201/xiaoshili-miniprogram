<script setup>
import CareImage from "../../components/CareImage.vue";
import LoadState from "../../components/LoadState.vue";
import { refreshCatalog } from "../../store.js";
import MotionDisclosure from "../../components/MotionDisclosure.vue";
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { computed, ref } from "vue";
import { onLoad, onShareAppMessage } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import {
  appState,
  loadBootstrap,
  serviceDuration,
  servicePrice,
  coursePrice,
} from "../../store.js";
import { track } from "../../api.js";

const id = ref(0);
onShareAppMessage(() => ({title:service.value.name || '小室里护理',path:'/pages/service-detail/index?id='+id.value,imageUrl:service.value.image}));
const openFaq = ref(-1);
const service = computed(
  () => appState.services.find((item) => item.id === id.value) || {},
);
onLoad(async (options) => {
  id.value = Number(options.id);
  await refreshCatalog();
  track("service_view", {
    serviceId: id.value,
    storeId: appState.currentStoreId,
  });
});
function go(type) {
  if (!service.value.id) return;
  uni.navigateTo({ url: `/pages/${type}/index?serviceId=${id.value}` });
}
function member() {
  uni.switchTab({ url: "/pages/member/index" });
}
</script>
<template>
  <view class="page detail-page" ref="motionRoot" :class="motionClass">
    <AppHeader :title="service.name || '项目详情'" back transparent>
      <button
        class="detail-share"
        open-type="share"
        @click="uni.showToast({ title: '可点击右上角分享', icon: 'none' })"
      >
        <AppIcon name="MoreHorizontal" :size="21" />
      </button>
    </AppHeader>
    <LoadState v-if="appState.loadError || !appState.loaded || !service.id" :missing="!service.id" message="项目已下架或不存在" />
    <template v-else>
    <CareImage class="detail-image" :src="service.image" mode="aspectFill" />
    <view class="detail-body">
      <view class="detail-heading">
        <text class="detail-category"
          >{{ service.category }} · {{ serviceDuration(service) }}</text
        >
        <text class="detail-name">{{ service.name }}</text>
        <text class="detail-subtitle">{{ service.subtitle }}</text>
        <view class="highlight-list"
          ><text v-for="tag in service.highlights" :key="tag" class="tag">{{
            tag
          }}</text></view
        >
        <view class="detail-price"
          ><text>{{ servicePrice(service) }}</text
          ><text>疗程单会员价 / 次</text></view
        >
      </view>

      <view v-if="service.course_price" class="detail-section">
        <text class="detail-section-title">疗程价格</text>
        <text class="course-price-value">{{ coursePrice(service) }}</text>
        <text class="detail-paragraph">具体适用方案以门店说明为准。</text>
      </view>
      <view class="detail-section"
        ><text class="detail-section-title">护理介绍</text
        ><text class="detail-paragraph">{{ service.description }}</text></view
      >
      <view class="detail-section"
        ><text class="detail-section-title">技术与体验</text
        ><text class="detail-paragraph">{{ service.technology }}</text></view
      >
      <view class="care-grid">
        <view class="care-card suitable"
          ><AppIcon name="Check" :size="20" /><text class="care-title"
            >适合人群</text
          ><text>{{ service.suitable }}</text></view
        >
        <view class="care-card caution"
          ><AppIcon name="CircleHelp" :size="20" /><text class="care-title"
            >注意事项</text
          ><text>{{ service.contraindications }}</text></view
        >
      </view>
      <view class="detail-section course-section"
        ><text class="detail-section-title">疗程建议</text
        ><text class="detail-paragraph">{{ service.course }}</text></view
      >
      <view v-if="service.faqs?.length" class="detail-section faq-section">
        <text class="detail-section-title">常见问题</text>
        <view
          v-for="(faq, index) in service.faqs"
          :key="faq.q"
          class="faq-item"
        >
          <button
            class="faq-question"
            :aria-expanded="openFaq === index"
            @click="openFaq = openFaq === index ? -1 : index"
          >
            <text>{{ faq.q }}</text><AppIcon
              :name="openFaq === index ? 'Minus' : 'Plus'"
              :size="17"
            />
          </button>
          <MotionDisclosure :open="openFaq === index"><text class="faq-answer">{{ faq.a }}</text></MotionDisclosure>
        </view>
      </view>
      <view class="compliance-note"
        >护理体验存在个体差异，本项目属于日常生活美容与身体护理，不替代医疗诊断。</view
      >
    </view>
    <view class="bottom-actions">
      <button
        class="secondary-button"
        hover-class="button-hover"
        @click="go('consult')"
      >
        <AppIcon name="MessageCircle" :size="18" />咨询
      </button>
      <button
        class="primary-button member-button"
        hover-class="button-hover"
        @click="member"
      >
        会员活动<AppIcon name="Gift" :size="17" />
      </button>
    </view>
    </template>
  </view>
</template>
<style scoped lang="scss">
.detail-page {
  padding-bottom: 0;
}
.detail-share {
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-inverse);
  background: var(--color-scrim-medium);
  border-radius: 50%;
}
.detail-image {
  width: 100%;
  height: 360px;
  display: block;
}
.detail-body {
  max-width: 820px;
  margin: auto;
  padding: 25px 20px 30px;
}
.detail-heading {
  display: flex;
  flex-direction: column;
  padding-bottom: 23px;
  border-bottom: 1px solid var(--line);
}
.detail-category {
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--accent-strong);
}
.detail-name {
  font-family: "Songti SC", serif;
  font-size: 30px;
  margin-top: 8px;
  color: var(--ink);
}
.detail-subtitle {
  font-size: 13px;
  color: var(--muted);
  margin-top: 9px;
}
.highlight-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 16px;
}
.detail-price {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 22px;
}
.detail-price text:first-child {
  font-size: 27px;
  font-weight: 650;
  color: var(--ink);
}
.detail-price text:last-child {
  font-size: 10px;
  color: var(--faint);
}
.course-price-value {
  display: block;
  color: var(--ink);
  font-family: "Songti SC", serif;
  font-size: 25px;
  margin-bottom: 10px;
}
.detail-section {
  padding: 24px 0;
  border-bottom: 1px solid var(--line);
}
.detail-section-title {
  display: block;
  font-family: "Songti SC", serif;
  font-size: 20px;
  margin-bottom: 12px;
  color: var(--ink);
}
.detail-paragraph {
  display: block;
  font-size: 13px;
  color: var(--muted);
  line-height: 2;
}
.care-grid {
  display: grid;
  gap: 10px;
  padding: 22px 0;
  border-bottom: 1px solid var(--line);
}
.care-card {
  padding: 17px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  border-radius: 0;
  font-size: 12px;
  line-height: 1.8;
}
.care-card.suitable {
  background: var(--color-bg-warm);
  color: var(--muted);
}
.care-card.caution {
  background: var(--color-bg-warm);
  color: var(--muted);
}
.care-title {
  font-weight: 600;
  font-size: 14px;
}
.faq-item {
  border-top: 1px solid var(--line);
}
.faq-question {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  text-align: left;
  padding: 16px 0;
  font-size: 13px;
}
.faq-answer {
  display: block;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.8;
  padding: 0 0 16px;
}
.compliance-note {
  color: var(--faint);
  font-size: 10px;
  line-height: 1.7;
  margin-top: 22px;
}
.member-button {
  flex: 1.5;
}
@media (min-width: 600px) {
  .care-grid {
    grid-template-columns: 1fr 1fr;
  }
}

.detail-name { font-family:var(--font-display); font-size:30px; letter-spacing:1px; line-height:1.5; }
.detail-body { padding:32px 24px; max-width:760px; margin:auto; }
.detail-section { padding:26px 0; }
.detail-section-title { font-family:var(--font-display); font-size:21px; font-weight:400; }
.detail-paragraph { font-size:13px; line-height:2; }
.detail-price > text:first-child { font-family:Georgia,serif; font-weight:400; }
.care-card { padding:22px 18px; border:1px solid var(--line); }
.faq-question { min-height:52px; line-height:1.8; }
.faq-answer { font-size:12px; line-height:1.95; }

</style>
