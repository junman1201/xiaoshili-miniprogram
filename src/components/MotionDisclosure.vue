<script setup>
defineProps({ open: { type: Boolean, default: false } });
</script>
<template>
  <view class="motion-disclosure" :class="{ 'is-open': open }" :aria-hidden="!open" :inert="!open ? true : undefined">
    <view class="motion-disclosure-inner"><slot /></view>
  </view>
</template>
<style scoped>
.motion-disclosure { display:grid; grid-template-rows:0fr; visibility:hidden; opacity:0; transition:grid-template-rows .38s cubic-bezier(.22,1,.36,1),opacity .24s ease,visibility 0s .38s; }
.motion-disclosure.is-open { grid-template-rows:1fr; visibility:visible; opacity:1; transition-delay:0s; }
.motion-disclosure-inner { min-height:0; overflow:hidden; }
@media(prefers-reduced-motion:reduce) { .motion-disclosure { transition:none; } }
</style>
