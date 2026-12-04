<script setup>
import { computed, watch, onMounted, onUnmounted, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import MotionImagePreview from './MotionImagePreview.vue';
const props=defineProps({offers:{type:Array,default:()=>[]},settings:{type:Object,default:()=>({})}});
const anniversaryOffers=computed(()=>props.offers);
const settings=computed(()=>props.settings);
const period = computed(() => [selected.value.startsAt,selected.value.endsAt].filter(Boolean).map(s=>s.replace('T',' ').replace(/:00\+08:00$/, '')).join(' 至 '));

const emit = defineEmits(['consult']);
const current = ref(0);
const posterPreview = ref(null);
const width = ref(uni.getSystemInfoSync().windowWidth || 390);
const reducedMotion = ref(false);
watch(() => props.offers, () => {current.value=Math.min(current.value,Math.max(0,props.offers.length-1));});
const selected = computed(() => anniversaryOffers.value[current.value]);
const margin = computed(() => width.value >= 760
  ? Math.round((Math.min(width.value, 940) - 356) / 2) + 'px'
  : Math.round(width.value * 0.12) + 'px');
const money = value => Number(value).toLocaleString('en-US');
function select(index) {
  current.value = Math.max(0, Math.min(anniversaryOffers.value.length - 1, index));
}
function change(event) { select(event.detail.current); }
function keydown(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'Home') select(0);
  else if (event.key === 'End') select(anniversaryOffers.value.length - 1);
  else select(current.value + (event.key === 'ArrowRight' ? 1 : -1));
}
function preview() {
  posterPreview.value?.open();
}
function activate(index) { if (current.value === index) preview(); else select(index); }
function resize(event) { width.value = event.size.windowWidth; }
let preference;
function updateMotion() { reducedMotion.value = Boolean(preference?.matches); }
onMounted(() => {
  uni.onWindowResize(resize);
  // #ifdef H5
  preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  updateMotion();
  preference.addEventListener?.('change', updateMotion);
  // #endif
});
onUnmounted(() => {
  uni.offWindowResize(resize);
  preference?.removeEventListener?.('change', updateMotion);
});
</script>

