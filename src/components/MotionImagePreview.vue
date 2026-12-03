<script setup>
import { getCurrentInstance, nextTick, onUnmounted, ref, watch } from 'vue';
import { onHide } from '@dcloudio/uni-app';
import AppIcon from './AppIcon.vue';

const props = defineProps({ src: { type: String, required: true }, label: { type: String, default: '活动图片' }, sourceSelector: { type: String, default: '' }, images: { type: Array, default: () => [] } });
const instance = getCurrentInstance();
const trigger = ref(null);
const closeButton = ref(null);
const detailButton = ref(null);
const visible = ref(false);
const expanded = ref(false);
const geometry = ref({});
let generation = 0;
let pending = false;
let enterTimer;
let exitTimer;
let releasePage = () => {};

function reset() {
  generation += 1;
  clearTimeout(enterTimer);
  clearTimeout(exitTimer);
  pending = false;
  visible.value = false;
  expanded.value = false;
  releasePage();
  releasePage = () => {};
}

function close() {
  if (!visible.value) return;
  clearTimeout(enterTimer);
  clearTimeout(exitTimer);
  expanded.value = false;
  let delay = 380;
  // #ifdef H5
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) delay = 0;
  // #endif
  exitTimer = setTimeout(reset, delay);
}

async function open() {
  if (pending || visible.value || !props.src) return;
  pending = true;
  const request = ++generation;
  const [rect, info] = await Promise.all([
    new Promise(resolve => {
      // #ifdef H5
      const element = props.sourceSelector ? document.querySelector(props.sourceSelector) : (trigger.value?.$el || trigger.value);
      resolve(element?.getBoundingClientRect());
      return;
      // #endif
      // #ifndef H5
      const query = uni.createSelectorQuery().in(props.sourceSelector ? instance.parent.proxy : instance.proxy);
      query.select(props.sourceSelector || '.image-preview-trigger').boundingClientRect(resolve).exec();
      // #endif
    }),
    new Promise(resolve => uni.getImageInfo({ src: props.src, success: resolve, fail: () => resolve(null) })),
  ]);
  if (request !== generation) return;
  pending = false;
  if (!rect || !info || !info.width || !info.height) {
    uni.showToast({ title: '图片暂未加载，请稍后再试', icon: 'none' });
    return;
  }
  let { windowWidth, windowHeight } = uni.getSystemInfoSync();
  // #ifdef H5
  windowWidth = window.innerWidth;
  windowHeight = window.innerHeight;
  // #endif
  const fit = Math.min((windowWidth - 32) / info.width, Math.max(100, windowHeight - 208) / info.height, 1100 / info.width);
  const width = info.width * fit;
  const height = info.height * fit;
  const left = (windowWidth - width) / 2;
  const top = (windowHeight - height) / 2;
  // Uniform scale plus cropping keeps the photo undistorted as its full frame opens.
  const scale = Math.max(rect.width / width, rect.height / height);
  const sourceVisible = rect.top + rect.height > 0 && rect.top < windowHeight;
  geometry.value = {
    width: `${width}px`, height: `${height}px`, left: `${left}px`, top: `${top}px`,
    '--preview-from': sourceVisible ? `translate(${rect.left + rect.width / 2 - windowWidth / 2}px, ${rect.top + rect.height / 2 - windowHeight / 2}px) scale(${scale})` : 'translate(0,20px) scale(.96)',
    '--preview-crop': sourceVisible ? `inset(${Math.max(0, (height - rect.height / scale) / 2)}px ${Math.max(0, (width - rect.width / scale) / 2)}px)` : 'inset(0)',
  };
  visible.value = true;
  await nextTick();
  if (request !== generation) return;
  // #ifdef H5
  const app = document.querySelector('uni-app');
  const previousInert = app?.inert;
  const previousOverflow = document.body.style.overflow;
  const source = document.activeElement;
  if (app) app.inert = true;
  document.body.style.overflow = 'hidden';
  const focusClose = () => (closeButton.value?.$el || closeButton.value)?.focus({ preventScroll: true });
  const onKey = event => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Tab') {
      event.preventDefault();
      const controls = [closeButton, detailButton].map(control => control.value?.$el || control.value).filter(Boolean);
      const next = (controls.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next]?.focus({ preventScroll: true });
    }
  };
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', reset);
  releasePage = () => {
    if (app) app.inert = previousInert;
    document.body.style.overflow = previousOverflow;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', reset);
    if (source?.isConnected) source.focus({ preventScroll: true });
  };
  focusClose();
  // #endif
  enterTimer = setTimeout(() => { expanded.value = true; }, 32);
}

async function inspectOriginal() {
  const current = props.src;
  const urls = props.images.length ? [...props.images] : [current];
  reset();
  await nextTick();
  uni.previewImage({ current, urls });
}

