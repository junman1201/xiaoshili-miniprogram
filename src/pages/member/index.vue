<script setup>
import { computed, ref } from 'vue';
import { onShow, onShareAppMessage } from '@dcloudio/uni-app';
import LoadState from '../../components/LoadState.vue';
import AnniversaryCoverflow from '../../components/AnniversaryCoverflow.vue';
import AppHeader from '../../components/AppHeader.vue';
import AppIcon from '../../components/AppIcon.vue';
import { usePageMotion } from '../../composables/usePageMotion.js';
import { currentStore, loadBootstrap, appState } from '../../store.js';

const { motionRoot, motionClass } = usePageMotion();
const offers = computed(() => appState.activities.filter(a=>a.kind==='anniversary'));
const events = computed(() => appState.activities.filter(a=>a.kind==='event'));
const store = computed(currentStore);
const loadError = ref(false);
onShow(load);
onShareAppMessage(()=>({title:appState.activitySettings.title||'小室里活动',path:'/pages/member/index',imageUrl:offers.value[0]?.poster}));
async function load() {
  loadError.value = false;
  try { await loadBootstrap(); } catch { loadError.value = true; }
}
function consult(activity) {
  uni.navigateTo({ url: '/pages/consult/index?activity=' + activity.id });
}
function stores() { uni.navigateTo({ url: '/pages/stores/index' }); }
</script>

<template>
  <view class="page activities-page" ref="motionRoot" :class="motionClass">
    <AppHeader title="小室里活动" subtitle="ANNIVERSARY PRIVILEGES" />
    <LoadState v-if="loadError || !appState.loaded" />
    <template v-else>
    <AnniversaryCoverflow :offers="offers" :settings="appState.activitySettings" @consult="consult" />
    <view v-if="!appState.activities.length" class="content"><text>新的活动正在准备中，欢迎联系门店了解。</text></view>
    <view v-for="item in events" :key="item.id" class="content event-card">
      <image :src="item.poster" mode="widthFix" @click="uni.previewImage({urls:[item.poster]})" />
      <text class="contact-title">{{ item.title }}</text><text class="contact-copy">{{ item.subtitle }}</text>
      <text class="contact-copy">{{ item.description }}</text><text class="contact-copy">{{ item.rules }}</text>
      <text class="contact-copy" v-if="item.startsAt || item.endsAt">{{ item.startsAt }} — {{ item.endsAt }}</text>
      <button class="primary-button" :disabled="item.phase!=='available'" @click="consult(item)">{{ item.phase==='ended'?'活动已结束':item.phase==='upcoming'?'即将开始':'咨询活动' }}</button>
    </view>
    </template>
    <view class="content activities-content">
      <view class="activity-contact">
        <text class="section-kicker">MEET AT THE STUDIO</text>
        <text class="contact-title">了解店庆礼遇</text>
        <text class="contact-copy">选择常去的门店，确认礼遇详情与参与条件。</text>
        <button class="store-choice" @click="stores"><AppIcon name="MapPin" :size="18" /><text>{{ store.name || '选择门店' }}</text><AppIcon name="ChevronRight" :size="16" /></button>
        <button v-if="loadError" class="retry-button" @click="load">门店信息暂未加载，点击重试</button>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.event-card image{width:100%}.event-card button{margin-top:20px;padding:0 24px}.contact-copy{white-space:pre-line}
.activities-page { background:var(--paper); color:var(--ink); }
.activities-content { max-width:680px; padding:0 24px 32px; }
.activity-contact { padding:28px 24px; background:var(--color-bg-warm); border:1px solid var(--line); }
.contact-title { display:block; font-family:var(--font-display); font-size:24px; margin-top:12px; }
.contact-copy { display:block; margin-top:12px; font-size:12px; color:var(--muted); line-height:1.9; }
.store-choice { display:flex; align-items:center; gap:10px; width:100%; min-height:56px; border-top:1px solid var(--line); margin-top:20px; font-size:13px; color:var(--brand); }
.store-choice text { flex:1; text-align:left; color:var(--ink); }
.retry-button { font-size:12px; color:var(--accent-strong); min-height:44px; }
@media(max-width:359px) { .activities-content { padding-left:20px; padding-right:20px; } }
</style>
