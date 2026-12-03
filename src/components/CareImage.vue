<script setup>
import { ref, watch } from 'vue';
const props=defineProps({src:String,mode:{type:String,default:'aspectFill'},lazyLoad:Boolean});
const failed=ref(false);watch(()=>props.src,()=>{failed.value=false;});
</script>
<template><view class="care-image"><image v-if="src&&!failed" :src="src" :mode="mode" :lazy-load="lazyLoad" @error="failed=true" /><view v-else class="image-fallback"><text>小室里</text><text>BEAUTÉ HOUSE</text></view></view></template>
<style scoped>.care-image{overflow:hidden}.care-image>image{display:block;width:100%;height:100%}.image-fallback{width:100%;height:100%;min-height:80px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:var(--color-bg-warm);color:var(--muted)}.image-fallback text:first-child{font-family:var(--font-display);font-size:22px;letter-spacing:4px}.image-fallback text:last-child{font-size:10px;letter-spacing:2px}</style>