onHide(reset);
onUnmounted(reset);
watch(() => props.src, reset);
defineExpose({ open, close });
</script>

<template>
  <view v-if="$slots.default" ref="trigger" class="image-preview-trigger" :class="{ 'preview-source-hidden': visible }" role="button" tabindex="0" :aria-label="`查看${label}大图`" aria-haspopup="dialog" @click="open" @keydown.enter.prevent="open" @keydown.space.prevent="open">
    <slot />
  </view>
  <!-- #ifdef H5 -->
  <Teleport to="body">
  <!-- #endif -->
  <!-- #ifdef MP-WEIXIN -->
  <root-portal>
  <!-- #endif -->
    <view v-if="visible" class="image-preview" :class="{ 'is-expanded': expanded }" role="dialog" aria-modal="true" :aria-label="label" @touchmove.stop.prevent>
      <view class="image-preview-backdrop" @click="close" />
      <view class="image-preview-frame" :style="geometry">
        <image :src="src" :alt="label" mode="aspectFit" @error="reset" />
      </view>
      <button ref="closeButton" class="image-preview-close" role="button" tabindex="0" aria-label="关闭图片预览" @click.stop="close" @keydown.enter.prevent="close" @keydown.space.prevent="close"><AppIcon name="X" :size="22" /></button>
      <view class="image-preview-hint"><button ref="detailButton" class="image-preview-detail" role="button" tabindex="0" @click="inspectOriginal" @keydown.enter.prevent="inspectOriginal" @keydown.space.prevent="inspectOriginal"><AppIcon name="ScanLine" :size="17" /><text>放大细看</text></button><text>轻点空白处收起</text></view>
    </view>
  <!-- #ifdef MP-WEIXIN -->
  </root-portal>
  <!-- #endif -->
  <!-- #ifdef H5 -->
  </Teleport>
  <!-- #endif -->
</template>

<style scoped>
.image-preview-trigger { display:block; cursor:zoom-in; touch-action:manipulation; }
.image-preview-trigger:focus-visible { outline:2px solid var(--brand,#292524); outline-offset:4px; }
.preview-source-hidden { opacity:0; }
.image-preview { position:fixed; inset:0; z-index:10020; --preview-ease:cubic-bezier(.22,1,.36,1); }
.image-preview-backdrop { position:absolute; inset:0; opacity:0; background:var(--color-mask-deep); -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); transition:opacity .36s ease; }
.image-preview-frame { position:absolute; transform:var(--preview-from); clip-path:var(--preview-crop); transition:transform .36s var(--preview-ease),clip-path .36s var(--preview-ease); will-change:transform; }
.image-preview-frame image { width:100%; height:100%; display:block; }
.image-preview-close { position:absolute; top:calc(18px + env(safe-area-inset-top)); right:18px; margin:0; width:46px; height:46px; min-height:46px; padding:0; display:flex; align-items:center; justify-content:center; color:var(--color-text-inverse); background:var(--color-inverse-subtle); border:1px solid var(--color-inverse-line); border-radius:50%; opacity:0; transform:translateY(-6px); transition:opacity .18s ease,transform .18s var(--preview-ease),background-color .18s ease; }
.image-preview-close::after { border:none; }
.image-preview-close:focus-visible { outline:2px solid var(--color-focus-inverse); outline-offset:4px; }
.image-preview-close:active { background:var(--color-inverse-hover); }
.image-preview-hint { position:absolute; bottom:calc(24px + env(safe-area-inset-bottom)); left:16px; right:16px; display:flex; flex-direction:column; align-items:center; gap:8px; color:var(--color-inverse-muted); font-size:11px; letter-spacing:2px; pointer-events:none; opacity:0; transform:translateY(8px); transition:opacity .18s ease,transform .18s var(--preview-ease); }
.image-preview-detail { display:flex; align-items:center; gap:9px; padding:0 18px; min-height:44px; color:var(--color-text-inverse); background:var(--color-inverse-subtle); border:1px solid var(--color-inverse-line); border-radius:24px; font-size:12px; pointer-events:auto; }
.image-preview-detail::after { border:none; }
.image-preview-detail:focus-visible { outline:2px solid var(--color-focus-inverse); outline-offset:4px; }
.is-expanded .image-preview-backdrop { opacity:1; }
.is-expanded .image-preview-frame { transform:translate(0,0) scale(1); clip-path:inset(0); transition-duration:.52s; }
.is-expanded .image-preview-close,.is-expanded .image-preview-hint { opacity:1; transform:none; transition-delay:.16s; }
@media(max-height:480px) { .image-preview-hint { bottom:12px; } .image-preview-hint > text { display:none; } }
@media(prefers-reduced-motion:reduce) {
  .image-preview-backdrop,.image-preview-frame,.image-preview-close,.image-preview-hint { transition:none !important; }
  .image-preview-frame { transform:none !important; clip-path:inset(0) !important; }
}
</style>