<template>
  <view v-if="selected" class="anniversary-section">
    <view class="anniversary-heading">
      <view class="anniversary-eyebrow"><view></view><text>THE ANNIVERSARY EDITION</text><view></view></view>
      <text class="anniversary-title">{{ settings.title }}</text>
      <text class="anniversary-intro">{{ settings.subtitle }}</text>
    </view>

    <view class="coverflow-stage" role="region" aria-label="周年店庆充值礼遇，按金额从低到高排列" @keydown="keydown">
      <swiper class="anniversary-swiper" :current="current" :previous-margin="margin" :next-margin="margin"
        :circular="false" :autoplay="false" :duration="reducedMotion ? 0 : 460" :indicator-dots="false" @change="change">
        <swiper-item v-for="(offer, index) in anniversaryOffers" :key="offer.id" class="anniversary-slide">
          <view class="cover-frame" :class="{ 'is-active': current === index, 'is-before': index < current, 'is-after': index > current }">
            <button class="anniversary-cover" role="button" :class="'cover-' + offer.tone" :aria-label="(current === index ? '查看充值 ' : '选择充值 ') + money(offer.amount) + (current === index ? ' 元活动海报' : ' 元礼遇')"
              :aria-pressed="current === index" :tabindex="current === index ? 0 : -1" @click="activate(index)" @keydown.enter.prevent="activate(index)" @keydown.space.prevent="activate(index)">
              <view class="cover-topline"><text>小室里</text><text class="cover-edition">0{{ index + 1 }} / {{ String(anniversaryOffers.length).padStart(2,'0') }}</text></view>
              <view class="cover-anniversary"><text class="cover-number">{{ settings.yearLabel }}</text><view class="cover-year"><text>周年</text><text>店庆</text></view><text class="cover-english">ANNIVERSARY</text></view>
              <view class="cover-amount"><text class="cover-label">充值礼遇</text><view><text class="currency">¥</text><text class="amount-number">{{ money(offer.amount) }}</text></view></view>
              <view class="cover-bonus"><text>首次入会赠送金额</text><text>¥{{ money(offer.bonus) }}</text></view>
              <view class="cover-bottom"><text>新项目体验 {{ offer.experiences }} 次</text><text>{{ settings.memberBenefits?.[1] }}</text></view>
            </button>
          </view>
        </swiper-item>
      </swiper>

      <view class="coverflow-controls">
        <button class="cover-arrow cover-prev" role="button" :tabindex="current === 0 ? -1 : 0" :aria-disabled="current === 0" aria-label="查看上一档活动" :disabled="current === 0" @click="select(current - 1)" @keydown.enter.prevent="select(current - 1)" @keydown.space.prevent="select(current - 1)"><AppIcon name="ArrowLeft" :size="18" /></button>
        <view class="coverflow-caption"><text>左右滑动，查看礼遇</text><text aria-live="polite">0{{ current + 1 }} / {{ String(anniversaryOffers.length).padStart(2,'0') }}</text></view>
        <button class="cover-arrow cover-next" role="button" :tabindex="current === anniversaryOffers.length - 1 ? -1 : 0" :aria-disabled="current === anniversaryOffers.length - 1" aria-label="查看下一档活动" :disabled="current === anniversaryOffers.length - 1" @click="select(current + 1)" @keydown.enter.prevent="select(current + 1)" @keydown.space.prevent="select(current + 1)"><AppIcon name="ArrowRight" :size="18" /></button>
      </view>
    </view>

    <view class="offer-detail-shell">
      <view :key="selected.id" class="offer-detail" :data-offer="selected.id">
        <view class="offer-detail-heading"><view><text class="offer-kicker">YOUR ANNIVERSARY PRIVILEGES</text><text class="offer-title">¥{{ money(selected.amount) }} <text>档礼遇</text></text></view><button class="poster-preview" role="button" tabindex="0" @click="preview" @keydown.enter.prevent="preview" @keydown.space.prevent="preview"><AppIcon name="Image" :size="16" /><text>原海报</text></button></view>

        <view class="offer-benefit-group">
          <view class="benefit-group-title"><text class="benefit-number">01</text><text>活动礼遇</text></view>
          <view class="member-benefits"><text v-for="benefit in settings.memberBenefits" :key="benefit">{{ benefit }}</text><text>新项目体验 <text class="benefit-emphasis">{{ selected.experiences }} 次</text></text></view>
        </view>

        <view class="offer-benefit-group">
          <view class="benefit-group-title"><text class="benefit-number">02</text><text>首次入会赠送</text></view>
          <view class="bonus-highlight"><view><text>赠送金额</text><text>具体适用价格请咨询门店</text></view><text class="bonus-amount">¥{{ money(selected.bonus) }}</text></view>
          <view v-for="gift in selected.gifts" :key="gift.name" class="gift-line"><text>{{ gift.name }}</text><text>¥{{ money(gift.value) }}</text></view>
        </view>

        <view class="offer-benefit-group october-benefits">
          <view class="benefit-group-title"><text class="benefit-number">03</text><text>{{ settings.extraTitle }}</text><text class="extra-label">额外赠送</text></view>
          <view class="gift-line"><text>MAGIC HAND 面部抗衰 {{ selected.experiences }} 次</text><text>¥{{ money(selected.facialValue) }}</text></view>
          <text class="extra-care">{{ selected.extraCare }}</text>
        </view>
      </view>
      <text class="offer-date-note">{{ settings.dateNote }}</text>
      <text v-if="period" class="offer-date-note">活动时间：{{ period }}</text>
      <text v-if="selected.rules" class="offer-date-note">{{ selected.rules }}</text>
      <text v-if="selected.phase==='ended' || selected.phase==='upcoming'" class="offer-date-note">{{ selected.phase==='ended'?'活动已结束':'活动尚未开始' }}</text>
      <button :disabled="selected.phase==='ended'||selected.phase==='upcoming'" class="offer-consult" role="button" tabindex="0" @click="emit('consult', selected)" @keydown.enter.prevent="emit('consult', selected)" @keydown.space.prevent="emit('consult', selected)"><text>咨询 ¥{{ money(selected.amount) }} 档礼遇</text><AppIcon name="ArrowRight" :size="18" /></button>
    </view>
    <MotionImagePreview ref="posterPreview" :src="selected.poster" :images="anniversaryOffers.map(offer => offer.poster)" :label="'充值 ' + money(selected.amount) + ' 元活动海报'" source-selector=".cover-frame.is-active .anniversary-cover" />
  </view>
</template>

<style scoped lang="scss">
.anniversary-section { padding-top:30px; overflow:hidden; }
.anniversary-heading { text-align:center; padding:0 24px; }
.anniversary-eyebrow { display:flex; align-items:center; justify-content:center; gap:12px; color:var(--color-accent-strong); font-size:9px; letter-spacing:2px; }
.anniversary-eyebrow view { width:22px; height:1px; background:var(--color-line-strong); }
.anniversary-title { display:block; margin-top:16px; font-family:var(--font-display); font-size:29px; letter-spacing:2px; line-height:1.5; }
.anniversary-intro { display:block; font-size:12px; color:var(--muted); margin-top:10px; letter-spacing:1px; }
.coverflow-stage { max-width:940px; margin:18px auto 0; }
.anniversary-swiper { height:413px; }
.anniversary-slide { overflow:visible; }
.cover-frame { height:100%; padding:12px 8px 25px; transform:perspective(1100px) scale(.88); opacity:.65; transition:transform .46s cubic-bezier(.22,.68,.2,1),opacity .46s ease; }
.cover-frame.is-before { transform:perspective(1100px) translateX(9px) rotateY(13deg) scale(.88); }
.cover-frame.is-after { transform:perspective(1100px) translateX(-9px) rotateY(-13deg) scale(.88); }
.cover-frame.is-active { transform:perspective(1100px) scale(1); opacity:1; }
.anniversary-cover { --cover-bg:var(--color-cover-champagne); --cover-ink:var(--color-cover-champagne-ink); --cover-line:var(--color-cover-champagne-line); --cover-number:var(--color-cover-champagne-number); position:relative; height:100%; width:100%; padding:23px 23px 20px; overflow:hidden; border:1px solid var(--cover-line); border-radius:8px; color:var(--cover-ink); background:var(--cover-bg); box-shadow:0 12px 22px -17px var(--color-cover-shadow),inset 0 0 0 5px var(--cover-bg),inset 0 0 0 6px var(--cover-line); text-align:left; display:flex; flex-direction:column; }
.cover-sage { --cover-bg:var(--color-cover-sand); --cover-ink:var(--color-cover-sand-ink); --cover-line:var(--color-cover-sand-line); --cover-number:var(--color-cover-sand-number); }
.cover-umber { --cover-bg:var(--color-cover-umber); --cover-ink:var(--color-cover-umber-ink); --cover-line:var(--color-cover-umber-line); --cover-number:var(--color-cover-umber-number); }
.cover-ink { --cover-bg:var(--color-cover-ink); --cover-ink:var(--color-cover-ink-text); --cover-line:var(--color-cover-ink-line); --cover-number:var(--color-cover-ink-number); }
.cover-topline { display:flex; justify-content:space-between; align-items:center; font-family:var(--font-display); font-size:15px; letter-spacing:3px; }
.cover-edition { font-family:var(--font-body); font-size:9px; letter-spacing:2px; }
.cover-anniversary { position:relative; display:flex; align-items:center; flex:1; min-height:129px; gap:13px; padding-bottom:19px; }
.cover-number { font-family:Georgia,'Times New Roman',serif; font-size:118px; line-height:1; font-weight:400; letter-spacing:-9px; color:var(--cover-number); }
.cover-year { display:flex; flex-direction:column; gap:7px; font-family:var(--font-display); font-size:19px; letter-spacing:4px; padding-top:8px; }
.cover-english { position:absolute; bottom:14px; left:3px; font-size:8px; letter-spacing:4px; }
.cover-amount { border-top:1px solid var(--cover-line); padding-top:17px; padding-bottom:17px; }
.cover-label { display:block; font-size:11px; letter-spacing:3px; margin-bottom:7px; }
.cover-amount > view { display:flex; align-items:baseline; gap:6px; }
.currency { font-family:Georgia,serif; font-size:21px; }
.amount-number { font-family:Georgia,serif; font-size:43px; line-height:1.1; letter-spacing:-1px; }
.cover-bonus { display:flex; justify-content:space-between; align-items:baseline; gap:5px; border-top:1px solid var(--cover-line); padding-top:16px; font-size:10px; }
.cover-bonus text:last-child { font-family:Georgia,serif; font-size:20px; }
.cover-bottom { display:flex; justify-content:space-between; gap:5px; font-size:9px; margin-top:12px; opacity:.85; }
.coverflow-controls { display:flex; align-items:center; justify-content:space-between; gap:10px; max-width:352px; margin:0 auto; padding:0 14px; }
.cover-arrow { width:44px; height:44px; flex-shrink:0; border:1px solid var(--color-line-strong); border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--brand); }
.cover-arrow[disabled] { opacity:.3; background:transparent; }
.coverflow-caption { display:flex; flex:1; flex-direction:column; align-items:center; justify-content:center; gap:6px; min-width:0; color:var(--color-text-tertiary); font-size:10px; letter-spacing:1px; }
.offer-detail-shell { max-width:680px; margin:32px auto 0; padding:0 24px 32px; }
.offer-detail { animation:offer-reveal .32s ease both; }
.offer-detail-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; border-top:1px solid var(--line); padding-top:25px; padding-bottom:24px; }
.offer-kicker { display:block; font-size:8px; letter-spacing:1.5px; color:var(--color-text-tertiary); }
.offer-title { display:block; font-family:Georgia,var(--font-display); font-size:28px; margin-top:10px; }
.offer-title > text { font-size:18px; letter-spacing:1px; }
.poster-preview { display:flex; align-items:center; gap:6px; min-height:44px; font-size:12px; color:var(--brand); flex-shrink:0; }
.offer-benefit-group { border-top:1px solid var(--line); padding:22px 0; }
.benefit-group-title { display:flex; align-items:center; gap:11px; font-size:16px; font-family:var(--font-display); margin-bottom:17px; }
.benefit-number { font-family:Georgia,serif; color:var(--color-accent-strong); font-size:12px; }
.member-benefits { display:flex; flex-direction:column; gap:12px; font-size:13px; color:var(--muted); padding-left:26px; }
.benefit-emphasis { color:var(--brand); font-weight:600; }
.bonus-highlight { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:18px; background:var(--color-bg-warm); margin-bottom:16px; }
.bonus-highlight > view { display:flex; flex-direction:column; gap:6px; font-size:13px; }
.bonus-highlight > view text:last-child { font-size:10px; color:var(--muted); }
.bonus-amount { font-family:Georgia,serif; font-size:30px; color:var(--brand); white-space:nowrap; }
.gift-line { display:flex; align-items:baseline; justify-content:space-between; gap:16px; padding:8px 0; font-size:12px; line-height:1.9; color:var(--muted); }
.gift-line > text:first-child { flex:1; }
.gift-line > text:last-child { white-space:nowrap; color:var(--ink); font-family:Georgia,serif; font-size:14px; }
.extra-label { margin-left:auto; font-family:var(--font-body); color:var(--color-accent-strong); font-size:10px; }
.extra-care { display:block; font-size:12px; color:var(--muted); line-height:1.9; margin-top:4px; }
.offer-date-note { display:block; padding-top:16px; border-top:1px solid var(--line); font-size:11px; color:var(--muted); line-height:1.9; }
.offer-consult { display:flex; align-items:center; justify-content:space-between; min-height:52px; width:100%; margin-top:20px; padding:0 20px; background:var(--brand); color:var(--cream); font-size:13px; letter-spacing:1px; border-radius:2px; }
@keyframes offer-reveal { from { opacity:.45; transform:translateY(7px); } to { opacity:1; transform:translateY(0); } }
@media (hover:hover) { .cover-arrow:not([disabled]):hover { background:var(--color-bg-warm); } .poster-preview:hover { text-decoration:underline; text-underline-offset:5px; } .offer-consult:hover { background:var(--brand-dark); } }
@media(max-width:359px) { .anniversary-title { font-size:25px; } .anniversary-cover { padding:22px 19px 20px; } .cover-number { font-size:100px; } .cover-year { font-size:16px; } .amount-number { font-size:37px; } .cover-bottom { font-size:8px; } .cover-bonus { font-size:9px; } .cover-bonus text:last-child { font-size:18px; } .offer-detail-shell { padding-left:20px; padding-right:20px; } }
@media(min-width:760px) { .anniversary-section { padding-top:44px; } .anniversary-title { font-size:36px; } .anniversary-swiper { height:447px; } .anniversary-cover { padding:28px; } .cover-number { font-size:132px; } .coverflow-stage { margin-top:26px; } .cover-amount { padding-top:20px; padding-bottom:22px; } .amount-number { font-size:49px; } .cover-bottom { font-size:11px; } .cover-bonus { font-size:12px; } .offer-detail-shell { margin-top:40px; padding-bottom:48px; } }
@media(prefers-reduced-motion:reduce) { .cover-frame { transition:none; } .offer-detail { animation:none; } }
</style>
